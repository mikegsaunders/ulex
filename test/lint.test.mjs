/**
 * Linter, generator and extension-check tests.
 *
 * The manifest says what each component must have, so the tests start there:
 * BROKEN holds one piece of markup for every rule the linter owns, and the first
 * test fails if a declared rule has none, or if its markup is not reported.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, matchesGlob } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintSource } from '../tools/lint.mjs';
import { load } from '../tools/vocabulary.mjs';
import { checkExtension, derive } from '../tools/derive.mjs';
import { check } from '../tools/rules.mjs';
import { parse } from '../tools/html.mjs';
import { BROKEN } from './broken.mjs';
import { resolveThemes } from '../tools/themes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(ROOT, f), 'utf8');
const M = JSON.parse(read('spec/vocabulary.json'));

const exec = (tool, args) => {
  try {
    return { code: 0, stdout: execFileSync('node', [join(ROOT, tool), ...args], { cwd: ROOT, encoding: 'utf8' }) };
  } catch (e) {
    return { code: e.status, stdout: e.stdout };
  }
};
/** A whole page, so a missing reference is an error rather than a warning. */
const page = body => `<!doctype html><html lang="en"><body>${body}</body></html>`;
const findings = (body, rule) => lintSource(page(body)).filter(f => !rule || f.rule === rule);

/* ---------- every rule a component declares ---------- */

const declared = Object.entries(M.components).flatMap(([name, c]) =>
  (c.a11y?.rules ?? []).map(r => ({ key: `${name}/${r.id}`, ...r })));

test('every rule the manifest gives the linter is enforced', () => {
  const rules = declared.filter(r => !r.by);
  assert.deepEqual(Object.keys(BROKEN).sort(), rules.map(r => r.key).sort(),
    'BROKEN needs exactly one entry for each rule without a `by`');
  for (const { key, id, severity } of rules) {
    const hit = findings(BROKEN[key], id);
    assert.ok(hit.length, `${key} is declared, but its broken markup passes`);
    assert.equal(hit[0].severity, severity ?? 'error', key);
  }
});

test('every rule the manifest gives to another check has one', () => {
  const browser = read('test/browser.test.mjs');
  for (const { key, by } of declared.filter(r => r.by)) {
    if (by === 'browser') assert.ok(browser.includes(`[${key}]`), `no test in browser.test.mjs names [${key}]`);
    else assert.equal(by, 'contrast', `${key}: "${by}" is not a check`);
  }
});

test('a toast in a region that announces it needs no role of its own', () => {
  const toast = role => `<div role="${role}"><output data-ulex-toast data-ulex-tone="danger">Failed.</output></div>`;
  assert.equal(findings(toast('alert'), 'live-role-by-tone').length, 0);
  assert.equal(findings(toast('status'), 'live-role-by-tone').length, 1, 'the wrong urgency');
});

test('a rule nothing checks is refused, in an extension too', () => {
  const file = 'test/fixtures/extension/unknown-rule.json';
  assert.throws(() => lintSource('<div data-odd-box></div>', { extensionFiles: [join(ROOT, file)] }),
    /box declares the rule "sparkles", which the linter has no check for/);
});

/* ---------- rules about any markup ---------- */

/* rule: [broken markup, what the message must say] */
const VOCABULARY = {
  'unknown-attribute': ['<button data-ulex-varient="danger">Delete</button>', /data-ulex-varient.*data-ulex-tone/],
  'unknown-value': ['<button data-ulex-tone="primary">Save</button>', /neutral, accent, danger, success, warning, info/],
  'axis-unsupported': ['<div data-ulex-alert data-ulex-shape="pill" role="status">Hi</div>', /does not support `shape`/],
  'axis-on-unknown-component': ['<div data-ulex-tone="accent">Notice</div>', /not a ulex component/],
  'invented-state': ['<button data-ulex-active="true">One</button>', /Use the platform/],
  'html-only': ['<div data-ulex-mode="dark"><p>Dark?</p></div>', /only on <html>/],
  'class-attribute': ['<button class="outline small">Cancel</button>', /"outline"/],
  'style-element': ['<style>.loud { color: red; }</style>', /ulex\.extend\.json/],
  'inline-style': ['<p style="color: red">Loud</p>', /`color`/],
  'input-value': ['<div data-ulex-skeleton="line" aria-hidden="true" style="--ulex-skeleton-w: wide"></div>', /a CSS length or percentage/],
  'title-as-tooltip': ['<button title="Removes it for good">Remove</button>', /data-ulex-tooltip/],
  'unspaced-blocks':
    ['<main data-ulex-main><div data-ulex-row>1</div><div data-ulex-row>2</div></main>', /data-ulex-stack/],
  'duplicate-attribute': ['<button data-ulex-tone="danger" data-ulex-tone="info">Delete</button>', /keeps only the first, "danger"/],
  'duplicate-id': ['<p id="a">One</p><p id="a">Two</p>', /id="a" is already used/],
  'unfinished-tag': ['<p>Hi</p><button data-ulex-tone="danger>Delete</button>', /never ends/],
  'self-closing': ['<span data-ulex-spinner aria-hidden="true" /><button>Pay</button>', /does not close itself/],
  'control-name': ['<form><input type="email" placeholder="Email"></form>', /placeholder is not a label/],
  'missing-reference': ['<button popovertarget="gone">Actions</button>', /`popovertarget` points at "gone"/],
};
const WARNINGS = ['title-as-tooltip', 'unspaced-blocks'];

test('every rule about the vocabulary is enforced, and says what to do', () => {
  for (const [rule, [html, says]] of Object.entries(VOCABULARY)) {
    const [hit] = findings(html, rule);
    assert.ok(hit, rule);
    assert.match(hit.message, says, rule);
    assert.equal(hit.severity, WARNINGS.includes(rule) ? 'warn' : 'error', rule);
  }
});

test('no rule in the linter is left untested', () => {
  const tested = new Set([...Object.keys(VOCABULARY), ...Object.keys(BROKEN).map(k => k.split('/')[1])]);
  const inPage = [...read('tools/rules.mjs').matchAll(/add\([^;]*?'([a-z]+(?:-[a-z]+)+)',/g)].map(m => m[1]);
  assert.ok(inPage.length > 10, 'the linter\'s rule names are found');
  assert.deepEqual(inPage.filter(r => !tested.has(r)), []);
});

/* ---------- where the line falls ---------- */

test('what gives a control its name, and what does not', () => {
  const named = html => findings(html, 'accessible-name').length === 0;
  for (const html of ['<button>Save</button>', '<button aria-label="Close">&times;</button>',
    '<button><img src="x.png" alt="Settings"></button>', '<input type="submit">',
    '<input type="button" value="Save">', '<label for="p">Done</label><progress id="p"></progress>',
    '<p id="n">Close</p><button aria-labelledby="n">&times;</button>',
    '<button><svg><title>Settings</title></svg></button>',
    '<button><span aria-label="Close">&times;</span></button>',
    '<button><svg role="img" aria-labelledby="t"><title id="t">Settings</title></svg></button>']) assert.ok(named(html), html);
  for (const html of ['<button></button>', '<button>&times;</button>', '<button aria-label=""></button>',
    '<button aria-labelledby=""></button>', '<button><img src="x.png" alt=""></button>',
    '<button><span aria-hidden="true">Save</span></button>',
    '<button><svg><title></title></svg></button>',
    '<button><svg aria-hidden="true"><title>Settings</title></svg></button>',
    '<button><span aria-label="&times;">Close</span></button>', '<input type="button">']) assert.ok(!named(html), html);
});

test('a group is named by role and label, or by a fieldset\'s legend', () => {
  for (const html of ['<fieldset data-ulex-group="button"><legend>View</legend><button>List</button></fieldset>',
    '<div data-ulex-group="button" role="group" aria-label="View"><button>List</button></div>']) {
    assert.deepEqual(findings(html), [], html);
  }
});

test('a button group says which of its toggles are pressed, all or none', () => {
  const mixed = buttons => findings(
    `<div data-ulex-group="button" role="group" aria-label="View">${buttons}</div>`, 'pressed-together').length;
  assert.equal(mixed('<button aria-pressed="true">List</button><button>Grid</button>'), 1);
  assert.equal(mixed('<button aria-pressed="true">List</button><button aria-pressed="false">Grid</button>'), 0);
  assert.equal(mixed('<button>Save</button><button>Copy</button>'), 0, 'not toggles');
  assert.equal(mixed('<button aria-pressed="true">Bold</button><button popovertarget="m">More</button>'), 0,
    'a button that opens a menu is not a toggle');
  assert.equal(mixed('<button aria-pressed="{{ on }}">List</button><button aria-pressed="false">Grid</button>'), 0);
});

test('references are errors in a page, warnings in a fragment, and left alone in a template', () => {
  const severity = src => lintSource(src).filter(f => f.rule === 'missing-reference').map(f => f.severity);
  const html = '<button popovertarget="m">Actions</button>';
  assert.deepEqual(severity(page(html)), ['error']);
  assert.deepEqual(severity(html), ['warn'], 'the menu may be in another file');
  assert.deepEqual(severity(page('<button popovertarget="m-{{ id }}">Actions</button>')), []);
  assert.deepEqual(findings('<button {% if a %}data-ulex-tone="info"{% else %}data-ulex-tone="danger"{% endif %}>Go</button>',
    'duplicate-attribute'), [], 'a template choosing between two values');
  assert.equal(findings('<p id="a">A</p><p aria-describedby="a b c">Text</p>', 'missing-reference').length, 2,
    'each id in a list');
  for (const html of ['<button commandfor="gone" command="show-modal">Open</button>',
    '<label for="i">City</label><input id="i" list="gone">',
    '<label for="i">City</label><input id="i" aria-invalid="true" aria-errormessage="gone">']) {
    assert.equal(findings(html, 'missing-reference').length, 1, html);
  }
});

test('inline style may set a declared input, and nothing beside it', () => {
  const bar = style => findings(`<div data-ulex-bar role="img" aria-label="3 of 4">
    <span data-ulex-bar-segment style="${style}"></span></div>`, 'inline-style').map(f => f.message);
  assert.deepEqual(bar('--ulex-bar-part: 3'), []);
  assert.match(bar('--ulex-bar-part: 3; margin: 0 2px')[0], /sets `margin`,/);
  assert.match(findings('<span data-ulex-badge style="--ulex-bar-part: 3">3</span>', 'inline-style')[0].message, /badge/);
});

test('a placeholder says which shape it is, since without one it draws nothing', () => {
  assert.match(findings('<div data-ulex-skeleton aria-hidden="true"></div>', 'unknown-value')[0].message, /line, block/);
});

test('an input takes only the kind of value it declares', () => {
  const values = {
    part: ['3', '0', '.5', '+1e3', 'calc(1 + 2)', 'var(--n)', 'initial', '{{ share }}'],
    notPart: ['banana', '-3', '50%', '3px', '3 4', '', 'NaN'],
    width: ['60%', '3rem', '0', '0.0', '12.5PX', 'min(100%, 20rem)', 'VAR(--w)'],
    notWidth: ['60', '60 %', '-1rem', 'auto', '3rm', 'undefined'],
  };
  const part = v => findings(`<div data-ulex-bar role="img" aria-label="Three"><span data-ulex-bar-segment style="--ulex-bar-part: ${v}"></span></div>`);
  const width = v => findings(`<div data-ulex-skeleton="line" aria-hidden="true" style="--ulex-skeleton-w: ${v}"></div>`);
  for (const v of values.part) assert.deepEqual(part(v), [], `part ${v}`);
  for (const v of values.width) assert.deepEqual(width(v), [], `width ${v}`);
  for (const v of values.notPart) assert.deepEqual(part(v).map(f => f.rule), ['input-value'], `part ${v}`);
  for (const v of values.notWidth) assert.deepEqual(width(v).map(f => f.rule), ['input-value'], `width ${v}`);
  assert.match(part('banana')[0].message, /--ulex-bar-part: banana.*a plain number/);
});

test('an extension can say what its inputs take', () => {
  const M = load().M;
  const x = input => ({ prefix: 'odd', components: { box: { match: ['[data-odd-box]'], inputs: { '--odd-w': input } } } });
  assert.throws(() => checkExtension(x({ type: 'colour', about: 'a' }), M, 'odd'), /has the type "colour"; the types are number and length/);
  const rules = (input, v) => {
    const tree = parse(`<div data-odd-box style="--odd-w: ${v}"></div>`);
    return check(tree, derive(M, [{ ...checkExtension(x(input), M, 'odd'), label: 'odd' }]), { whole: false }).map(f => f.rule);
  };
  assert.deepEqual(rules({ type: 'length', about: 'a' }, 'wide'), ['input-value']);
  assert.deepEqual(rules('a description alone', 'wide'), []);
});

test('findings are in order and point at the attribute', () => {
  const out = lintSource('<p>\n  <button\n    data-ulex-tone="primary">Save</button>\n</p>\n<div data-ulex-tone="info">x</div>');
  assert.deepEqual(out.map(f => [f.line, f.col]), [[3, 5], [5, 6]]);
});

/* ---------- pages that must pass ---------- */

test('the examples and the generated docs lint clean, and errors exit non-zero', () => {
  for (const target of ['examples', 'docs']) {
    const { code, stdout } = exec('tools/lint.mjs', ['--json', target]);
    const out = JSON.parse(stdout);
    assert.deepEqual(out.findings.slice(0, 5), []);
    assert.ok(out.files > 3);
    assert.equal(code, 0);
  }
  assert.equal(exec('tools/cli.mjs', ['lint', 'test/fixtures/extension/page.html']).code, 1);
});

/* ULX-8: paratext's review UI carried about sixty lines of workaround CSS
   over oat. Rebuilt on ulex, its only page CSS is the split layout in the
   examples' extension, and this holds it there. */
test('the paratext review screens need no more than twelve declarations of their own', () => {
  let count = 0;
  for (const m of read('examples/ext/examples.css').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].includes('data-ex-split')) continue;
    count += m[2].split(';').filter(d => d.trim() && d.includes(':')).length;
  }
  assert.ok(count > 0, 'the split rules are found');
  assert.ok(count <= 12, `${count} declarations`);
});

/* ---------- generated output ---------- */

/* resolveThemes throws if a theme leaves a token out, which it would then take
   from lichen, or if chalk's two copies differ. */
test('three themes, each stating every token', () => {
  assert.deepEqual(Object.keys(resolveThemes(ROOT)), ['lichen', 'granite', 'chalk']);
});

test('the matrix holds the whole product of every component axis', () => {
  const html = read('examples/matrix.html');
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

test('an extension is as closed as the core, and lifts no other rule', () => {
  const out = lintSource(read('test/fixtures/extension/page.html'),
    { extensionFiles: [join(ROOT, 'test/fixtures/extension/ulex.extend.json')] });
  assert.deepEqual(out.map(f => f.rule), ['unknown-attribute', 'class-attribute', 'style-element'],
    'the declared panel, with a core axis and its input, is clean');
  assert.match(out[0].message, /data-demo-pannel.*not declared in .*ulex\.extend\.json/);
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
    ['a core colour given a new value', /sets --ulex-text/],
    ['a core component', /"\[data-ulex-card\]" selects core attributes/],
  ]) assert.match(bad.stdout, pattern, what);
});

test('the types and editor hints cover the whole vocabulary, and are published', () => {
  const { known, bare, M } = load();
  const types = read('dist/attributes.d.ts');
  const hints = new Map(JSON.parse(read('dist/ulex.html-data.json')).globalAttributes.map(a => [a.name, a]));
  assert.deepEqual([...hints.keys()], [...known.keys()]);
  for (const [name, values] of known) {
    const type = types.match(new RegExp(`'${name}'\\?: (.*) \\| undefined;`))?.[1];
    assert.ok(type, `${name} has a type`);
    for (const v of values ?? []) assert.ok(type.includes(`'${v}'`), `${name}="${v}"`);
    assert.deepEqual(hints.get(name).values?.map(v => v.name), values ?? undefined, name);
    if (bare.has(name) && !M.freeText.includes(name)) assert.match(type, /'' \| true$/, `${name} alone`);
  }
  const pkg = JSON.parse(read('package.json'));
  const targets = Object.values(pkg.exports).flatMap(e => (typeof e === 'string' ? [e] : Object.values(e)));
  for (const t of targets) {
    assert.ok(existsSync(join(ROOT, t)), `${t} exists`);
    assert.ok(pkg.files.some(f => matchesGlob(t.slice(2), f)), `${t} is published`);
  }
});

test('an attribute React writes as ="true" is one with no value', () => {
  assert.equal(lintSource('<main data-ulex-main="true"></main>').length, 0);
  assert.equal(findings('<button data-ulex-tone="true">Go</button>', 'unknown-value').length, 1);
  assert.equal(findings('<main data-ulex-main="yes"></main>').length > 0, true);
});

test('every command works from the published files alone, on the project it is run in', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ulex-pack-'));
  const pkg = join(dir, 'pkg'), app = join(dir, 'app');
  const run = (...args) => {
    try { return { code: 0, out: execFileSync('node', [join(pkg, 'tools/cli.mjs'), ...args], { cwd: app, encoding: 'utf8', stdio: 'pipe' }) }; }
    catch (e) { return { code: e.status, out: e.stdout + e.stderr }; }
  };
  try {
    /* dist is built when packing; no command reads it. */
    for (const f of JSON.parse(read('package.json')).files.filter(f => !f.startsWith('dist/'))) {
      cpSync(join(ROOT, f), join(pkg, f), { recursive: true });
    }
    cpSync(join(ROOT, 'test/fixtures/extension'), app, { recursive: true });
    writeFileSync(join(app, 'page.html'), page('<button data-ulex-varient="danger">Delete</button>'));

    const lint = run('lint', 'page.html');
    assert.equal(lint.code, 1, lint.out);
    assert.match(lint.out, /^page\.html$/m, 'paths are relative to where it is run');
    const ext = run('check-extensions');
    assert.equal(ext.code, 0, ext.out);
    assert.match(ext.out, /^1 extension\(s\)/m, 'with no argument it finds the project\'s own');
    assert.equal(run('skill', 'install', '--project').code, 0);
    assert.ok(existsSync(join(app, '.claude/skills/ulex/SKILL.md')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a run that checked nothing is not a pass', () => outside(({ app, run }) => {
  writeFileSync(join(app, 'ok.html'), '<p>Fine</p>');
  writeFileSync(join(app, 'BAD.HTML'), '<button data-ulex-tone="loud">x</button>');
  writeFileSync(join(app, 'page.jsx'), '<p/>');
  mkdirSync(join(app, 'empty'));
  symlinkSync(join(app, 'gone'), join(app, 'broken.html'));
  for (const args of [['nope.html'], ['ok.html', 'nope.html'], ['page.jsx'], ['empty'], ['--jsno', 'ok.html']]) {
    assert.equal(run('lint', ...args).code, 2, args.join(' '));
  }
  assert.equal(run('lint', 'ok.html').code, 0);
  assert.equal(run('lint', '--help').code, 0);
  const all = run('lint');
  assert.equal(all.code, 1);
  assert.match(all.out, /BAD\.HTML[\s\S]*2 file\(s\)/, 'the current folder, whatever the case of the name');
  assert.equal(run('check-extensions').code, 2, 'no extension found');
  assert.equal(run('skill', 'install', '--projct').code, 2, 'a mistyped option installs nothing');
}));

test('--json arrives whole down a pipe', () => outside(({ app, run }) => {
  writeFileSync(join(app, 'big.html'), '<button data-ulex-tone="loud">x</button>\n'.repeat(1500));
  const r = run('lint', '--json', 'big.html');
  assert.equal(r.code, 1);
  assert.equal(JSON.parse(r.out).findings.length, 1500);
}));

test('values: a template\'s are left alone, and a missing or invented one is not', () => {
  const rules = html => lintSource(html).filter(f => f.severity === 'error').map(f => f.rule);
  for (const html of ['<button data-ulex-tone="{{ tone }}">x</button>', '<button data-ulex-tone="<%= t %>">x</button>',
    '<button data-ulex-tone="{% if ok %}success{% else %}danger{% endif %}">x</button>',
    '<button><?= $label ?></button>', '<p style="{{ s }}">x</p>']) assert.deepEqual(rules(html), [], html);
  for (const html of ['<button data-ulex-tone>x</button>', '<span data-ulex-badge="danger">x</span>',
    '<div data-ulex-skeleton="circle" aria-hidden="true"></div>', '<div data-ulex-code="fancy"><pre><code>x</code></pre></div>']) {
    assert.deepEqual(rules(html), ['unknown-value'], html);
  }
  assert.deepEqual(rules('<div data-ulex-code="numbered"><pre><code>x</code></pre></div>'), []);
});

test('a plain dot is only its colour, unless it is labelled', () => {
  const tone = html => findings(`<span data-ulex-badge data-ulex-tone="danger"${html}</span>`, 'tone-second-channel').length;
  for (const html of ['>●', '>&#9679;', '> ■ ', '>&bull;']) assert.equal(tone(html), 1, html);
  for (const html of [' role="img" aria-label="Failed">●', '>● Failed', '>✗', '>{{ status }}']) assert.equal(tone(html), 0, html);
});

test('names and entities a browser would read differently', () => {
  assert.equal(findings('<progress value="1">50%</progress>', 'accessible-name').length, 1, 'fallback text is no name');
  assert.equal(findings('<button>&#99999999999;</button>', 'accessible-name').length, 1, 'an impossible character');
  assert.equal(findings('<a href=/docs/>Docs</a><p id="a">x</p>', 'self-closing').length, 0);
  assert.equal(findings('<button><svg><path d="M0 0"/></svg>Go</button>', 'self-closing').length, 0);
});

test('an extension declares only names of its own, and only core values that exist', () => outside(({ app }) => {
  const file = join(app, 'ulex.extend.json');
  const load = box => {
    writeFileSync(file, JSON.stringify({ prefix: 'x', css: [], components: { box } }));
    return () => lintSource('<p>x</p>', { extensionFiles: [file] });
  };
  assert.throws(load({ match: ['[data-x-box]'], slots: ['data-ulex-tone'] }), /declares data-ulex-tone/);
  assert.throws(load({ match: ['[data-x-box]'], attributes: { 'data-ulex-size': ['huge'] } }), /declares data-ulex-size/);
  assert.throws(load({ match: ['[data-x-box][data-ulex-tone="loud"]'] }), /not in the core vocabulary/);
  assert.doesNotThrow(load({ match: ['[data-x-box]'], slots: ['data-x-lid'] }));
}));

test('extension CSS: what reaches past its own elements fails, and valid CSS does not', () => outside(({ app, run }) => {
  mkdirSync(join(app, 'reference'));
  writeFileSync(join(app, 'reference', 'ulex.extend.json'),
    JSON.stringify({ prefix: 'x', css: ['x.css'], components: { box: { match: ['[data-x-box]'] } } }));
  const check = css => {
    writeFileSync(join(app, 'reference', 'x.css'), `@layer ulex.extensions {\n${css}\n}\n`);
    return run('check-extensions');
  };
  for (const css of ['button:not([data-x-box]) { display: none }', '[data-x-box] ~ button { color: inherit }',
    '[data-x-box].loud { margin: 0 }', '[data-x-box] { --x-c: red; }',
    '[data-x-box] { @media print { color: red; } }']) assert.equal(check(css).code, 1, css);
  for (const css of ['@keyframes x-in { from { opacity: 0 } 50%, to { opacity: 1 } }',
    '[data-x-box] { &:hover { margin: 0 } }', '[data-x-box]:is(a, button) { margin: 0 }', '[data-x-box] > p { margin: 0 }',
    '[data-x-box]::before { content: "a { b; } , c"; }',
    '[data-x-box] { background: url("data:image/svg+xml;utf8,<svg/>"); }']) {
    const r = check(css);
    assert.equal(r.code, 0, `${css}\n${r.out}`);
  }
}));

/* A repository being worked on is not trusted: neither command may read or
   replace anything outside it, whatever its files name or link to. */
const outside = body => {
  const dir = mkdtempSync(join(tmpdir(), 'ulex-out-')), app = join(dir, 'app');
  const run = (...args) => {
    try { return { code: 0, out: execFileSync('node', [join(ROOT, 'tools/cli.mjs'), ...args], { cwd: app, encoding: 'utf8', stdio: 'pipe' }) }; }
    catch (e) { return { code: e.status, out: e.stdout + e.stderr }; }
  };
  mkdirSync(app);
  try { body({ dir, app, run }); } finally { rmSync(dir, { recursive: true, force: true }); }
};

test('an extension manifest cannot make the checker read another file', () => outside(({ dir, app, run }) => {
  writeFileSync(join(dir, 'secret'), 'KEY=canary\nURL=https://${HOST}\n');
  writeFileSync(join(app, '.env'), 'KEY=canary\nURL=https://${HOST}\n');
  symlinkSync(join(dir, 'secret'), join(app, 'linked.css'));
  for (const css of ['../secret', join(dir, 'secret'), 'linked.css', '.env']) {
    writeFileSync(join(app, 'ulex.extend.json'), JSON.stringify({ prefix: 'ex', css: [css] }));
    const r = run('check-extensions');
    assert.equal(r.code, 1, css);
    assert.match(r.out, /not a \.css file in the manifest's folder/, css);
    assert.doesNotMatch(r.out, /canary/, css);
  }
}));

test('a project skill install stays inside the project', () => outside(({ dir, app, run }) => {
  mkdirSync(join(dir, 'dev/ulex'), { recursive: true });
  writeFileSync(join(dir, 'dev/ulex/work.txt'), 'x');
  mkdirSync(join(app, '.claude'));
  symlinkSync('../../dev', join(app, '.claude/skills'));
  const r = run('skill', 'install', '--project');
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /leads outside this project/);
  assert.ok(existsSync(join(dir, 'dev/ulex/work.txt')), 'what the link leads to is untouched');
  assert.ok(!existsSync(join(app, '.agents')), 'nothing is half installed');

  /* One skills folder shared by a link within the project is fine. */
  rmSync(join(app, '.claude/skills'));
  mkdirSync(join(app, '.agents/skills'), { recursive: true });
  symlinkSync('../.agents/skills', join(app, '.claude/skills'));
  assert.equal(run('skill', 'install', '--project').code, 0);
  assert.ok(existsSync(join(app, '.claude/skills/ulex/SKILL.md')));
}));

test('a broken or circular link does not stop either check', () => outside(({ app, run }) => {
  symlinkSync('nowhere', join(app, 'broken'));
  symlinkSync('.', join(app, 'loop'));
  writeFileSync(join(app, 'ulex.extend.json'), JSON.stringify({ prefix: 'x', css: [], components: {} }));
  writeFileSync(join(app, 'a.html'), '<p>x</p>');
  assert.equal(run('check-extensions').code, 0);
  assert.equal(run('lint').code, 0);
}));
