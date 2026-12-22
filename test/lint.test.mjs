/**
 * Linter, generator and extension-check tests.
 *
 * Each input is linted once and the result shared: the linter is a separate
 * process, and spawning it per assertion was most of this file's running time.
 * A rule that only needs to fire is one row in the first test; a test of its
 * own is kept for something more -- a message's content, a severity, or an
 * exemption the rule must respect.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const M = JSON.parse(readFileSync(join(ROOT, 'spec/vocabulary.json'), 'utf8'));

const exec = (tool, args) => {
  try {
    return { code: 0, stdout: execFileSync('node', [join(ROOT, tool), ...args], { cwd: ROOT, encoding: 'utf8' }) };
  } catch (e) {
    return { code: e.status, stdout: e.stdout };
  }
};
const cache = new Map();
const lint = target => {
  if (!cache.has(target)) {
    const { code, stdout } = exec('tools/lint.mjs', ['--json', target]);
    cache.set(target, { code, out: JSON.parse(stdout) });
  }
  return cache.get(target);
};
const findings = (target, rule) => lint(target).out.findings.filter(f => f.rule === rule);

const BAD = 'test/fixtures/bad.html';
const EXT = 'test/fixtures/extension/page.html';

/* ---------- the broken fixture ---------- */

test('every rule fires on the broken fixture, and errors exit non-zero', () => {
  const rules = new Set(lint(BAD).out.findings.map(f => f.rule));
  for (const rule of [
    'unknown-attribute', 'unknown-value', 'axis-unsupported', 'invented-state',
    'axis-on-unknown-component', 'tone-second-channel', 'live-role-by-tone',
    'missing-accessible-name', 'field-label', 'placeholder-as-label',
    'graphic-alt', 'requires-slot', 'requires-element', 'requires-name',
    'requires-current', 'requires-attribute', 'inline-style', 'class-attribute',
    'style-element', 'title-as-tooltip', 'nav-name-when-multiple', 'nav-current',
    'skip-link', 'table-headers', 'caption-or-name', 'aria-pattern',
    'unspaced-blocks',
  ]) assert.ok(rules.has(rule), `expected ${rule} to fire`);
  assert.equal(lint(BAD).code, 1);
});

test('a renamed value names its replacement', () => {
  const f = findings(BAD, 'unknown-value').find(f => f.message.includes('quiet'));
  assert.ok(f, 'the old theme name is reported');
  assert.match(f.message, /renamed\. Use data-ulex-theme="lichen"/);
  const { values } = JSON.parse(readFileSync(join(ROOT, 'spec/vocabulary.json'), 'utf8')).migrations;
  assert.deepEqual(values['data-ulex-theme'],
    { plain: 'granite', relaxed: 'granite', quiet: 'lichen', compact: 'lichen' },
    'every earlier theme name leads to a current one');
});

/* The palette is core, so a colour granite left out would be lichen's. */
test('granite states every colour the default palette does', () => {
  const colours = file => new Set([...readFileSync(join(ROOT, file), 'utf8')
    .matchAll(/(--ulex-[a-z-]+):\s*(?:light-dark\(\s*)?#/g)].map(m => m[1]));
  const granite = colours('themes/granite.css');
  assert.deepEqual([...colours('src/css/01-palette.css')].filter(t => !granite.has(t)), []);
});

test('touching blocks in main are a warning that names the fix', () => {
  const f = findings(BAD, 'unspaced-blocks');
  assert.ok(f.length, 'two rows straight in main are reported');
  assert.equal(f[0].severity, 'warn');
  assert.match(f[0].message, /data-ulex-stack/);
  assert.equal(findings('examples/shell.html', 'unspaced-blocks').length, 0,
    'a heading or paragraph between blocks spaces them');
});

/* ULX-8: paratext's review UI carried about sixty lines of workaround CSS
   over oat. Rebuilt on ulex, its only page CSS is the split layout in the
   examples' extension, and this holds it there. */
test('the paratext review screens need no more than twelve declarations of their own', () => {
  const css = readFileSync(join(ROOT, 'examples/ext/examples.css'), 'utf8');
  let count = 0;
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].includes('data-ex-split')) continue;
    count += m[2].split(';').filter(d => d.trim() && d.includes(':')).length;
  }
  assert.ok(count > 0, 'the split rules are found');
  assert.ok(count <= 12, `${count} declarations`);
  for (const f of ['review.html', 'review-results.html', 'review-eval.html']) {
    assert.equal(lint(`examples/${f}`).out.findings.length, 0, `${f} lints clean`);
  }
});

test('findings are ordered by position', () => {
  const lines = lint(BAD).out.findings.map(f => f.line);
  assert.deepEqual(lines, [...lines].sort((a, b) => a - b));
});

test('a misspelling is caught, with the likely meaning offered', () => {
  const f = findings(BAD, 'unknown-attribute')[0];
  assert.match(f.message, /data-ulex-varient/);
  assert.match(f.message, /tone/, 'should suggest the axis it most likely meant');
});

test('an unknown axis value is rejected with the legal set', () => {
  assert.match(findings(BAD, 'unknown-value')[0].message, /neutral, accent, danger, success, warning, info/);
});

test('messages say what was wrong specifically', () => {
  assert.ok(findings(BAD, 'missing-accessible-name').some(f => /glyph/.test(f.message)),
    'an icon-only button: a glyph is not a name');
  assert.ok(findings(BAD, 'missing-accessible-name').some(f => /progress/.test(f.message)),
    'an unnamed progress');
  const roles = findings(BAD, 'live-role-by-tone').map(f => f.message);
  assert.ok(roles.some(m => /but this is role=/.test(m)), 'a wrong live-region role');
  assert.ok(roles.some(m => /needs role="status"/.test(m)), 'a missing one');
  assert.ok(findings(BAD, 'requires-name').some(f => /breadcrumb/.test(f.message)),
    'a landmark is named by aria-label, not by the links inside it');
});

test('table header and caption rules are warnings, not errors', () => {
  for (const r of ['table-headers', 'caption-or-name']) {
    assert.ok(findings(BAD, r).every(f => f.severity === 'warn'), `${r} should warn`);
  }
});

test('inline style may set only a component\'s declared inputs', () => {
  const hits = findings(BAD, 'inline-style').map(f => f.message);
  assert.ok(hits.some(m => /`color`/.test(m)), 'a raw declaration');
  assert.ok(hits.some(m => /--ulex-bar-part/.test(m) && /badge/.test(m)),
    'an input on a component that does not declare it');
  assert.ok(hits.some(m => /`margin`/.test(m) && !/`--ulex-bar-part`,/.test(m)),
    'a real input does not license a raw declaration beside it');
});

/* ---------- pages that must pass ---------- */

/* These pages exercise every exemption the rules make -- a <label for> naming
   a progress, bar segments inside a named graphic, an aria-hidden spinner
   carrying a tone, the current page as a <span>, language-* on <code>,
   declared inputs in style -- so a rule that grows too strict fails here. */
test('the examples and the generated docs lint clean', () => {
  for (const target of ['examples', 'docs']) {
    const { code, out } = lint(target);
    assert.equal(out.errors + out.warns, 0, JSON.stringify(out.findings.slice(0, 5), null, 2));
    assert.equal(code, 0);
  }
});

/* ---------- generated output ---------- */

test('the matrix holds the whole product of every component axis', () => {
  const html = readFileSync(join(ROOT, 'examples/matrix.html'), 'utf8');
  for (const [name, c] of Object.entries(M.components)) {
    if (!c.example) continue;
    const expected = c.axes.map(a => (c[a]?.values ?? M.axes[a].values).length)
      .reduce((x, y) => x * y, 1);
    /* The lookahead keeps data-ulex-bar from also counting data-ulex-bar-segment. */
    const marker = c.example.attribute
      ? new RegExp(`${c.example.attribute}(?![-\\w])`, 'g')
      : new RegExp(`<${c.example.tag}\\s`, 'g');
    assert.equal((html.match(marker) ?? []).length, expected, name);
  }
});

test('the docs have a page for every component and nothing else', () => {
  const slug = n => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const names = Object.keys(M.components).filter(n => !n.startsWith('_'));
  for (const n of names) assert.ok(existsSync(join(ROOT, `docs/${slug(n)}.html`)), n);
  const pages = readdirSync(join(ROOT, 'docs')).filter(f => f.endsWith('.html'));
  assert.equal(pages.length, names.length + 4, 'components, plus overview, axes, accessibility, tokens');
});

/* ---------- extensions ---------- */

test('an extension\'s declared components pass, and its namespace is closed', () => {
  const all = lint(EXT).out.findings;
  assert.ok(!all.some(f => f.line <= 8), 'the declared panel, with a core axis and its input, is clean');
  const typo = findings(EXT, 'unknown-attribute');
  assert.equal(typo.length, 1);
  assert.match(typo[0].message, /data-demo-pannel.*not declared in .*ulex\.extend\.json/);
});

test('classes and <style> stay errors on a page with an extension', () => {
  assert.equal(findings(EXT, 'class-attribute').length, 1);
  assert.equal(findings(EXT, 'style-element').length, 1);
});

test('extension CSS is held to its layer, its own attributes and token colours', () => {
  const ok = exec('tools/check-extensions.mjs', ['test/fixtures/extension/ulex.extend.json']);
  assert.equal(ok.code, 0, ok.stdout);

  const bad = exec('tools/check-extensions.mjs', ['test/fixtures/bad.extend.json']);
  assert.equal(bad.code, 1);
  for (const [what, pattern] of [
    ['a rule outside the layer', /outside @layer ulex\.extensions/],
    ['a class', /uses a class/],
    ['a hex colour', /#ff0000 -- a literal colour/],
    ['a named colour', /"white" is a literal colour/],
    ['a variable that is not a token', /reads --brand/],
    ['a bare element', /"button" does not target a data-bad-\* attribute/],
    ['a core component', /"\[data-ulex-card\]" selects core attributes/],
  ]) assert.match(bad.stdout, pattern, what);
});
