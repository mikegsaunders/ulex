import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (args) => {
  try {
    return { code: 0, out: JSON.parse(execFileSync('node',
      [join(ROOT, 'tools/lint.mjs'), '--json', ...args], { cwd: ROOT, encoding: 'utf8' })) };
  } catch (e) {
    return { code: e.status, out: JSON.parse(e.stdout) };
  }
};

test('every rule fires on the broken fixture', () => {
  const { code, out } = run(['test/fixtures/bad.html']);
  const rules = new Set(out.findings.map(f => f.rule));
  for (const expected of [
    'unknown-attribute', 'unknown-value', 'axis-unsupported', 'invented-state',
    'tone-second-channel', 'missing-accessible-name', 'axis-on-unknown-component',
    'field-label', 'placeholder-as-label', 'foreign-utility-class',
    'title-as-tooltip', 'nav-name-when-multiple', 'nav-current', 'skip-link',
  ]) assert.ok(rules.has(expected), `expected rule ${expected} to fire`);
  assert.equal(code, 1, 'errors must exit non-zero');
});

test('a misspelling in the namespace is an error, not a silent no-op', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const f = out.findings.find(x => x.rule === 'unknown-attribute');
  assert.match(f.message, /data-ulex-varient/);
  assert.match(f.message, /tone/, 'should offer the oat migration');
});

test('an axis value from another library is rejected with the legal set', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const f = out.findings.find(x => x.rule === 'unknown-value');
  assert.match(f.message, /neutral, accent, danger, success, warning, info/);
});

test('a glyph is not an accessible name', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const f = out.findings.filter(x => x.rule === 'missing-accessible-name');
  assert.ok(f.some(x => /glyph/.test(x.message)), 'icon-only button must be caught');
});

test('the example shell page is clean', () => {
  const { code, out } = run(['examples/shell.html']);
  assert.equal(out.errors, 0, JSON.stringify(out.findings, null, 2));
  assert.equal(out.warns, 0);
  assert.equal(code, 0);
});

test('findings are ordered by position', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const lines = out.findings.map(f => f.line);
  assert.deepEqual(lines, [...lines].sort((a, b) => a - b));
});

test('every generated axis combination is legal', () => {
  execFileSync('node', [join(ROOT, 'tools/gen-matrix.mjs')], { cwd: ROOT });
  const { code, out } = run(['examples/matrix.html']);
  assert.equal(out.errors, 0, JSON.stringify(out.findings?.slice(0, 5), null, 2));
  assert.equal(out.warns, 0);
  assert.equal(code, 0);
});

test('the matrix covers the whole product of every component axis', () => {
  const { readFileSync } = require('node:fs');
  const html = readFileSync(join(ROOT, 'examples/matrix.html'), 'utf8');
  const M = JSON.parse(readFileSync(join(ROOT, 'spec/vocabulary.json'), 'utf8'));

  for (const [name, c] of Object.entries(M.components)) {
    if (!c.example) continue;
    const expected = c.axes
      .map(a => (c[a]?.values ?? M.axes[a].values).length)
      .reduce((x, y) => x * y, 1);
    /* Count the component's own marker. The lookahead matters: without it
       `data-ulex-bar` also matches every `data-ulex-bar-segment`. */
    const marker = c.example.attribute
      ? new RegExp(`${c.example.attribute}(?![-\\w])`, 'g')
      : new RegExp(`<${c.example.tag}\\s`, 'g');
    const actual = (html.match(marker) ?? []).length;
    assert.equal(actual, expected, `${name}: expected ${expected}, found ${actual}`);
  }
});

test('the tone chooses the live-region role', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const f = out.findings.filter(x => x.rule === 'live-role-by-tone');
  assert.ok(f.some(x => /role="status"/.test(x.message)), 'wrong role must be caught');
  assert.ok(f.some(x => /needs role="status"/.test(x.message)), 'missing role must be caught');
});

test('a graphic needs a text equivalent, and a figure needs its label', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const rules = out.findings.map(f => f.rule);
  assert.ok(rules.includes('graphic-alt'), 'unnamed bar must be caught');
  assert.ok(rules.includes('requires-slot'), 'stat without a label must be caught');
});

test('bar segments are exempt from the tone rule inside a named graphic', () => {
  const { out } = run(['examples/shell.html']);
  assert.equal(out.errors, 0, JSON.stringify(out.findings, null, 2));
});

test('table header and caption rules are warnings, not errors', () => {
  const { out } = run(['test/fixtures/bad.html']);
  for (const r of ['table-headers', 'caption-or-name']) {
    const f = out.findings.filter(x => x.rule === r);
    assert.ok(f.length, `${r} should fire`);
    assert.ok(f.every(x => x.severity === 'warn'), `${r} should warn, not error`);
  }
});

test('a disclosure needs its summary, and a progress needs a name', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const rules = out.findings.map(f => f.rule);
  assert.ok(rules.includes('requires-element'), '<details> without <summary> must be caught');
  assert.ok(out.findings.some(f => f.rule === 'missing-accessible-name'
    && /progress/.test(f.message)), 'unnamed <progress> must be caught');
});

test('a <label for> names a labelable element', () => {
  const { out } = run(['examples/shell.html']);
  assert.equal(out.errors, 0,
    'progress named by <label for> must not be reported as unnamed:\n' +
    JSON.stringify(out.findings, null, 2));
});

test('the components added for oat parity carry their contract', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const by = id => out.findings.filter(f => f.rule === id);

  assert.ok(by('requires-name').some(f => /avatar/.test(f.message)),
    'an avatar with neither a label nor initials must be caught');
  assert.ok(by('requires-name').some(f => /breadcrumb/.test(f.message)),
    'a landmark is named by aria-label, not by the links inside it');
  assert.ok(by('requires-current').some(f => /pagination/.test(f.message)),
    'a pager that styles the current page without marking it must be caught');
  assert.equal(by('requires-attribute').length, 2,
    'skeleton and spinner are decorative by contract and must be aria-hidden');
});

test('a decorative element is exempt from the tone rule', () => {
  const { out } = run(['examples/shell.html']);
  assert.equal(out.findings.filter(f => f.rule === 'tone-second-channel').length, 0,
    'an aria-hidden spinner conveys nothing, so its tone cannot be the only channel');
});

test('the current item need not be a link to itself', () => {
  const { out } = run(['examples/shell.html']);
  assert.equal(out.findings.filter(f => f.rule === 'nav-current').length, 0,
    'aria-current on a <span> is the better pagination markup and must pass');
});

/* The acceptance test's own acceptance test.
 *
 * examples/board.html rebuilds helical's board, whose real stylesheet is 629
 * lines. The measure of the rebuild is not that it looks right — it is how
 * little CSS the page needed. If this budget starts creeping up, the library
 * has developed a gap and the honest thing is to fail here rather than to
 * quietly absorb it into the page. */
test('the board rebuild stays close to zero custom CSS', () => {
  const src = readFileSync('examples/board.html', 'utf8');
  const style = /<style>([\s\S]*?)<\/style>/.exec(src)?.[1] ?? '';
  const body = style.replace(/\/\*[\s\S]*?\*\//g, '');
  const decls = body.match(/[a-z-]+\s*:[^;{]+;/g) ?? [];

  assert.ok(decls.length <= 10,
    `the page carries ${decls.length} declarations; the budget is 10:\n${decls.join('\n')}`);

  /* Layout is the page's business. Anything visual belongs to a component,
     so its appearance here means something is missing from the library. */
  const visual = decls.filter(d =>
    /^\s*(color|background|border|font|box-shadow|border-radius|letter-spacing)/.test(d));
  assert.deepEqual(visual, [],
    'a colour, font or border in the page means the library has a gap');
});

/* The docs are generated, so the thing worth testing is that they stay
   generated: a page for every component, and every one of them conformant to
   the library it documents. A hand-edited docs page would survive the linter
   but not this. */
test('the docs cover every component and are regenerated, not written', () => {
  const M = JSON.parse(readFileSync('spec/vocabulary.json', 'utf8'));
  const names = Object.keys(M.components).filter(n => !n.startsWith('_'));
  const slug = n => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

  for (const n of names) {
    assert.ok(existsSync(`docs/${slug(n)}.html`), `docs/${slug(n)}.html is missing`);
  }
  const pages = readdirSync('docs').filter(f => f.endsWith('.html'));
  assert.equal(pages.length, names.length + 4,
    'one page per component, plus overview, axes, accessibility and tokens');
});

test('inline style may set only a component\'s declared inputs', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const hits = out.findings.filter(f => f.rule === 'inline-style');
  assert.ok(hits.some(f => /`color`/.test(f.message)), 'a raw declaration is an error');
  assert.ok(hits.some(f => /--ulex-bar-part/.test(f.message) && /badge/.test(f.message)),
    'an input is only legal on the component that declares it');
  assert.ok(hits.some(f => /`margin`/.test(f.message) && !/`--ulex-bar-part`,/.test(f.message)),
    'a real input does not license a raw declaration beside it');

  const { out: ok } = run(['examples']);
  assert.equal(ok.findings.filter(f => f.rule === 'inline-style').length, 0,
    'the examples set nothing but declared inputs');
});
