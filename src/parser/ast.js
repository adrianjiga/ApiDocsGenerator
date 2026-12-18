import { stripControlChars } from '../utils.js';
import { parseWithOxc } from './oxc.js';

const FUNCTION_TYPES = ['FunctionExpression', 'ArrowFunctionExpression'];

/**
 * Parse source code into an AST with comments attached
 * @param {string} sourceCode - JavaScript/TypeScript source code
 * @param {string} [filePath] - Source path, used to pick the language variant from the extension
 * @returns {Object|null} AST, or null when the source cannot be parsed
 */
function parseSource(sourceCode, filePath) {
  try {
    return parseWithOxc(sourceCode, filePath);
  } catch (err) {
    console.warn(
      stripControlChars(
        `Warning: Failed to parse ${filePath || 'source code'}: ${err.message}`,
      ),
    );
    return null;
  }
}

/**
 * Read a non-computed property key as a string
 * @param {Object} prop - Property or MethodDefinition node
 * @returns {string|undefined} Key name
 */
function propertyKey(prop) {
  if (prop.computed) return undefined;
  const key = prop.key?.name ?? prop.key?.value;
  return typeof key === 'string' ? key : undefined;
}

/**
 * Flatten a non-computed member expression into its identifier names
 * @param {Object} node - Identifier or MemberExpression node
 * @returns {string[]|null} e.g. ['module', 'exports', 'foo'], or null if not a plain chain
 */
function memberPath(node) {
  if (node?.type === 'Identifier') return [node.name];
  if (
    node?.type === 'MemberExpression' &&
    !node.computed &&
    node.property.type === 'Identifier'
  ) {
    const base = memberPath(node.object);
    return base && [...base, node.property.name];
  }
  return null;
}

/**
 * Value of a string literal, or of a template literal without expressions
 * @param {Object} [node] - AST node
 * @returns {string|undefined} The string, or undefined for any other node
 */
function staticString(node) {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked ?? undefined;
  }
  return undefined;
}

const SKIPPED_AST_KEYS = new Set(['parent', 'loc', 'range', 'comments']);

/**
 * Visit every syntax node of an AST depth-first, skipping parent links and
 * the program's comment list
 * @param {Object} root - AST root
 * @param {Function} visit - Called with each node
 * @returns {void}
 */
function traverse(root, visit) {
  const pending = [root];
  while (pending.length > 0) {
    const node = pending.pop();
    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) {
        if (node[i] && typeof node[i] === 'object') pending.push(node[i]);
      }
      continue;
    }
    if (typeof node.type === 'string') visit(node);
    const first = pending.length;
    for (const key in node) {
      if (SKIPPED_AST_KEYS.has(key)) continue;
      const child = node[key];
      if (child && typeof child === 'object') pending.push(child);
    }
    for (let lo = first, hi = pending.length - 1; lo < hi; lo++, hi--) {
      const swapped = pending[lo];
      pending[lo] = pending[hi];
      pending[hi] = swapped;
    }
  }
}

export {
  FUNCTION_TYPES,
  memberPath,
  parseSource,
  propertyKey,
  staticString,
  traverse,
};
