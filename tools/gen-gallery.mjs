#!/usr/bin/env node
/**
 * Writes examples/gallery.html: every component, grouped, with a switcher for
 * every page-wide style the library has.
 *
 * The page is derived. Its sections come from spec/demos.html, each section's
 * notes and axes from the manifest, and the switcher from the manifest's
 * rootAttributes -- so a new theme, mode or level appears in the
 * switcher without anyone touching this file, and a new component without a
 * demo fails the browser test that checks the gallery for every selector.
 *
 * `--bundle` writes dist/gallery.html instead: one self-contained file with
 * every stylesheet and script inlined and no <html>, <head> or <body>, so it
 * opens from disk and can be published anywhere that wraps a fragment in its
 * own document -- a claude.ai Artifact, for one.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { load } from './vocabulary.mjs';

const { ROOT, M, P } = load();
const BUNDLE = process.argv.includes('--bundle');

const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* A manifest note as prose: `code` and -- are how its plain text spells them. */
const prose = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/ -- /g, ' &mdash; ');
const slug = n => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const words = n => n.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();

/* ---------- demos ---------- */

const demoSrc = readFileSync(join(ROOT, 'spec/demos.html'), 'utf8');
const demos = [...demoSrc.matchAll(
  /<template\s+data-demo="([^"]+)"\s+data-group="([^"]+)"(?:\s+data-also="([^"]*)")?\s*>([\s\S]*?)<\/template>/g)]
  .map(([, name, group, also, html]) => ({ name, group, also: also ? also.split(/\s+/) : [], html }));

for (const d of demos) {
  if (!M.components[d.name]) throw new Error(`demos.html: "${d.name}" is not a manifest component`);
}
const groups = [...new Set(demos.map(d => d.group))];

/* ---------- the switcher, from rootAttributes ---------- */

const switches = Object.entries(M.rootAttributes)
  .filter(([a]) => !a.startsWith('_'))
  .map(([attr, values]) => ({
    attr, values,
    key: attr.replace(`data-${P}-`, ''),
    label: attr.replace(`data-${P}-`, '').replace(/^./, c => c.toUpperCase()),
  }));

const switcher = switches.map(s => `
      <div data-${P}-field data-${P}-size="sm">
        <label for="g-sw-${s.key}">${esc(s.label)}</label>
        <select id="g-sw-${s.key}">
${s.values.map(v => `          <option value="${esc(v)}">${esc(v)}</option>`).join('\n')}
        </select>
      </div>`).join('');

/* Page furniture, not library code: it sets root attributes the manifest
   already declares and remembers the choice. It runs before first paint, so
   there is no flash of the default theme. */
const pageScript = `
(function () {
  'use strict';
  var KEY = '${M.name}:gallery';
  var root = document.documentElement;
  var SWITCHES = ${JSON.stringify(switches.map(s => ({ attr: s.attr, key: s.key, values: s.values })))};

  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }

  /* With no stored choice, the mode follows whoever is hosting the page: an
     explicit data-theme on the root if a host stamps one, else the system. */
  function hostMode() {
    var t = root.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  var state = read();
  var chosen = {};
  for (var k in state) chosen[k] = true;
  var DEFAULTS = { theme: 'lichen', level: 'aa' };

  function apply() {
    SWITCHES.forEach(function (s) {
      /* Storage is outside our control, so only a listed value is used. */
      var stored = s.values.indexOf(state[s.key]) >= 0 ? state[s.key] : null;
      var v = stored || (s.key === 'mode' ? hostMode() : DEFAULTS[s.key] || s.values[0]);
      root.setAttribute(s.attr, v);
      var el = document.getElementById('g-sw-' + s.key);
      if (el) el.value = v;
    });
  }
  apply();

  if (!chosen.mode) {
    new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', apply);
  }

  document.addEventListener('DOMContentLoaded', function () {
    apply();
    SWITCHES.forEach(function (s) {
      var el = document.getElementById('g-sw-' + s.key);
      if (!el) return;
      el.addEventListener('change', function () {
        state[s.key] = el.value;
        save(state);
        apply();
      });
    });

    var ok = document.getElementById('g-toast-ok');
    var bad = document.getElementById('g-toast-bad');
    if (ok) ok.addEventListener('click', function () { ${M.name}.toast('Export queued', { tone: 'success' }); });
    if (bad) bad.addEventListener('click', function () {
      ${M.name}.toast('Export failed \\u2014 check the log', { tone: 'danger' });
    });

    var open = document.getElementById('g-dialog-open');
    if (open) open.addEventListener('click', function () {
      document.getElementById('g-dialog').showModal();
    });
  });
})();
`;

/* ---------- sections ---------- */

const sectionFor = d => {
  const c = M.components[d.name];
  const axes = c.axes ?? [];
  const covers = d.also.length
    ? `<p data-${P}-prose data-${P}-size="sm" data-${P}-emphasis="quiet">Also shows ${
        d.also.map(a => `<code>${esc(a)}</code>`).join(', ')}.</p>` : '';
  return `
      <section id="c-${d.name}" aria-labelledby="c-${d.name}-h" data-${P}-stack>
        <div data-${P}-row>
          <h3 id="c-${d.name}-h">${esc(words(d.name))}</h3>
${axes.map(a => `          <span data-${P}-tag data-${P}-size="sm" data-${P}-fill="soft">${esc(a)}</span>`).join('\n')}
${BUNDLE ? '' : `          <a href="../docs/${slug(d.name)}.html">Reference</a>`}
        </div>
${c._note ? `        <p data-${P}-prose data-${P}-size="sm" data-${P}-emphasis="quiet">${prose(c._note)}</p>` : ''}
        ${covers}
        <div data-${P}-card>
${/* Verbatim: re-indenting would rewrite the inside of every <pre>. */ d.html.trim()}
        </div>
      </section>`;
};

const body = `
<div data-${P}-shell>
  <a href="#main" data-${P}-skip-link>Skip to content</a>

  <header data-${P}-nav>
    <strong>${M.name}</strong>
    <span data-${P}-badge data-${P}-fill="soft">gallery</span>
    <span data-${P}-nav-spacer></span>
    <div data-${P}-row data-${P}-size="sm" role="group" aria-label="Page style">${switcher}
    </div>
  </header>

  <nav data-${P}-sidebar data-${P}-nav-tree aria-label="Components">
    <ul>
      <li><a href="#main" aria-current="page">All components</a></li>
${groups.map(g => `      <li>
        <details open>
          <summary>${esc(g)}</summary>
          <ul>
${demos.filter(d => d.group === g).map(d =>
  `            <li><a href="#c-${d.name}">${esc(words(d.name))}</a></li>`).join('\n')}
          </ul>
        </details>
      </li>`).join('\n')}
    </ul>
  </nav>

  <main id="main" data-${P}-main>
   <div data-${P}-stack data-${P}-size="lg">
    <h1>Every component</h1>
    <p data-${P}-prose>
      ${Object.keys(M.components).length} components, generated from the manifest,
      in whichever theme, mode and contrast level the switcher is set to.
      Every combination is contrast-checked; switch to <code>aaa</code> and watch
      the text hierarchy move from colour into weight.
    </p>
${groups.map(g => `
    <section data-${P}-stack data-${P}-size="lg" aria-labelledby="g-${slug(g.replace(/\s+/g, '-'))}">
      <h2 id="g-${slug(g.replace(/\s+/g, '-'))}">${esc(g)}</h2>
${demos.filter(d => d.group === g).map(sectionFor).join('\n')}
    </section>`).join('\n')}
   </div>
  </main>

  <nav data-${P}-toc aria-label="On this page">
    <ul>
${groups.map(g => `      <li><a href="#g-${slug(g.replace(/\s+/g, '-'))}">${esc(g)}</a></li>`).join('\n')}
    </ul>
  </nav>
</div>
`;

/* ---------- assets ---------- */

const cssFiles = ['src/css/01-contract.css', 'themes/granite.css', 'themes/lichen.css',
  ...readdirSync(join(ROOT, 'src/css')).filter(f => f.endsWith('.css') && f !== '01-contract.css')
    .sort().map(f => `src/css/${f}`),
  ...readdirSync(join(ROOT, 'src/css/docs')).filter(f => f.endsWith('.css')).sort().map(f => `src/css/docs/${f}`)];
const jsFiles = [
  ...readdirSync(join(ROOT, 'src/js')).filter(f => f.endsWith('.js')).sort().map(f => `src/js/${f}`),
  ...readdirSync(join(ROOT, 'src/js/docs')).filter(f => f.endsWith('.js')).sort().map(f => `src/js/docs/${f}`)];

const title = `${M.name} gallery`;

if (BUNDLE) {
  /* A host that wraps the fragment may bring an unlayered reset of its own,
     and unlayered rules beat every @layer the library declares. So the page
     re-asserts, unlayered, the four body properties the theme must own. */
  const hostShim = `
/* ---- bundle only: win back the body from a host's unlayered reset ---- */
html, body { background: var(--${P}-bg); }
body { margin: 0; color: var(--${P}-text); font-family: var(--${P}-font-sans);
       font-size: var(--${P}-text-5); line-height: var(--${P}-leading); }`;

  const css = cssFiles.map(f => `/* ${f} */\n` + readFileSync(join(ROOT, f), 'utf8')).join('\n');
  /* One <script> per file, as the linked page has: an exception in one
     script must not silently stop every script after it. */
  const js = jsFiles.map(f => `<script>/* ${f} */\n${readFileSync(join(ROOT, f), 'utf8')}</script>`).join('\n');
  mkdirSync(join(ROOT, 'dist'), { recursive: true });
  const out = `<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>
${css}
${hostShim}
</style>
<script>${pageScript}</script>
${body}
${js}
`;
  writeFileSync(join(ROOT, 'dist/gallery.html'), out);
  console.log(`dist/gallery.html: ${demos.length} demos, ${(out.length / 1024).toFixed(0)} KB, self-contained`);
} else {
  writeFileSync(join(ROOT, 'examples/gallery.html'), `<!doctype html>
<html lang="en" data-${P}-theme="lichen">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
${cssFiles.map(f => `  <link rel="stylesheet" href="../${f}">`).join('\n')}
  <script>${pageScript}</script>
</head>
<body>
${body}
${jsFiles.map(f => `<script src="../${f}"></script>`).join('\n')}
</body>
</html>
`);
  console.log(`examples/gallery.html: ${demos.length} demos in ${groups.length} groups, ` +
              `${switches.length} switches`);
}
