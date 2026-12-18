# AGENTS.md

Node.js CLI (npm package `@adrianjiga/api-docs-generator`, CLI command `api-docs-generator`) that scans JS/TS source and generates API docs + coverage audits. Pure ESM, plain JS with JSDoc types — no build step, no TypeScript source.

## Commands

- Test: `npm test` (vitest). Single file: `npx vitest run tests/parser.test.js`. Single test: `npx vitest run tests/parser.test.js -t "name"`.
- Lint: `npm run lint` / `npm run lint:fix` (Biome, `biome.json`; `examples/` is excluded from linting).
- Format: `npm run format:check` / `npm run format` (Biome: single quotes, semi, trailing commas). `npm run check` runs lint + format together.
- CI order (`.github/workflows/ci.yml`, Node 22, 24 and 26): `npm run check` (Biome lint + format + import order) → test → `npm run audit:self` (audits `src/` at threshold 100: every function needs a description, `@param` per param, and `@returns`, `{void}` included). Run all three before finishing.
- `npm run generate` variants run the CLI against `./examples` and write into `examples/docs/` (gitignored).
- `npm run audit` exits `1` when coverage is below threshold — this is the CLI's CI hook, not a test failure.

## Architecture

- Entrypoint: `bin/api-docs-generator` → `src/cli.js`, imported dynamically so a load failure prints `startupErrorMessage` (`src/startup-error.js`) instead of a stack trace. `src/index.js` is the package `main` export.
- Pipeline: `parser.js` (`parseDirectory` → `scanDirectory`/`parseFile`, using `oxc-parser`) → `analyzer.js` (`analyzeCoverage`) → `generator.js` (`generate`).
- `src/parser.js` is the public parser entry; the work lives in `src/parser/`: `ast.js` (`parseSource`, traverse helpers), `oxc.js` (the only file that imports `oxc-parser`; adds `loc` and comment `nextLine`), `nesting.js` (pre-parse depth scan), `jsdoc.js` (comments, tag normalization, matching), `exports.js` (module-level scope, exported names), `routes.js` (route detection, server filtering), `items.js` (`collectItems`), `scan.js` (directory walk). Tests import from `src/parser.js` only.
- `src/utils.js` only re-exports `src/utils/`: `config.js` (exclude pattern, `routeServers` parsing), `coverage.js` (percentages, thresholds), `params.js` (AST parameter helpers), `tags.js` (JSDoc tag helpers), `text.js` (escaping, slugs, file labels). Import from `src/utils.js`.
- Formatters live in `src/formatters/` and are wired in `registry.js`. Two shapes:
  - `type: 'doc'` — `generate(apiData, config)` returns a string written to its `filename` (e.g. markdown → `API.md`).
  - `type: 'report'` — `generate(report, threshold?)`; `filename: null` means print to stdout (terminal).
  - Aliases exist: `md`→markdown, `swagger`→openapi. `generate` skips unknown formats rather than failing.
- Config: first of `apidocs.config.js`/`.mjs`/`.cjs` in cwd (or `--config`), loaded via dynamic `import()` in `generator.js:loadConfig`, merged over defaults. Keys: `excludePattern`, `serverUrl`, `apiTitle`, `apiVersion`, `routeServers`, `acceptTypeScriptReturns`, `exportedOnly`. Vitest's loader accepts ESM in CommonJS packages where Node doesn't, so test real-Node config behaviour by spawning the CLI. Repo root has `apidocs.config.js` — don't break it.

## Gotchas

- `oxc-parser` is pinned to an exact version: it is 0.x and a minor release may change the AST. Upgrade it on its own and let the tests decide. It returns no `loc` and no tokens; `src/parser/oxc.js` derives lines from offsets. Its native binary is an optional dependency, so `npm ci --omit=optional` breaks parsing.
- The parser recovers from many errors (`return` outside a function, duplicate declarations). `parseWithOxc` only throws when there are errors and the parser stopped before the end of the source (`stoppedEarly`); a partial program must never be used, or the rest of the file silently disappears from the docs.
- A deeply nested file overflows `oxc-parser`'s native stack and kills the process (SIGSEGV), which no `try/catch` can stop. `nestingProblem` (`src/parser/nesting.js`) scans the text first and refuses such files; `addLocations` then caps the tree at `MAX_AST_DEPTH`. Never call `parseSync` on text that has not passed the scan. The limits are far below the crash points, which were measured on macOS only. A new syntax shape that nests needs a case in the scan and a test in `tests/parser-source.test.js`. The scan guards against accidents (generated code, data files), not attackers: it is lexical, so a crafted file can make it disagree with the parser (regex versus division, an apostrophe in JSX text) and still crash the process.
- JSDoc matching (`matchJSDocToItems`): a comment must end within 2 lines above the item, and the first code token after it must be on the item's line. Each comment documents at most one item. `/** */` only; `//` comments are ignored.
- Route detection: `x.<get|post|put|delete|patch|head|options|all>('/path', ...)`, chained `x.route('/path').get(...)`, and Fastify `x.route({ method, url })`. Paths must be string literals (or `${}`-free template literals) starting with `/`. `x` must be in `routeServers` (config or `--route-servers`); when that's empty, anything counts except HTTP clients (imports of `axios`, `supertest`… and what's created from them) and names the file binds only to non-server values like `new Map()`, literals or functions (`routeServerFilter` / `nonServerNames` in `src/parser/routes.js`).
- Files over 1 MB are skipped with a warning (`MAX_FILE_SIZE_BYTES`). Minified bundles: add to `excludePattern`.
- `@returns {void|undefined|never}` counts as fully documented; a missing `@returns` is a gap for functions only — routes don't need one.
- Audit coverage = fully documented items / total items. Dashboard output default filename is `coverage-dashboard.html`.
- Output filenames are fixed: `API.md`, `index.html`, `api.json`, `openapi.yaml`, `GENERATION_REPORT.md`.

## Testing conventions

- `tests/fixtures.js` exports factories (`makeFunction`, `makeRoute`, `fullyDocumentedJsdoc`, `mockApiData`) — reuse these instead of hand-writing fixtures.
- Unit tests mock `console.log/warn/error` via `vi.spyOn(...).mockImplementation(() => {})` and restore in `afterEach`.
- Integration tests (`cli-integration.test.js`, `generator.test.js`) generate into `tests/.tmp-*` dirs and clean up in `beforeEach`/`afterEach`; they assert against real files in `examples/` (`sample-app.js`, `advanced-sample.js`). `examples/sample-app.js` imports `express` (a devDependency).
