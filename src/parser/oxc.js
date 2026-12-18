import path from 'node:path';
import { parseSync } from 'oxc-parser';

const TS_ONLY_EXTENSIONS = new Set(['.ts', '.mts', '.cts']);
const DECLARATION_FILE_REGEX = /\.d\.[cm]?ts$/i;

/**
 * Pick the language variant to parse a file as. TypeScript-only extensions
 * parse without JSX so angle-bracket casts work; everything else, including
 * source given without a path, parses as TSX, which also covers plain
 * JavaScript and JSX.
 * @param {string} [filePath] - Source path
 * @returns {'ts'|'tsx'|'dts'} Language variant
 */
function languageFor(filePath) {
  if (!filePath) return 'tsx';
  if (DECLARATION_FILE_REGEX.test(filePath)) return 'dts';
  return TS_ONLY_EXTENSIONS.has(path.extname(filePath).toLowerCase())
    ? 'ts'
    : 'tsx';
}

/**
 * Offsets at which each line of the source starts
 * @param {string} source - Source code
 * @returns {number[]} Start offset of line 1, line 2 and so on
 */
function lineStarts(source) {
  const starts = [0];
  for (let i = 0; i < source.length; i++) {
    const code = source.charCodeAt(i);
    if (code === 13 && source.charCodeAt(i + 1) === 10) i++;
    if (code === 10 || code === 13 || code === 0x2028 || code === 0x2029) {
      starts.push(i + 1);
    }
  }
  return starts;
}

/**
 * Build a function that turns a character offset into a line and column
 * @param {string} source - Source code
 * @returns {Function} Takes an offset, returns `{line, column}` with a 1-based line
 */
function createLocator(source) {
  const starts = lineStarts(source);
  return (offset) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return { line: lo + 1, column: offset - starts[lo] };
  };
}

/**
 * Give every node of an AST a `loc` with its start and end line and column
 * @param {Object} root - AST root whose nodes carry `start` and `end` offsets
 * @param {Function} locate - Locator from createLocator
 * @returns {void}
 */
function addLocations(root, locate) {
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node.type === 'string' && typeof node.start === 'number') {
      node.loc = { start: locate(node.start), end: locate(node.end) };
    }
    for (const key in node) {
      if (key !== 'loc' && key !== 'range') walk(node[key]);
    }
  };
  walk(root);
}

/**
 * Describe each comment the way the rest of the parser reads it: with its
 * range, its lines, and `nextLine`, the line of the first code after it
 * (other comments and whitespace are not code)
 * @param {string} source - Source code
 * @param {Array<{type: string, value: string, start: number, end: number}>} rawComments - Comments in source order
 * @param {Function} locate - Locator from createLocator
 * @returns {Array<{type: string, value: string, range: number[], loc: Object, nextLine: number|null}>} Comments in source order
 */
function describeComments(source, rawComments, locate) {
  const comments = new Array(rawComments.length);
  let followingStart = -1;
  let followingCode = -1;
  for (let i = rawComments.length - 1; i >= 0; i--) {
    const { type, value, start, end } = rawComments[i];
    let offset = end;
    while (offset < source.length && /\s/.test(source[offset])) offset++;
    const code = offset === followingStart ? followingCode : offset;
    comments[i] = {
      type,
      value,
      range: [start, end],
      loc: { start: locate(start), end: locate(end) },
      nextLine: code < source.length ? locate(code).line : null,
    };
    followingStart = start;
    followingCode = code;
  }
  return comments;
}

/**
 * Parse source code with oxc-parser into a TS-ESTree AST whose nodes carry
 * `range` and `loc`, with the comments attached as `comments`. Code with
 * errors the parser can recover from still yields an AST.
 * @param {string} sourceCode - JavaScript/TypeScript source code
 * @param {string} [filePath] - Source path, used to pick the language variant
 * @returns {Object} AST
 * @throws {Error} When the source cannot be parsed
 */
function parseWithOxc(sourceCode, filePath) {
  const parseAs = (lang) =>
    parseSync(filePath || 'source.tsx', sourceCode, {
      lang,
      range: true,
      preserveParens: false,
      sourceType: 'unambiguous',
    });
  const failures = (result) =>
    result.errors.filter((error) => error.severity === 'Error');

  const lang = languageFor(filePath);
  let result = parseAs(lang);
  if (lang === 'tsx' && failures(result).length > 0) {
    const withoutJsx = parseAs('ts');
    if (failures(withoutJsx).length === 0) result = withoutJsx;
  }

  const { program } = result;
  const [failure] = failures(result);
  if (failure && program.body.length === 0) throw new Error(failure.message);

  const locate = createLocator(sourceCode);
  addLocations(program, locate);
  program.comments = describeComments(sourceCode, result.comments, locate);
  return program;
}

export { parseWithOxc };
