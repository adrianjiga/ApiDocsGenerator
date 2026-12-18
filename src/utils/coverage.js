/**
 * Calculate percentage with one decimal place
 * @param {number} part - The portion
 * @param {number} total - The total
 * @returns {number} Percentage rounded to one decimal place, or 0 if total is 0
 */
function calcPercentage(part, total) {
  if (total === 0) return 0;
  return parseFloat(((part / total) * 100).toFixed(1));
}

/**
 * Coverage percentage `audit` requires when no --threshold is given
 * @type {number}
 */
const DEFAULT_COVERAGE_THRESHOLD = 80;

/**
 * Points below the threshold that still count as a warning rather than an error
 * @type {number}
 */
const COVERAGE_WARNING_BAND = 30;

/**
 * Classify a coverage percentage against the audit threshold: `good` at or
 * above it, `warning` within COVERAGE_WARNING_BAND points below it, `error`
 * otherwise. Shared by the terminal and dashboard reports.
 * @param {number} percentage - Coverage percentage
 * @param {number} [threshold] - Coverage threshold percentage
 * @returns {'good'|'warning'|'error'} Coverage level
 */
function coverageLevel(percentage, threshold = DEFAULT_COVERAGE_THRESHOLD) {
  if (percentage >= threshold) return 'good';
  if (percentage >= threshold - COVERAGE_WARNING_BAND) return 'warning';
  return 'error';
}

export {
  COVERAGE_WARNING_BAND,
  calcPercentage,
  coverageLevel,
  DEFAULT_COVERAGE_THRESHOLD,
};
