# 0009 — Parse with oxc-parser, without TypeScript

**Status**: Accepted

## Context

Source files were parsed with `@typescript-eslint/typescript-estree`, which runs
the TypeScript compiler and so made `typescript` a runtime dependency (see
[0005](0005-typescript-6-not-7.md)). In December 2026 that parser still required
`typescript <6.1.0`; TypeScript 7 was usable only as a second, experimental
backend installed beside TypeScript 6. TypeScript also made up about 24 MB of a
30 MB install and about 140 ms of every CLI start.

Four replacements were tried behind `parseSource`, against the test suite, 40
edge cases and 7,720 files from eight open-source projects:

- `oxc-parser` 0.163.0 passed every test and gave identical output on 7,717
  files. The other three list the same routes in a different order.
- `@babel/parser` 8.1.9 did as well on the tests and failed to parse one corpus
  file. It needs Node `^22.18.0 || >=24.11.0`, above this package's minimum,
  and does not promise a TS-ESTree tree.
- `acorn` with `@sveltejs/acorn-typescript` failed 3 tests and 26 corpus files.
- `@swc/core` returns its own tree format and no comments.

## Decision

Parse with `oxc-parser`, pinned to an exact version, through one adapter,
`src/parser/oxc.js`. The adapter adds `loc` to nodes and `nextLine` to comments,
which `oxc-parser` does not provide. `typescript` and
`@typescript-eslint/typescript-estree` are no longer dependencies.

## Consequences

- The TypeScript version no longer matters; new syntax arrives with
  `oxc-parser` releases.
- `oxc-parser` is 0.x and may change its AST in a minor release, so it is pinned
  and upgraded deliberately, with the test suite as the gate.
- Its native binary is an optional dependency. Installing with
  `--omit=optional` leaves the tool unable to parse; the CLI explains this at
  startup.
- Routes inside chained calls with nested callbacks are listed in source order.
  The previous parser stored a call's arguments before its callee, which
  reported the outer callback's routes first.
- A deeply nested file overflows the native parser's stack and kills the
  process with `SIGSEGV`; measured on macOS arm64 from about 3,000 nested
  template expressions, 5,000 nested objects or 8,000 chained `else if`
  branches. The previous parser threw a catchable error from about 500 to 1,000
  levels. A lexical scan (`src/parser/nesting.js`) refuses such files before
  parsing, with limits at least ten times below the measured crash points, so
  a file with 300 to 1,000 chained `else if` branches that used to parse is now
  skipped with a warning. The scan is a heuristic: the crash points were not
  measured on Linux or Windows, and it covers the nesting shapes that were
  tested, not every one the grammar allows. It is also not a defence against a hostile
  file: text crafted to make the scan and the parser disagree, such as a
  division the scan reads as a regular expression, still crashes the process.
  Running the parser in a child process would remove the
  risk entirely and was not done, to keep the CLI a single fast process.
- A parse that reports an error and stops before the end of the source is
  treated as failed. `oxc-parser` returns the statements before a lexer error,
  and using them would silently drop the rest of the file.
- Some code the previous parser rejected now parses: sloppy-mode `with` and
  octal literals, HTML-style comments, and angle-bracket casts in source given
  without a file name.
