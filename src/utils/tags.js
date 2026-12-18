/**
 * Filter JSDoc tags to only @param tags
 * @param {Array} tags - Array of JSDoc tag objects
 * @returns {Array} Only the @param tags
 */
function getParamTags(tags) {
  return (tags || []).filter((t) => t.tag === 'param');
}

/**
 * Filter JSDoc tags to only @returns/@return tags
 * @param {Array} tags - Array of JSDoc tag objects
 * @returns {Array} Only the @returns or @return tags
 */
function getReturnTags(tags) {
  return (tags || []).filter((t) => t.tag === 'returns' || t.tag === 'return');
}

/**
 * Clean leading whitespace and dashes from a tag description
 * @param {string} description - Tag description string
 * @returns {string} Cleaned description
 */
function cleanTagDescription(description) {
  return (description || '').replace(/^[\s-]+/, '');
}

/**
 * Pair destructured parameters (`{a, b}`, `[a, b]`), which have no name of
 * their own, with the top-level @param tags that document them. Tags follow
 * the parameter order, so the parameters are walked with a cursor into the
 * top-level tags: a named parameter with a tag moves it on, a named parameter
 * without one does not, and a destructured parameter takes the tag at the
 * cursor (e.g. `@param {Object} options`) unless that tag names a real
 * parameter.
 * @param {string[]} paramNames - Parameter names from the parser
 * @param {Array} paramTags - The item's @param tags
 * @returns {Map<number, Object>} Tag for each paired destructured parameter, by its index
 */
function destructuredParamTags(paramNames, paramTags) {
  const plain = paramNames.map((n) => (n.startsWith('...') ? n.slice(3) : n));
  const topLevel = paramTags.filter(
    (tag) => tag.name && !tag.name.includes('.'),
  );
  const tagged = new Set(topLevel.map((tag) => tag.name));
  const pairs = new Map();
  let cursor = 0;
  plain.forEach((name, index) => {
    if (!/^[{[]/.test(name)) {
      if (tagged.has(name)) cursor++;
      return;
    }
    const tag = topLevel[cursor];
    if (tag && !plain.includes(tag.name)) {
      pairs.set(index, tag);
      cursor++;
    }
  });
  return pairs;
}

/**
 * Parameters to document for an item: its JSDoc @param tags, with the type,
 * optionality and default filled in from the TypeScript signature where the
 * tag leaves them out, followed by signature parameters no tag covers
 * @param {Object} item - Function or route with jsdoc and optional paramDetails
 * @returns {Array<{name: string, type?: string, description: string, optional: boolean, defaultValue?: string}>} Parameters in display order
 */
function describeParams(item) {
  const tags = getParamTags(item.jsdoc?.tags).filter(
    (tag) => tag.name && tag.name !== '-',
  );
  const details = item.paramDetails ?? [];
  const plain = (name) => (name.startsWith('...') ? name.slice(3) : name);
  const byName = new Map(details.map((d) => [plain(d.name), d]));
  const destructured = new Map(
    Array.from(
      destructuredParamTags(
        details.map((d) => d.name),
        tags,
      ),
      ([index, tag]) => [tag, details[index]],
    ),
  );
  const used = new Set();

  const described = tags.map((tag) => {
    const detail = !tag.name?.includes('.')
      ? (byName.get(tag.name) ?? destructured.get(tag))
      : undefined;
    if (detail) used.add(detail);
    const defaultValue = tag.default ?? detail?.defaultValue;
    return {
      name: tag.name,
      ...((tag.type || detail?.type) && { type: tag.type || detail.type }),
      description: cleanTagDescription(tag.description),
      optional: !!tag.optional || !!detail?.optional,
      ...(defaultValue !== undefined && { defaultValue }),
    };
  });

  for (const detail of details) {
    if (used.has(detail)) continue;
    described.push({ ...detail, description: '' });
  }
  return described;
}

/**
 * Return values to document for an item: its JSDoc @returns tags, with the
 * type filled in from the TypeScript return type where a tag leaves it out,
 * or the TypeScript return type alone when there is no tag
 * @param {Object} item - Function with jsdoc and optional returnType
 * @returns {Array<{type?: string, description: string}>} Return values
 */
function describeReturns(item) {
  const tags = getReturnTags(item.jsdoc?.tags);
  if (tags.length === 0) {
    return item.returnType ? [{ type: item.returnType, description: '' }] : [];
  }
  return tags.map((tag) => ({
    ...((tag.type || item.returnType) && {
      type: tag.type || item.returnType,
    }),
    description: cleanTagDescription(tag.description),
  }));
}

/**
 * Tags of an item's JSDoc beyond its description, parameters and return
 * value: whether it is deprecated, what it throws, what it refers to and its
 * examples
 * @param {Object} item - Function or route with jsdoc
 * @returns {{deprecated?: string, throws: Array<{type?: string, description: string}>, see: string[], examples: Array<{caption?: string, code: string}>}}
 *   `deprecated` is the deprecation message, empty when none is given, and
 *   absent when the item is not deprecated
 */
function describeExtras(item) {
  const tags = item.jsdoc?.tags ?? [];
  const deprecatedTag = tags.find((t) => t.tag === 'deprecated');
  return {
    ...(deprecatedTag && { deprecated: deprecatedTag.description || '' }),
    throws: tags
      .filter((t) => t.tag === 'throws' || t.tag === 'exception')
      .map((t) => ({
        ...(t.type && { type: t.type }),
        description: cleanTagDescription(t.description),
      })),
    see: tags
      .filter((t) => t.tag === 'see' && t.description)
      .map((t) => t.description),
    examples: tags
      .filter((t) => t.tag === 'example' && t.description)
      .map((t) => {
        const caption = t.description.match(
          /^<caption>([\s\S]*?)<\/caption>\s*/,
        );
        return caption
          ? {
              caption: caption[1].trim(),
              code: t.description.slice(caption[0].length),
            }
          : { code: t.description };
      })
      .filter((example) => example.code),
  };
}

const INLINE_LINK_REGEX =
  /\{@link(?:code|plain)?\s+([^}\s|]+)(?:\s*\|\s*|\s+)?([^}]*)\}/g;

/**
 * Split text into plain runs and inline `{@link target}` /
 * `{@link target|label}` / `{@link target label}` references
 * @param {string} text - Tag text
 * @returns {Array<{text: string}|{target: string, label: string, url: boolean}>}
 *   Segments in order; `url` is true when the target is an http(s) URL
 */
function inlineLinks(text) {
  const segments = [];
  let last = 0;
  for (const match of text.matchAll(INLINE_LINK_REGEX)) {
    if (match.index > last) {
      segments.push({ text: text.slice(last, match.index) });
    }
    const target = match[1];
    segments.push({
      target,
      label: match[2].trim() || target,
      url: /^https?:\/\//.test(target),
    });
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last) });
  return segments;
}

export {
  cleanTagDescription,
  describeExtras,
  describeParams,
  describeReturns,
  destructuredParamTags,
  getParamTags,
  getReturnTags,
  inlineLinks,
};
