import {
  coverageLevel,
  DEFAULT_COVERAGE_THRESHOLD,
  escapeHtml,
} from '../utils.js';
import { dashboardCss } from './dashboard-styles.js';

const LEVEL_COLORS = { good: '#44bb44', warning: '#ffaa44', error: '#ff4444' };

/**
 * Get the color for a coverage percentage
 * @param {number} percentage - Coverage percentage
 * @param {number} threshold - Coverage threshold percentage
 * @returns {string} Hex color code
 */
function getCoverageColor(percentage, threshold) {
  return LEVEL_COLORS[coverageLevel(percentage, threshold)];
}

/**
 * CSS class for a stat card at a given coverage
 * @param {number} percentage - Coverage percentage
 * @param {number} threshold - Coverage threshold percentage
 * @returns {string} Empty for good coverage, otherwise `warning` or `error`
 */
function statCardClass(percentage, threshold) {
  const level = coverageLevel(percentage, threshold);
  return level === 'good' ? '' : level;
}

/** SVG gauge circle radius. The circumference is 2 * PI * GAUGE_RADIUS. */
const GAUGE_RADIUS = 90;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

/**
 * Table rows listing each documentation gap
 * @param {Array} gaps - Gaps from the coverage report
 * @returns {string} HTML rows
 */
function gapRows(gaps) {
  return gaps
    .map(
      (gap) => `
      <tr>
        <td class="gap-file">${escapeHtml(gap.fileName)}</td>
        <td class="gap-type"><span class="type-badge type-${gap.type}">${gap.type}</span></td>
        <td class="gap-name">${escapeHtml(gap.name)}</td>
        <td class="gap-line">${gap.line}</td>
        <td class="gap-severity"><span class="severity-${gap.severity}">${gap.severity}</span></td>
        <td class="gap-missing">${escapeHtml(gap.missing.join(', '))}</td>
      </tr>
    `,
    )
    .join('');
}

/**
 * Table rows showing each file's coverage
 * @param {Array} files - Per-file coverage from the coverage report
 * @param {number} threshold - Coverage threshold percentage
 * @returns {string} HTML rows
 */
function fileRows(files, threshold) {
  return files
    .map(
      (file) => `
      <tr>
        <td class="file-name">${escapeHtml(file.fileName)}</td>
        <td class="file-items">${file.totalItems}</td>
        <td class="file-documented">${file.documentedItems}</td>
        <td class="file-coverage">
          <div class="progress-bar">
            <div class="progress-fill" style="width: ${file.coveragePercentage}%; background-color: ${getCoverageColor(file.coveragePercentage, threshold)};"></div>
          </div>
          <span class="coverage-text">${file.coveragePercentage}%</span>
        </td>
      </tr>
    `,
    )
    .join('');
}

/**
 * Documentation Gaps section: a table of the gaps, or a notice that there
 * are none
 * @param {Array} gaps - Gaps from the coverage report
 * @returns {string} HTML fragment
 */
function gapsSection(gaps) {
  return gaps.length > 0
    ? `
    <div class="section">
      <h2 class="section-title">Documentation Gaps</h2>
      <table>
        <thead>
          <tr>
            <th>File</th>
            <th>Type</th>
            <th>Name</th>
            <th>Line</th>
            <th>Severity</th>
            <th>Missing</th>
          </tr>
        </thead>
        <tbody>
          ${gapRows(gaps)}
        </tbody>
      </table>
    </div>
    `
    : `
    <div class="section">
      <h2 class="section-title">Documentation Gaps</h2>
      <div class="empty-state">
        <div class="empty-state-icon">✓</div>
        <p>Perfect documentation coverage! No gaps found.</p>
      </div>
    </div>
    `;
}

/**
 * Per-File Coverage section
 * @param {Array} files - Per-file coverage from the coverage report
 * @param {number} threshold - Coverage threshold percentage
 * @returns {string} HTML fragment, empty when the report has no files
 */
function filesSection(files, threshold) {
  if (files.length === 0) return '';
  return `
    <div class="section">
      <h2 class="section-title">Per-File Coverage</h2>
      <table>
        <thead>
          <tr>
            <th>File</th>
            <th>Total Items</th>
            <th>Documented</th>
            <th>Coverage</th>
          </tr>
        </thead>
        <tbody>
          ${fileRows(files, threshold)}
        </tbody>
      </table>
    </div>
    `;
}

/**
 * Generate a self-contained HTML dashboard showing documentation coverage
 * @param {Object} report - Coverage analysis report from analyzeCoverage()
 * @param {number} [threshold=80] - Coverage threshold the colors are judged against
 * @returns {string} Self-contained HTML dashboard
 */
function generateDashboard(report, threshold = DEFAULT_COVERAGE_THRESHOLD) {
  const { summary, files, gaps } = report;
  const coverage = summary.coveragePercentage;

  const gaugeColor = getCoverageColor(coverage, threshold);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Documentation Coverage Dashboard</title>
  <style>
${dashboardCss(gaugeColor)}
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>📊 Documentation Coverage Dashboard</h1>
      <p class="subtitle">Generated: ${new Date().toLocaleString()}</p>
    </header>

    <div class="dashboard">
      <div class="gauge-container">
        <svg class="gauge" viewBox="0 0 200 200">
          <!-- Background circle -->
          <circle cx="100" cy="100" r="90" fill="none" stroke="#2a2a4e" stroke-width="8"/>
          
          <!-- Gauge arc -->
          <circle
            cx="100"
            cy="100"
            r="90"
            fill="none"
            stroke="${gaugeColor}"
            stroke-width="8"
            stroke-dasharray="${((coverage / 100) * GAUGE_CIRCUMFERENCE).toFixed(2)} ${GAUGE_CIRCUMFERENCE.toFixed(2)}"
            stroke-dashoffset="0"
            stroke-linecap="round"
            style="transform: rotate(-90deg); transform-origin: 100px 100px; transition: stroke-dasharray 0.5s ease;"
          />
          
          <!-- Center circle -->
          <circle cx="100" cy="100" r="60" fill="#16213e"/>
        </svg>
        
        <div class="gauge-label">
          <div class="gauge-percentage">${coverage}%</div>
          <div class="gauge-text">Overall Coverage · threshold ${threshold}%</div>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card ${statCardClass(summary.functionCoverage, threshold)}">
          <div class="stat-label">Function Coverage</div>
          <div class="stat-value">${summary.functionCoverage}%</div>
          <div class="stat-detail">${summary.documentedFunctions} of ${summary.totalFunctions}</div>
        </div>

        <div class="stat-card ${statCardClass(summary.routeCoverage, threshold)}">
          <div class="stat-label">Route Coverage</div>
          <div class="stat-value">${summary.routeCoverage}%</div>
          <div class="stat-detail">${summary.documentedRoutes} of ${summary.totalRoutes}</div>
        </div>

        <div class="stat-card ${gaps.length === 0 ? '' : 'error'}">
          <div class="stat-label">Documentation Gaps</div>
          <div class="stat-value">${gaps.length}</div>
          <div class="stat-detail">${gaps.length === 0 ? 'Perfect coverage!' : 'items need attention'}</div>
        </div>
      </div>
    </div>

    ${gapsSection(gaps)}

    ${filesSection(files, threshold)}

    <footer>
      <p>Generated by api-docs-generator</p>
    </footer>
  </div>
</body>
</html>`;
}

export { generateDashboard };
