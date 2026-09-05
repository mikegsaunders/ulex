#!/usr/bin/env node
/**
 * Writes examples/matrix.html: every legal combination of every axis, for
 * every component that declares an example template -- derived from the
 * manifest rather than listed by hand.
 *
 * This is the derivability claim made testable. If the matrix lints clean,
 * every composition an agent could build from the vocabulary is valid,
 * including the ones nobody wrote an example for. Add a tone, or an axis to a
 * component, and the matrix grows to cover it.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from './vocabulary.mjs';

const { ROOT, M, P } = load();

const named = Object.entries(M.components).filter(([, c]) => c.example);

const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function render(name, comp) {
  const axes = comp.axes.map(a => ({
    name: a, attr: M.axes[a].attribute,
    values: comp[a]?.values ?? M.axes[a].values,
  }));
  const combos = axes.reduce((acc, ax) =>
    acc.flatMap(row => ax.values.map(v => [...row, [ax.attr, v]])), [[]]);

  /* The manifest pairs tone with a live-region role; the generator honours it
     rather than reinventing it, so the matrix is correct by the same rule the
     linter checks. */
  const roleRule = (comp.a11y?.rules ?? []).find(r => r.id === 'live-role-by-tone');

  const cells = combos.map(pairs => {
    const map = Object.fromEntries(pairs);
    const tone = map[`data-${P}-tone`] ?? M.axes.tone.default;
    const fill = map[`data-${P}-fill`] ?? M.axes.fill.default;
    const shape = map[`data-${P}-shape`];

    const size = map[`data-${P}-size`] ?? M.axes.size.default;
    const fill_ = (t) => t.replace(/%tone%/g, tone).replace(/%fill%/g, fill)
                          .replace(/%size%/g, size);

    const attrs = [
      comp.example.attribute,
      ...pairs.map(([a, v]) => `${a}="${v}"`),
      ...Object.entries(comp.example.attrs ?? {}).map(([a, v]) => `${a}="${fill_(v)}"`),
      roleRule?.map?.[tone] ? `role="${roleRule.map[tone]}"` : '',
    ].filter(Boolean);

    /* Components with required slots supply their own inner structure; the
       rest get a text label. Either way the generator honours the same rules
       the linter checks, so the matrix cannot be conformant-by-accident. */
    if (comp.example.html) {
      return `      <${comp.example.tag} ${attrs.join(' ')}>` +
             `${fill_(comp.example.html)}</${comp.example.tag}>`;
    }

    /* A glyph is not an accessible name, so icon-only shapes carry one. */
    const text = fill_(comp.example.text);
    if (shape === 'square') attrs.push(`aria-label="${esc(text)}"`);
    const body = shape === 'square' ? '&#9679;' : esc(text);

    return `      <${comp.example.tag} ${attrs.join(' ')}>${body}</${comp.example.tag}>`;
  });

  const perRow = comp.axes.includes('size') ? combos.length / 9 : combos.length;
  const chunks = [];
  for (let i = 0; i < cells.length; i += Math.ceil(perRow)) {
    chunks.push(cells.slice(i, i + Math.ceil(perRow)));
  }

  return { name, count: combos.length, axes,
    html: `
    <h2 id="${name}">${name} <span class="count">${combos.length}</span></h2>
    <p class="axes">${axes.map(a => `${a.name} ${a.values.length}`).join(' &times; ')}</p>
${chunks.map(c => `    <div class="row">\n${c.join('\n')}\n    </div>`).join('\n')}` };
}

const rendered = named.map(([n, c]) => render(n, c));
const total = rendered.reduce((s, r) => s + r.count, 0);

const html = `<!doctype html>
<html lang="en" data-${P}-theme="quiet">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ulex axis matrix</title>
  <link rel="stylesheet" href="../src/css/01-contract.css">
  <link rel="stylesheet" href="../themes/quiet.css">
  <link rel="stylesheet" href="../src/css/00-base.css">
  <link rel="stylesheet" href="../src/css/02-axes.css">
  <link rel="stylesheet" href="../src/css/03-layout.css">
  <link rel="stylesheet" href="../src/css/15-card.css">
  <link rel="stylesheet" href="../src/css/10-shell.css">
  <link rel="stylesheet" href="../src/css/20-button.css">
  <link rel="stylesheet" href="../src/css/30-field.css">
  <link rel="stylesheet" href="../src/css/40-alert.css">
  <link rel="stylesheet" href="../src/css/50-badge.css">
  <link rel="stylesheet" href="../src/css/60-tag.css">
  <link rel="stylesheet" href="../src/css/70-table.css">
  <link rel="stylesheet" href="../src/css/80-bar.css">
  <link rel="stylesheet" href="../src/css/90-stat.css">
  <style>
    /* Page furniture only -- no component styling lives here. */
    .row  { display: flex; flex-wrap: wrap; gap: .375rem; margin-block-end: .375rem;
            align-items: center; }
    /* Page furniture is plain markup: the page must not dress itself in the
       components it exists to test, or the counts stop being trustworthy. */
    .count { font-family: var(--${P}-font-meta); font-weight: 400;
             color: var(--${P}-text-subtle); }
    .axes { color: var(--${P}-text-subtle); font-size: .6875rem;
            text-transform: uppercase; letter-spacing: .08em; margin-block: 0 .75rem; }
    h2    { margin-block-start: 2rem; }
  </style>
</head>
<body>
<div data-${P}-shell>
  <a data-${P}-skip-link href="#main">Skip to content</a>
  <nav data-${P}-nav aria-label="Main">
    <strong>ulex</strong>
    <a href="./shell.html">Shell</a>
    <a href="./matrix.html" aria-current="page">Matrix</a>
  </nav>
  <main data-${P}-main id="main" tabindex="-1">
    <h1>Every axis combination</h1>
    <p data-${P}-prose>
      ${total} combinations across ${rendered.length} components, generated from
      the manifest. This page is linted in CI, so the claim that any composition
      of the vocabulary is valid is checked rather than asserted.
    </p>
${rendered.map(r => r.html).join('\n')}
  </main>
</div>
</body>
</html>
`;

writeFileSync(join(ROOT, 'examples/matrix.html'), html);
console.log(`examples/matrix.html: ${total} combinations — ` +
  rendered.map(r => `${r.name} ${r.count}`).join(', '));
