import path from 'node:path';

const NON_WORD_REGEX = /\W+/g;

/**
 * Sanitize filename for use as HTML id attribute
 * @param {string} str - String to sanitize
 * @returns {string} Sanitized string safe for HTML id
 */
function sanitizeHtmlId(str) {
  return str
    .replace(NON_WORD_REGEX, '-')
    .toLowerCase()
    .replace(/^-+|-+$/g, '');
}

/**
 * Generate a heading anchor slug that matches GitHub's markdown anchor
 * algorithm. GitHub derives anchors from heading text by lowercasing, stripping
 * punctuation (but keeping `-` and `_`), and collapsing whitespace runs to a
 * single hyphen. The generic `sanitizeHtmlId` replaces every non-word char
 * with `-`, which diverges for dotted names (e.g. `app.js` → `app-js` vs
 * GitHub's `appjs`) and would produce broken table-of-contents links.
 * @param {string} str - Heading text to slugify
 * @returns {string} GitHub-compatible anchor slug
 */
function githubSlug(str) {
  return str
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * curl command that sends a request with a route's method. The URL is
 * single-quoted so shells do not expand `?`, `*` or `&` in route paths.
 * @param {string} method - Uppercase HTTP method, or ALL
 * @param {string} url - Request URL
 * @returns {string} e.g. `curl -X POST 'http://localhost:3000/users'`
 */
function curlCommand(method, url) {
  const quoted = `'${url.replaceAll("'", "'\\''")}'`;
  if (method === 'ALL') return `curl ${quoted}`;
  if (method === 'HEAD') return `curl -I ${quoted}`;
  return `curl -X ${method} ${quoted}`;
}

/**
 * Escape HTML special characters
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

/**
 * Remove terminal control characters from text read out of source files
 * before printing it
 * @param {string} text - Text to sanitize
 * @returns {string} Text without control characters
 */
function stripControlChars(text) {
  return Array.from(String(text))
    .filter((ch) => {
      const code = ch.codePointAt(0);
      const isC0 = code < 0x20 && ch !== '\t' && ch !== '\n';
      const isC1 = code >= 0x7f && code <= 0x9f;
      return !isC0 && !isC1;
    })
    .join('');
}

/**
 * Generate unique display labels for scanned files, disambiguating basename
 * collisions (e.g. `a/util.js` and `b/util.js`) by prefixing the directory
 * path relative to the common scan root. Labels are used as heading text and
 * anchor ids in markdown/HTML output, so they must be unique per file.
 * @param {Array} apiData - Array of parsed file metadata (each with fileName and file)
 * @returns {Map<string,string>} Map keyed by file path (file.file) to unique label
 */
function uniqueFileLabels(apiData) {
  const labels = new Map();
  if (!Array.isArray(apiData) || apiData.length === 0) return labels;

  const nameCounts = new Map();
  for (const file of apiData) {
    nameCounts.set(file.fileName, (nameCounts.get(file.fileName) || 0) + 1);
  }

  // Only files whose basename collides need deduplication.
  const colliding = apiData.filter((file) => nameCounts.get(file.fileName) > 1);
  if (colliding.length === 0) {
    for (const file of apiData) labels.set(file.file, file.fileName);
    return labels;
  }

  // Common ancestor directory shared by all colliding files, used to keep
  // the disambiguating prefix short and independent of absolute vs relative.
  const dirs = colliding.map((file) => path.dirname(file.file));
  let commonDir = dirs[0];
  for (const dir of dirs.slice(1)) {
    while (dir !== commonDir && !dir.startsWith(commonDir + path.sep)) {
      commonDir = path.dirname(commonDir);
      if (commonDir === path.dirname(commonDir)) break;
    }
  }

  for (const file of apiData) {
    let label = file.fileName;
    if (nameCounts.get(file.fileName) > 1) {
      const relativePath = path.relative(commonDir, file.file);
      label = relativePath.split(path.sep).join('/');
    }
    labels.set(file.file, label);
  }
  return labels;
}

export {
  DEFAULT_EXCLUDE_PATTERN,
  normalizeRouteServers,
} from './utils/config.js';
export {
  COVERAGE_WARNING_BAND,
  calcPercentage,
  coverageLevel,
  DEFAULT_COVERAGE_THRESHOLD,
} from './utils/coverage.js';
export {
  getParamDetails,
  getParamName,
  isThisParam,
  nodeText,
} from './utils/params.js';
export {
  cleanTagDescription,
  describeExtras,
  describeParams,
  describeReturns,
  destructuredParamTags,
  getParamTags,
  getReturnTags,
  inlineLinks,
} from './utils/tags.js';
export {
  curlCommand,
  escapeHtml,
  githubSlug,
  sanitizeHtmlId,
  stripControlChars,
  uniqueFileLabels,
};
