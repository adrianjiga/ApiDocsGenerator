/**
 * Default regex pattern for directories to exclude when scanning
 * @type {string}
 */
const DEFAULT_EXCLUDE_PATTERN =
  'node_modules|dist|build|\\.cache|coverage|\\.turbo|\\.nx|\\.next|\\.nuxt|out|\\.git';

/**
 * Normalize a routeServers setting to a list of identifiers. A string is
 * split on commas, as `--route-servers` is; anything that is neither a string
 * nor an array is ignored with a warning.
 * @param {*} value - routeServers as written in the config
 * @returns {string[]} Trimmed, non-empty identifiers
 */
function normalizeRouteServers(value) {
  if (value === undefined || value === null) return [];
  const list =
    typeof value === 'string'
      ? value.split(',')
      : Array.isArray(value)
        ? value
        : null;
  if (!list) {
    console.warn(
      `Warning: routeServers must be an array of identifiers or a comma-separated string; ignoring ${JSON.stringify(value)}.`,
    );
    return [];
  }
  return list
    .filter((name) => typeof name === 'string')
    .map((name) => name.trim())
    .filter(Boolean);
}

export { DEFAULT_EXCLUDE_PATTERN, normalizeRouteServers };
