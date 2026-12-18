/**
 * Extract variable/parameter name from complex destructuring
 * @param {Object} param - Parameter node from AST
 * @returns {string} Parameter name
 */
function getParamName(param) {
  if (typeof param === 'string') return param;
  if (param.name) return param.name;
  if (param.type === 'RestElement') return `...${getParamName(param.argument)}`;
  if (param.type === 'ObjectPattern') {
    if (param.properties && param.properties.length > 0) {
      const names = param.properties.map((prop) => {
        if (prop.type === 'RestElement')
          return `...${getParamName(prop.argument)}`;
        return prop.key?.name || 'arg';
      });
      return `{${names.join(', ')}}`;
    }
    return '{...}';
  }
  if (param.type === 'ArrayPattern') {
    if (param.elements && param.elements.length > 0) {
      const names = param.elements.map((el) => {
        if (el === null) return '_';
        return getParamName(el);
      });
      return `[${names.join(', ')}]`;
    }
    return '[...]';
  }
  if (param.type === 'TSParameterProperty')
    return getParamName(param.parameter);
  if (param.type === 'AssignmentPattern') return getParamName(param.left);
  return 'arg';
}

/**
 * Collapse runs of whitespace to one space, except inside string and template
 * literals, whose text is kept as written
 * @param {string} text - Source text
 * @returns {string} Text with whitespace between tokens collapsed
 */
function collapseWhitespace(text) {
  let out = '';
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < text.length) out += text[++i];
      else if (ch === quote) quote = null;
    } else if (/\s/.test(ch)) {
      if (!out.endsWith(' ')) out += ' ';
    } else {
      if (ch === "'" || ch === '"' || ch === '`') quote = ch;
      out += ch;
    }
  }
  return out;
}

/**
 * Source text of a node with whitespace between tokens collapsed to one space
 * @param {Object} [node] - AST node with a `range`
 * @param {string} source - Source code the node was parsed from
 * @returns {string|undefined} Node text, or undefined without a node
 */
function nodeText(node, source) {
  if (!node?.range || typeof source !== 'string') return undefined;
  return collapseWhitespace(source.slice(node.range[0], node.range[1]));
}

/**
 * Read a parameter's name, TypeScript type, optionality and default value
 * @param {Object} param - Parameter node from AST
 * @param {string} source - Source code the node was parsed from
 * @returns {{name: string, optional: boolean, type?: string, defaultValue?: string}} Parameter details
 */
function getParamDetails(param, source) {
  const inner = param.type === 'TSParameterProperty' ? param.parameter : param;
  const target = inner.type === 'AssignmentPattern' ? inner.left : inner;
  const details = {
    name: getParamName(param),
    optional: !!target.optional || inner.type === 'AssignmentPattern',
  };
  const type = nodeText(target.typeAnnotation?.typeAnnotation, source);
  if (type) details.type = type;
  if (inner.type === 'AssignmentPattern') {
    details.defaultValue = nodeText(inner.right, source);
  }
  return details;
}

/**
 * Whether a parameter node is TypeScript's `this` type declaration, which is
 * not a real parameter
 * @param {Object} param - Parameter node from AST
 * @returns {boolean} True for `this: Type`
 */
function isThisParam(param) {
  return param.type === 'Identifier' && param.name === 'this';
}

export { getParamDetails, getParamName, isThisParam, nodeText };
