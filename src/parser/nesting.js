const MAX_BRACKET_DEPTH = 200;
const MAX_ELSE_CHAIN = 300;
const MAX_NESTED_OPERATORS = 400;
const MAX_OPERATOR_CHAIN = 4000;

const OPERATORS = '+-*/%&|^=?:.!~';
const STATEMENT_STARTS = '"\'`{@#';
const REGEX_KEYWORDS = new Set([
  'return',
  'typeof',
  'case',
  'in',
  'of',
  'do',
  'else',
  'void',
  'delete',
  'throw',
  'new',
  'instanceof',
  'yield',
  'await',
]);
const PREFIX_KEYWORDS = new Set([
  'typeof',
  'void',
  'delete',
  'await',
  'new',
  'yield',
  'if',
  'for',
  'while',
  'do',
  'with',
]);

const LINE_BREAK = /[\n\r\u2028\u2029]/g;
const UNICODE_SPACE = /[\s\u200B\u0085]/;

/**
 * Whether a character ends a line
 * @param {string} [ch] - One character
 * @returns {boolean} True for a line feed, carriage return or Unicode line separator
 */
function isLineBreak(ch) {
  return ch === '\n' || ch === '\r' || ch === '\u2028' || ch === '\u2029';
}

/**
 * Whether a character is whitespace within a line, including the Unicode
 * spaces and the two characters only TypeScript treats as whitespace
 * @param {string} [ch] - One character
 * @returns {boolean} True for whitespace that does not end a line
 */
function isSpace(ch) {
  if (ch === ' ' || ch === '\t') return true;
  if (ch === undefined || ch.charCodeAt(0) < 128) {
    return ch === '\v' || ch === '\f';
  }
  return !isLineBreak(ch) && UNICODE_SPACE.test(ch);
}

/**
 * Offset of the next line break at or after an offset
 * @param {string} source - Source code
 * @param {number} from - Offset to start at
 * @returns {number} Offset of the line break, or the source length
 */
function lineEnd(source, from) {
  LINE_BREAK.lastIndex = from;
  const match = LINE_BREAK.exec(source);
  return match ? match.index : source.length;
}

/**
 * Whether a character can be part of an identifier, keyword or number.
 * Every non-ASCII character counts, which is close enough for this scan.
 * @param {string} [ch] - One character
 * @returns {boolean} True for word characters
 */
function isWordChar(ch) {
  if (ch === undefined) return false;
  const code = ch.charCodeAt(0);
  return (
    (code >= 97 && code <= 122) ||
    (code >= 65 && code <= 90) ||
    (code >= 48 && code <= 57) ||
    code === 95 ||
    code === 36 ||
    (code > 127 && !isLineBreak(ch) && !isSpace(ch))
  );
}

/**
 * Whether a character is an operator the scan counts
 * @param {string} [ch] - One character
 * @returns {boolean} True for operator characters
 */
function isOperator(ch) {
  return ch !== undefined && ch !== '' && OPERATORS.includes(ch);
}

/**
 * Index of the first character at or after an offset that is not whitespace
 * or part of a comment
 * @param {string} source - Source code
 * @param {number} from - Offset to start at
 * @returns {number} Offset of the next significant character, or the source length
 */
function skipTrivia(source, from) {
  let i = from;
  while (i < source.length) {
    const ch = source[i];
    if (isSpace(ch) || isLineBreak(ch)) {
      i++;
    } else if (ch === '/' && source[i + 1] === '/') {
      i = lineEnd(source, i);
    } else if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? source.length : end + 2;
    } else {
      break;
    }
  }
  return i;
}

/**
 * Offset just past a quoted string. An unterminated string ends at the line
 * break, which also bounds an apostrophe in JSX text.
 * @param {string} source - Source code
 * @param {number} start - Offset of the opening quote
 * @returns {number} Offset after the string
 */
function skipString(source, start) {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '\\') i += 2;
    else if (ch === quote) return i + 1;
    else if (ch === '\n' || ch === '\r') return i;
    else i++;
  }
  return source.length;
}

/**
 * Offset just past a regular expression literal, or past the slash alone
 * when no closing slash follows on the same line
 * @param {string} source - Source code
 * @param {number} start - Offset of the opening slash
 * @returns {number} Offset after the literal
 */
function skipRegex(source, start) {
  let inClass = false;
  let i = start + 1;
  while (i < source.length) {
    const ch = source[i];
    if (isLineBreak(ch)) break;
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '[') inClass = true;
    else if (ch === ']') inClass = false;
    else if (ch === '/' && !inClass) return i + 1;
    i++;
  }
  return start + 1;
}

/**
 * Scan template literal text up to its end or its next `${`
 * @param {string} source - Source code
 * @param {number} start - Offset inside the template, after a backtick or `}`
 * @returns {{end: number, expression: boolean}} Offset after the closing
 *   backtick or the `${`, and whether an expression was opened
 */
function scanTemplate(source, start) {
  let i = start;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '\\') i += 2;
    else if (ch === '`') return { end: i + 1, expression: false };
    else if (ch === '$' && source[i + 1] === '{') {
      return { end: i + 2, expression: true };
    } else i++;
  }
  return { end: source.length, expression: false };
}

/**
 * Whether a slash after the previous token starts a regular expression
 * rather than a division
 * @param {string} previous - Last significant character, `a` after a word
 * @param {string} previousWord - Last word seen
 * @returns {boolean} True when a regular expression can start here
 */
function regexCanStart(previous, previousWord) {
  if (previous === 'a') return REGEX_KEYWORDS.has(previousWord);
  return !')]}"<>'.includes(previous);
}

/**
 * Check, without parsing, whether source nests deeply enough to risk
 * overflowing the native parser's stack, which would end the process with
 * no error to catch. Four shapes are measured, each per bracket level:
 * bracket nesting, chained `else` branches, nested conditionals, arrows and
 * prefix keywords such as `new` or `if`, and operators and bracket pairs in
 * one expression. The scan is lexical and
 * approximate: it knows strings, comments, templates and regular
 * expressions, and errs towards counting more.
 * @param {string} source - Source code
 * @returns {string|null} What is too deep, or null when the source is safe to parse
 */
function nestingProblem(source) {
  const elses = [0];
  const nested = [0];
  const chain = [0];
  const templates = [];
  let depth = 0;
  let previous = '';
  let previousWord = '';
  let i = 0;

  const tooManyOperators = `an expression with more than ${MAX_OPERATOR_CHAIN} operators or calls`;
  const tooManyNested = `more than ${MAX_NESTED_OPERATORS} nested conditionals, arrows, type arguments or prefix keywords`;
  const open = () => {
    if (++chain[depth] > MAX_OPERATOR_CHAIN) return true;
    depth++;
    elses[depth] = 0;
    nested[depth] = 0;
    chain[depth] = 0;
    return depth > MAX_BRACKET_DEPTH;
  };
  const openProblem = () =>
    depth > MAX_BRACKET_DEPTH ? tooManyBrackets : tooManyOperators;
  const endExpression = () => {
    nested[depth] = 0;
    chain[depth] = 0;
  };
  const endStatement = (next) => {
    endExpression();
    if (!source.startsWith('else', next) || isWordChar(source[next + 4])) {
      elses[depth] = 0;
    }
  };
  const tooManyBrackets = `more than ${MAX_BRACKET_DEPTH} nested brackets`;

  while (i < source.length) {
    const ch = source[i];

    if (isSpace(ch)) {
      i++;
    } else if (isLineBreak(ch)) {
      const next = source[skipTrivia(source, i + 1)];
      const continues =
        previous === '' ||
        isOperator(previous) ||
        ',([{'.includes(previous) ||
        isOperator(next) ||
        (next !== undefined && ')]}'.includes(next));
      if (!continues) endExpression();
      i++;
    } else if (ch === '/' && source[i + 1] === '/') {
      i = lineEnd(source, i);
    } else if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? source.length : end + 2;
    } else if (ch === '/' && regexCanStart(previous, previousWord)) {
      const end = skipRegex(source, i);
      previous = end === i + 1 ? '/' : '"';
      i = end;
    } else if (ch === '"' || ch === "'") {
      i = skipString(source, i);
      previous = '"';
    } else if (
      ch === '`' ||
      (ch === '}' && templates[templates.length - 1] === depth)
    ) {
      if (ch === '}') {
        templates.pop();
        depth--;
      }
      const template = scanTemplate(source, i + 1);
      i = template.end;
      previous = '"';
      if (template.expression) {
        if (open()) return openProblem();
        templates.push(depth);
        previous = '{';
      }
    } else if (ch === '(' || ch === '[' || ch === '{') {
      if (open()) return openProblem();
      previous = ch;
      i++;
    } else if (ch === ')' || ch === ']' || ch === '}') {
      if (depth > 0) depth--;
      if (ch === '}') {
        const next = skipTrivia(source, i + 1);
        const following = source[next];
        if (
          following === undefined ||
          isWordChar(following) ||
          STATEMENT_STARTS.includes(following)
        ) {
          endStatement(next);
        }
      }
      previous = ch;
      i++;
    } else if (ch === ';') {
      endStatement(skipTrivia(source, i + 1));
      previous = ch;
      i++;
    } else if (ch === ',') {
      endExpression();
      previous = ch;
      i++;
    } else if (ch === '<' && isWordChar(source[i - 1])) {
      if (++nested[depth] > MAX_NESTED_OPERATORS) return tooManyNested;
      previous = ch;
      i++;
    } else if (isOperator(ch)) {
      const after = source[i + 1];
      const before = source[i - 1];
      const nests =
        (ch === '=' && after === '>') ||
        (ch === '?' && after !== '.' && after !== '?' && before !== '?');
      if (nests && ++nested[depth] > MAX_NESTED_OPERATORS) return tooManyNested;
      if (++chain[depth] > MAX_OPERATOR_CHAIN) return tooManyOperators;
      previous = ch;
      i++;
    } else if (isWordChar(ch)) {
      let end = i + 1;
      while (isWordChar(source[end])) end++;
      previousWord = source.slice(i, end);
      if (previousWord === 'else' && ++elses[depth] > MAX_ELSE_CHAIN) {
        return `more than ${MAX_ELSE_CHAIN} chained else branches`;
      }
      if (
        PREFIX_KEYWORDS.has(previousWord) &&
        ++nested[depth] > MAX_NESTED_OPERATORS
      ) {
        return tooManyNested;
      }
      previous = 'a';
      i = end;
    } else {
      previous = ch;
      i++;
    }
  }
  return null;
}

export { nestingProblem };
