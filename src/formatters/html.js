import {
  curlCommand,
  describeExtras,
  describeParams,
  describeReturns,
  escapeHtml,
  inlineLinks,
  sanitizeHtmlId,
  uniqueFileLabels,
} from '../utils.js';
import { HTML_CSS } from './html-styles.js';

/**
 * Escape tag text and render its inline {@link} references: http(s) targets
 * as links, anything else as code
 * @param {string} text - Tag text
 * @returns {string} HTML fragment
 */
function linkText(text) {
  return inlineLinks(text)
    .map((segment) => {
      if ('text' in segment) return escapeHtml(segment.text);
      return segment.url
        ? `<a href="${escapeHtml(segment.target)}">${escapeHtml(segment.label)}</a>`
        : `<code>${escapeHtml(segment.label)}</code>`;
    })
    .join('');
}

/**
 * Deprecation notice for an item, or nothing when it is not deprecated
 * @param {Object} extras - Result of describeExtras
 * @returns {string} HTML fragment
 */
function deprecatedNotice(extras) {
  if (extras.deprecated === undefined) return '';
  const message = extras.deprecated ? ` ${linkText(extras.deprecated)}` : '';
  return `<div class="deprecated"><strong>Deprecated</strong>${message}</div>`;
}

/**
 * Throws and See also sections of an item
 * @param {Object} extras - Result of describeExtras
 * @returns {string} HTML fragment, empty when there is nothing to show
 */
function throwsAndSee(extras) {
  let html = '';
  if (extras.throws.length > 0) {
    html += `<div class="throws">
                <h5>⚠️ Throws</h5>`;
    for (const t of extras.throws) {
      const type = t.type ? `<code>${escapeHtml(t.type)}</code>` : '';
      const separator = type && t.description ? ' — ' : '';
      html += `<div class="param-item">${type}${separator}${linkText(t.description)}</div>`;
    }
    html += '</div>';
  }
  if (extras.see.length > 0) {
    html += `<div class="see">
                <h5>🔗 See</h5>`;
    for (const see of extras.see) {
      html += `<div class="param-item">${linkText(see)}</div>`;
    }
    html += '</div>';
  }
  return html;
}

/**
 * The item's own @example blocks
 * @param {Object} extras - Result of describeExtras
 * @returns {string} HTML fragment, empty when there are no examples
 */
function examplesSection(extras) {
  if (extras.examples.length === 0) return '';
  let html = `
          <h5 style="margin-top: 15px;">💡 ${extras.examples.length > 1 ? 'Examples' : 'Example'}</h5>`;
  for (const example of extras.examples) {
    if (example.caption) {
      html += `<div class="example-caption">${escapeHtml(example.caption)}</div>`;
    }
    html += `<div class="code-block">${escapeHtml(example.code)}</div>`;
  }
  return html;
}

/**
 * Type, optionality and default of a parameter, as shown after its name
 * @param {Object} param - Parameter from describeParams
 * @returns {string} HTML fragment
 */
function paramMeta(param) {
  let meta = `<code>${escapeHtml(param.type || 'any')}</code>`;
  if (param.optional) meta += ' <span class="param-flag">optional</span>';
  if (param.defaultValue !== undefined) {
    meta += ` <span class="param-flag">default</span> <code>${escapeHtml(param.defaultValue)}</code>`;
  }
  return meta;
}

/**
 * Assign a unique HTML id to each file section, suffixing repeats with -2, -3…
 * @param {Array} fileSections - Files that get a section in the page
 * @param {Map<string,string>} labels - Display label per file path
 * @returns {Map<string,string>} Section id per file path
 */
function sectionIds(fileSections, labels) {
  const ids = new Map();
  const used = new Set();
  for (const file of fileSections) {
    const base = sanitizeHtmlId(labels.get(file.file)) || 'file';
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    ids.set(file.file, id);
  }
  return ids;
}

/**
 * Generate HTML documentation
 * @param {Array} apiData - Array of parsed API metadata
 * @param {Object} [config] - Configuration; reads apiTitle and serverUrl
 * @returns {string} HTML formatted documentation
 */
function generateHTML(apiData, config = {}) {
  const timestamp = new Date().toISOString();
  const pageTitle = escapeHtml(config.apiTitle || 'API Documentation');
  const labels = uniqueFileLabels(apiData);

  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${pageTitle}</title>
  <meta name="description" content="Auto-generated API documentation for ${pageTitle}">
  <style>
${HTML_CSS}
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>📚 ${pageTitle}</h1>
      <p>Auto-generated documentation • ${timestamp}</p>
    </header>`;

  // Table of contents
  const fileSections = apiData.filter(
    (f) => f.functions.length > 0 || f.routes.length > 0,
  );

  const ids = sectionIds(fileSections, labels);

  if (fileSections.length > 0) {
    html += `
    <nav aria-label="Table of Contents">
      <h2>📖 Table of Contents</h2>
      <ul>`;

    fileSections.forEach((file) => {
      const label = labels.get(file.file);
      html += `<li><a href="#${ids.get(file.file)}">${escapeHtml(label)}</a></li>`;
    });

    html += `
      </ul>
    </nav>`;
  }

  // Detailed documentation
  fileSections.forEach((file) => {
    const label = labels.get(file.file);
    html += `
    <div class="file-section" id="${ids.get(file.file)}">
      <h2>${escapeHtml(label)}</h2>
      <div class="file-path">📁 ${escapeHtml(file.relativePath ?? file.fileName)}</div>`;

    // Functions
    if (file.functions.length > 0) {
      html += `<div class="subsection">
        <h3>Functions</h3>`;

      file.functions.forEach((fn) => {
        html += `
        <div class="item">
          <h4>${escapeHtml(fn.name)}(${fn.params.map((p) => escapeHtml(p)).join(', ')})</h4>
          <div class="meta">📍 Line ${fn.line}</div>`;

        const extras = describeExtras(fn);
        html += deprecatedNotice(extras);

        html += `<div class="description">${escapeHtml(fn.jsdoc ? fn.jsdoc.description : fn.description)}</div>`;

        const params = describeParams(fn);
        if (params.length > 0) {
          html += `<div class="params">
                <h5>📥 Parameters</h5>`;
          params.forEach((param) => {
            html += `<div class="param-item"><span class="param-name">${escapeHtml(param.name)}</span> ${paramMeta(param)}${param.description ? ` — ${escapeHtml(param.description)}` : ''}</div>`;
          });
          html += `</div>`;
        }

        const returns = describeReturns(fn);
        if (returns.length > 0) {
          html += `<div class="returns">
                <h5>📤 Returns</h5>`;
          returns.forEach((ret) => {
            html += `<div class="param-item"><code>${escapeHtml(ret.type || 'any')}</code>${ret.description ? ` — ${escapeHtml(ret.description)}` : ''}</div>`;
          });
          html += `</div>`;
        }

        html += throwsAndSee(extras);
        html +=
          examplesSection(extras) ||
          `
          <h5 style="margin-top: 15px;">💡 Usage Example</h5>
          <div class="code-block">${escapeHtml(fn.name)}(${fn.params.map((p) => escapeHtml(p)).join(', ')});</div>`;
        html += `
        </div>`;
      });

      html += `</div>`;
    }

    // Routes
    if (file.routes.length > 0) {
      html += `<div class="subsection">
        <h3>API Routes</h3>`;

      file.routes.forEach((route) => {
        html += `
        <div class="item">
          <h4><span class="method-badge">${escapeHtml(route.method)}</span> ${escapeHtml(route.path)}</h4>
          <div class="meta">📍 Line ${route.line}</div>`;

        const extras = describeExtras(route);
        html += deprecatedNotice(extras);

        if (route.jsdoc?.description) {
          html += `<div class="description">${escapeHtml(route.jsdoc.description)}</div>`;
        }

        if (route.params.length > 0) {
          html += `<div class="params">
            <h5>📥 Route Parameters</h5>
            <div class="param-item">${route.params.map((p) => escapeHtml(p)).join(', ')}</div>
          </div>`;
        }

        html += throwsAndSee(extras);
        html +=
          examplesSection(extras) ||
          `
          <h5 style="margin-top: 15px;">💡 Example Request</h5>
          <div class="code-block">${escapeHtml(curlCommand(route.method, `${config.serverUrl || 'http://localhost:3000'}${route.path}`))}</div>`;
        html += `
        </div>`;
      });

      html += `</div>`;
    }

    html += `</div>`;
  });

  html += `
    <footer>
      <p>Generated by api-docs-generator • ${timestamp}</p>
    </footer>
  </div>
</body>
</html>`;

  return html;
}

export { generateHTML };
