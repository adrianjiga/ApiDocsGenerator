/**
 * Message to print when the CLI's modules fail to load. A missing parser
 * binary gets install advice; any other error is reported as it is.
 * @param {*} err - Error thrown while importing the CLI
 * @returns {string} Message for stderr
 */
function startupErrorMessage(err) {
  const message = err?.message ?? String(err);
  if (!/native binding/i.test(message)) return `Error: ${message}`;
  return [
    `Error: the parser's native binary for this platform (${process.platform}-${process.arch}) is not installed.`,
    'oxc-parser ships it as an optional dependency. Reinstall without --omit=optional or --no-optional,',
    'or delete node_modules and your lockfile and install again.',
  ].join('\n');
}

export { startupErrorMessage };
