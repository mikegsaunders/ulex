#!/usr/bin/env node
/**
 * Writes examples/buttons.html: every legal combination of the button's axes,
 * derived from the manifest rather than listed by hand.
 *
 * This is the derivability claim made testable. If the matrix lints clean,
 * then every combination an agent could compose from the vocabulary is valid
 * -- including the ones nobody wrote an example for. Add a tone to the
 * manifest and the matrix grows to cover it automatically.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from './vocabulary.mjs';

const { ROOT, M, P } = load();
const button = M.components.button;
const axes = button.axes.map(name => ({
  name, attr: M.axes[name].attribute,
  values: button[name]?.values ?? M.axes[name].values,
}));

const combos = axes.reduce((acc, ax) =>
  acc.flatMap(row => ax.values.map(v => [...row, [ax.attr, v]])), [[]]);

const cell = (pairs) => {
  const map = Object.fromEntries(pairs);
  const shape = map[`data-${P}-shape`];
  const attrs = pairs.map(([a, v]) => `${a}="${v}"`).join(' ');
  /* A glyph is not an accessible name, so icon-only buttons carry one --
     the rule the linter enforces, honoured by the generator. */
  const label = shape === 'square'
    ? `aria-label="${map[`data-${P}-tone`]} ${map[`data-${P}-fill`]} ${map[`data-${P}-size`]}"`
    : '';
  const text = shape === 'square' ? '&#9679;'
    : `${map[`data-${P}-tone`]} ${map[`data-${P}-fill`]}`;
  return `      <button ${attrs} ${label}>${text}</button>`;
};

const groups = new Map();
for (const c of combos) {
  const key = `${Object.fromEntries(c)[`data-${P}-size`]} / ` +
              `${Object.fromEntries(c)[`data-${P}-shape`]}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(c);
}

const sections = [...groups].map(([key, rows]) => `
    <h2>size ${key.split(' / ')[0]}, shape ${key.split(' / ')[1]}</h2>
    <div class="row">
${rows.map(cell).join('\n')}
    </div>`).join('\n');

const html = `<!doctype html>
<html lang="en" data-${P}-theme="quiet">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ulex buttons</title>
  <link rel="stylesheet" href="../src/css/01-contract.css">
  <link rel="stylesheet" href="../themes/quiet.css">
  <link rel="stylesheet" href="../src/css/00-base.css">
  <link rel="stylesheet" href="../src/css/10-shell.css">
  <link rel="stylesheet" href="../src/css/20-button.css">
  <link rel="stylesheet" href="../src/css/30-field.css">
  <style>
    /* Page furniture only -- no component styling lives here. */
    .row { display: flex; flex-wrap: wrap; gap: .5rem; margin-block-end: 1.5rem; }
    h2 { font-size: .8125rem; text-transform: uppercase; letter-spacing: .08em;
         color: var(--${P}-text-dim); margin-block: 1.5rem .5rem; }
  </style>
</head>
<body>
<div data-${P}-shell>
  <a data-${P}-skip-link href="#main">Skip to content</a>
  <nav data-${P}-nav aria-label="Main">
    <strong>ulex</strong>
    <a href="./shell.html">Shell</a>
    <a href="./buttons.html" aria-current="page">Buttons</a>
  </nav>
  <main data-${P}-main id="main" tabindex="-1">
    <h1>Every button combination</h1>
    <p data-${P}-prose>
      ${combos.length} combinations, generated from the manifest:
      ${axes.map(a => `${a.values.length} ${a.name}`).join(' &times; ')}.
      This page is linted in CI, so the claim that any composition of the
      vocabulary is valid is checked rather than asserted.
    </p>
${sections}
  </main>
</div>
</body>
</html>
`;

const out = join(ROOT, 'examples/buttons.html');
writeFileSync(out, html);
console.log(`examples/buttons.html: ${combos.length} combinations ` +
            `(${axes.map(a => `${a.name} ${a.values.length}`).join(', ')})`);
