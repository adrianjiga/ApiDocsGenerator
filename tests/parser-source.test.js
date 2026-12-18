import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  extractFunctions,
  matchJSDocToItems,
  parseFile,
  parseJSDoc,
  scanDirectory,
} from '../src/parser.js';

const DOC = '/**\n * Adds\n * @param {number} a - A\n */\n';

let tmpDir;

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parser-source-'));
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function parse(fileName, content) {
  const fullPath = path.join(tmpDir, fileName);
  fs.writeFileSync(fullPath, content);
  return parseFile(fullPath);
}

function documented(source) {
  const items = extractFunctions(source);
  const { jsdocMap, itemKey } = matchJSDocToItems(parseJSDoc(source), items);
  return items.filter((item) => jsdocMap.has(itemKey(item))).map((i) => i.name);
}

describe('line numbers', () => {
  it('counts CRLF line endings as one line break', () => {
    const source = `${DOC}function first(a) {}\n\n${DOC}function second(a) {}`;
    const items = extractFunctions(source.replace(/\n/g, '\r\n'));
    expect(items.map((i) => [i.name, i.line])).toEqual([
      ['first', 5],
      ['second', 11],
    ]);
  });

  it('counts a lone carriage return and Unicode line separators', () => {
    const items = extractFunctions(
      'var a;\rvar b;\u2028var c;\u2029function f() {}',
    );
    expect(items.map((i) => [i.name, i.line])).toEqual([['f', 4]]);
  });

  it('starts counting after a byte order mark', () => {
    const items = extractFunctions('\uFEFFfunction f() {}');
    expect(items.map((i) => [i.name, i.line])).toEqual([['f', 1]]);
  });

  it('counts a hashbang as the first line', () => {
    const items = extractFunctions('#!/usr/bin/env node\nfunction f() {}');
    expect(items.map((i) => [i.name, i.line])).toEqual([['f', 2]]);
  });
});

describe('source text read from offsets', () => {
  it('reads types and defaults after characters outside the basic plane', async () => {
    const api = await parse(
      'emoji.ts',
      "const s = '😀😀 é 漢字';\nexport function f(a: Map<string, number> = new Map()): Promise<number> { return a; }",
    );
    expect(api.functions[0].paramDetails).toEqual([
      {
        name: 'a',
        optional: true,
        type: 'Map<string, number>',
        defaultValue: 'new Map()',
      },
    ]);
    expect(api.functions[0].returnType).toBe('Promise<number>');
  });
});

describe('JSDoc matching without a token list', () => {
  it('documents the item on the first code line after the comment', () => {
    expect(documented(`${DOC}function f(a) {}`)).toEqual(['f']);
  });

  it('skips comments between the JSDoc block and the code', () => {
    expect(
      documented(`${DOC}// a note\n/* another */ function f(a) {}`),
    ).toEqual(['f']);
  });

  it('does not document code past an intervening statement', () => {
    expect(documented(`${DOC}const x = 1;\nfunction f(a) {}`)).toEqual([]);
  });

  it('leaves a comment at the end of the file unmatched', () => {
    expect(documented(`function f(a) {}\n${DOC}`)).toEqual([]);
  });

  it('ignores JSDoc-shaped text inside strings and templates', () => {
    const source = 'const t = `/** not doc */`;\nconst s = "/** nor this */";';
    expect(parseJSDoc(source)).toEqual([]);
  });
});

describe('language variant by extension', () => {
  it('parses angle-bracket casts in .ts files', async () => {
    const api = await parse(
      'cast.ts',
      'export function f(a: unknown) { return <number>a; }',
    );
    expect(api.functions.map((f) => f.name)).toEqual(['f']);
  });

  it('parses JSX in .js and .tsx files', async () => {
    const js = await parse('c.js', 'export const C = () => <div />;');
    const tsx = await parse(
      'c.tsx',
      'export const C = <T,>(a: T) => <p>{String(a)}</p>;',
    );
    expect(js.functions.map((f) => f.name)).toEqual(['C']);
    expect(tsx.functions.map((f) => f.name)).toEqual(['C']);
  });

  it('parses TypeScript syntax in a .js file', async () => {
    const api = await parse('typed.js', 'function f(a: number): number {}');
    expect(api.functions[0].returnType).toBe('number');
  });

  it('parses declaration files', async () => {
    const api = await parse(
      'types.d.ts',
      'export declare class C {\n  m(a: string): void;\n}',
    );
    expect(api.functions.map((f) => [f.className, f.name, f.line])).toEqual([
      ['C', 'm', 2],
    ]);
  });

  it('parses a cast in source given without a file name', () => {
    const items = extractFunctions(
      'function f(a: unknown) { return <number>a; }',
    );
    expect(items.map((i) => i.name)).toEqual(['f']);
  });
});

describe('code the parser can recover from', () => {
  it.each([
    ['a return outside a function', 'return 1;\nfunction f() {}'],
    ['a declaration with no value', 'const x: number;\nfunction f() {}'],
    ['an optional parameter with a default', 'function f(a?: number = 1) {}'],
    [
      'sloppy-mode with and octal literals',
      'with (o) { x = 010; }\nfunction f() {}',
    ],
    ['an HTML-style comment', '<!-- note\nfunction f() {}'],
    ['a duplicate declaration', 'let a; let a;\nfunction f() {}'],
  ])('still finds functions after %s', (_label, source) => {
    expect(extractFunctions(source).map((i) => i.name)).toEqual(['f']);
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('code that cannot be parsed', () => {
  const cutOff = `${DOC}function f(a) { return a;\nfunction g( {`;

  it('warns and yields no items', async () => {
    const api = await parse('broken.js', cutOff);
    expect(api.functions).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('Failed to parse'),
    );
  });

  it('strips terminal control characters from the warning', async () => {
    await parse('bad\u001b[31m.js', cutOff);
    const [warning] = console.warn.mock.calls[0];
    expect(warning).toContain('bad[31m.js');
    expect(warning).not.toContain('\u001b');
  });

  it('still finds JSDoc blocks by text', () => {
    expect(parseJSDoc(cutOff).map((doc) => doc.parsed.description)).toEqual([
      'Adds',
    ]);
  });
});

describe('code the parser stops part of the way through', () => {
  it.each([
    ['an unterminated string', '"'],
    ['a stray character', '#'],
    ['a curly quote', '\u201c'],
  ])('reports %s instead of dropping the rest of the file', (_label, bad) => {
    const source = `function a() {}\n${bad}\nfunction b() {}`;
    expect(extractFunctions(source)).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('Failed to parse'),
    );
  });

  it('accepts recoverable errors followed by trailing comments', () => {
    const source = 'const x: number;\nfunction f() {}\n// end\n/* done */\n';
    expect(extractFunctions(source).map((i) => i.name)).toEqual(['f']);
  });
});

describe('whitespace only TypeScript recognises', () => {
  it.each([
    [
      'a zero-width space between tokens',
      'function a(x,\u200b y) {}\nfunction b() {}',
    ],
    [
      'a zero-width space at a line start',
      'function a() {}\n\u200bfunction b() {}',
    ],
    ['a next-line character', 'function a() {}\u0085function b() {}'],
  ])('parses %s', (_label, source) => {
    expect(extractFunctions(source).map((i) => i.name)).toEqual(['a', 'b']);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('keeps offsets, so types after the character read correctly', () => {
    const [item] = extractFunctions(
      'function a(x:\u200b Map<string, number>) {}',
    );
    expect(item.paramDetails[0].type).toBe('Map<string, number>');
  });
});

describe('source that is not a string', () => {
  it('converts a Buffer', () => {
    const source = Buffer.from('/** Doc */\nfunction f(a) {}');
    expect(extractFunctions(source).map((i) => i.name)).toEqual(['f']);
    expect(parseJSDoc(source)).toHaveLength(1);
  });
});

describe('deeply nested source', () => {
  const tail = '\nfunction f() {}';

  it.each([
    ['nested arrays', `var x = ${'['.repeat(5000)}${']'.repeat(5000)};`],
    ['nested objects', `var x = ${'{a:'.repeat(5000)}1${'}'.repeat(5000)};`],
    ['nested blocks', `${'{'.repeat(6000)}${'}'.repeat(6000)}`],
    ['nested templates', `x = ${'`${'.repeat(3000)}1${'}`'.repeat(3000)};`],
    ['chained else branches', `if (a) {}${' else if (a) {}'.repeat(8000)}`],
    ['unbraced nested ifs', `${'if(a)'.repeat(6000)};`],
    ['nested conditionals', `x = ${'a ? b : '.repeat(12000)}c;`],
    ['curried arrows', `x = ${'a => '.repeat(6000)}c;`],
    ['a long concatenation', `x = ${Array(60000).fill('"r"').join(' +\n ')};`],
    ['a long method chain', `p${'.then(function(){})'.repeat(60000)};`],
    ['repeated unary operators', `x = ${'!'.repeat(100000)}c;`],
    ['repeated calls', `x = a${'()'.repeat(100000)};`],
    ['repeated new', `x = ${'new '.repeat(30000)}a;`],
    [
      'nested type arguments',
      `type X = ${'A<'.repeat(6000)}B${'>'.repeat(6000)};`,
    ],
  ])('skips %s with a warning instead of crashing', (_label, source) => {
    expect(extractFunctions(source + tail)).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('nested too deeply'),
    );
  });

  it.each([
    ['a lone carriage return', '\r'],
    ['a line separator', '\u2028'],
    ['a paragraph separator', '\u2029'],
  ])('ends a line comment at %s', (_label, lineBreak) => {
    const source = `// note${lineBreak}x = ${'['.repeat(5000)}${']'.repeat(5000)};`;
    expect(extractFunctions(source)).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('nested too deeply'),
    );
  });

  it.each([
    ['a line separator', '\u2028'],
    ['a paragraph separator', '\u2029'],
  ])('keeps %s inside a string', (_label, separator) => {
    const source = `x = "a${separator}" + ${'['.repeat(5000)}${']'.repeat(5000)};`;
    expect(extractFunctions(source)).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('nested too deeply'),
    );
  });

  it('counts else branches separated by a no-break space', () => {
    const source = `if (a) {}${'\u00a0else if (a) {}'.repeat(8000)}`;
    expect(extractFunctions(source)).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('nested too deeply'),
    );
  });

  it('skips a tree too deep for the parser to walk', () => {
    const source = `p${'.then(function(){})'.repeat(1800)};${tail}`;
    expect(extractFunctions(source)).toEqual([]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('syntax tree deeper than'),
    );
  });

  it.each([
    ['150 nested arrays', `var x = ${'['.repeat(150)}${']'.repeat(150)};`],
    ['200 chained else branches', `if (a) {}${' else if (a) {}'.repeat(200)}`],
    [
      'a 1,000-term concatenation',
      `x = ${Array(1000).fill('"r"').join(' + ')};`,
    ],
    ['brackets inside a string', `x = "${'(['.repeat(500)}";`],
    ['brackets inside a template', `x = \`${'{('.repeat(500)}\`;`],
    ['brackets inside a regular expression', `x = /${'\\('.repeat(500)}[(]/;`],
    [
      'brackets inside comments',
      `// ${'('.repeat(500)}\n/* ${'['.repeat(500)} */`,
    ],
    ['5,000 statements without semicolons', 'a.b = c.d + e.f\n'.repeat(5000)],
    [
      'an object with 3,000 conditional properties',
      `x = {${'a: b ? 1 : 2,\n'.repeat(3000)}};`,
    ],
    [
      '1,000 sibling JSX elements',
      `x = <ul>\n${"<li key={k}>it's {v}.</li>\n".repeat(1000)}</ul>;`,
    ],
    [
      '2,000 statements each using new and await',
      'const a = await new B()\n'.repeat(2000),
    ],
    ['600 separate if statements', 'if (a) b()\n'.repeat(600)],
    [
      '1,000 generic declarations',
      'const m: Map<string, Array<number>> = f<T>()\n'.repeat(1000),
    ],
  ])('still parses %s', (_label, source) => {
    expect(extractFunctions(source + tail).map((i) => i.name)).toEqual(['f']);
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('warnings about paths', () => {
  it('strips control characters when a directory cannot be read', async () => {
    await scanDirectory(path.join(tmpDir, 'missing\u001b[31m'));
    const [warning] = console.warn.mock.calls[0];
    expect(warning).toContain('Could not read directory');
    expect(warning).not.toContain('\u001b');
  });

  it('strips control characters when a file is too large', async () => {
    await parse('big\u001b[31m.js', `//${' '.repeat(1024 * 1024)}`);
    const [warning] = console.warn.mock.calls[0];
    expect(warning).toContain('exceeds 1 MB limit');
    expect(warning).not.toContain('\u001b');
  });
});

describe('item order', () => {
  it('lists routes of chained calls in source order', () => {
    const items = extractFunctions(
      [
        'const app = express();',
        'app.register((instance) => {',
        "  instance.get('/first', handler);",
        '}).after(() => {',
        "  app.get('/second', handler);",
        '});',
      ].join('\n'),
    );
    expect(items.filter((i) => i.type === 'route').map((i) => i.path)).toEqual([
      '/first',
      '/second',
    ]);
  });
});
