#!/usr/bin/env node
/**
 * Writes docs/ from spec/vocabulary.json.
 *
 * AGENTS.md was generated from the manifest; the human-facing pages were not,
 * and hand-written component pages are exactly where drift starts. A page that
 * says a component takes an axis it lost last month is worse than no page: it
 * is confidently wrong, and the reader has no way to tell.
 *
 * Everything here — the component list, each component's axes and legal
 * values, the accessibility rules, the token contract — comes from the
 * manifest. Prose that cannot be derived lives in the manifest's `_note`
 * fields, beside the thing it describes, so there is still only one file to
 * edit.
 *
 * The pages are ulex markup, so they lint like any other page and `make check`
 * proves the documentation is conformant to the library it documents.
 */
import { writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { load } from './vocabulary.mjs';
import { inputsOf } from './derive.mjs';

const { ROOT, M, P } = load();
const OUT = join(ROOT, 'docs');

const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* A manifest note as prose: `code` and -- are how its plain text spells them. */
const prose = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/ -- /g, ' &mdash; ');
const slug = n => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

const components = Object.entries(M.components).filter(([n]) => !n.startsWith('_'));
const axes = Object.entries(M.axes);

/* Every stylesheet, in the order the Makefile concatenates them. A docs page
   that loaded a subset would document a library the reader cannot reproduce. */
const sheets = [
  ...readdirSync(join(ROOT, 'src/css')).filter(f => f.endsWith('.css')).sort(),
  ...readdirSync(join(ROOT, 'src/css/docs')).filter(f => f.endsWith('.css')).sort().map(f => `docs/${f}`),
];

const page = (title, nav, body) => `<!doctype html>
<html lang="en" data-${P}-theme="lichen">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)} — ${M.name}</title>
  <link rel="stylesheet" href="../src/css/01-contract.css">
${sheets.filter(f => f !== '01-contract.css')
        .map(f => `  <link rel="stylesheet" href="../src/css/${f}">`).join('\n')}
</head>
<body>
<div data-${P}-shell>
  <a href="#main" data-${P}-skip-link>Skip to content</a>
  <header data-${P}-nav>
    <strong>${M.name}</strong>
    <span data-${P}-badge data-${P}-fill="soft">v${M.version}</span>
  </header>
  <nav data-${P}-sidebar aria-label="Documentation">
    ${nav}
  </nav>
  <main id="main" data-${P}-main>
${body}
  </main>
</div>
</body>
</html>
`;

const navFor = current => {
  const link = (href, label, id) =>
    `<a href="${href}"${id === current ? ` aria-current="page"` : ''}>${esc(label)}</a>`;
  return [
    link('./index.html', 'Overview', 'index'),
    link('./axes.html', 'Axes', 'axes'),
    link('./accessibility.html', 'Accessibility', 'a11y'),
    link('./tokens.html', 'Tokens', 'tokens'),
    ...components.map(([n]) => link(`./${slug(n)}.html`, n, n)),
  ].join('\n    ');
};

/* ---------- overview ---------- */

const overviewRows = components.map(([n, c]) => `
        <tr>
          <th scope="row"><a href="./${slug(n)}.html">${esc(n)}</a></th>
          <td><code>${(c.match ?? []).map(esc).join('</code>, <code>')}</code></td>
          ${(c.axes ?? []).length
            ? `<td>${c.axes.map(a => `<span data-${P}-tag data-${P}-size="sm" data-${P}-fill="soft">${a}</span>`).join(' ')}</td>`
            : `<td data-${P}-cell="meta">&mdash;</td>`}
          <td data-${P}-cell="numeric"${(c.a11y?.rules ?? []).length ? '' : ` data-${P}-emphasis="quiet"`}>${
            (c.a11y?.rules ?? []).length || '&mdash;'}</td>
        </tr>`).join('');

writeFileSync(join(OUT, 'index.html'), page('Overview', navFor('index'), `
    <h1>${M.name}</h1>
    <p data-${P}-prose>${esc(M.description ?? '')}</p>

    <p data-${P}-prose>
      Every page in this directory is generated from
      <code>spec/vocabulary.json</code> by <code>tools/gen-docs.mjs</code>.
      Nothing here is hand-written, so nothing here can disagree with the CSS,
      the linter or the agent guide. Edit the manifest, run <code>make gen</code>.
    </p>

    <div data-${P}-row>
      <div data-${P}-stat>
        <b data-${P}-stat-value>${components.length}</b><span data-${P}-stat-label>Components</span></div>
      <div data-${P}-stat>
        <b data-${P}-stat-value>${axes.length}</b><span data-${P}-stat-label>Axes</span></div>
      <div data-${P}-stat>
        <b data-${P}-stat-value>${components.reduce((n, [, c]) => n + (c.a11y?.rules ?? []).length, 0)}</b>
        <span data-${P}-stat-label>Enforced rules</span></div>
    </div>

    <h2>Components</h2>
    <table data-${P}-size="sm">
      <caption>Every component, what it matches, and the axes it supports</caption>
      <thead>
        <tr>
          <th scope="col">Component</th>
          <th scope="col">Matches</th>
          <th scope="col">Axes</th>
          <th scope="col" data-${P}-cell="numeric">Rules</th>
        </tr>
      </thead>
      <tbody>${overviewRows}
      </tbody>
    </table>
`));

/* ---------- axes ---------- */

writeFileSync(join(OUT, 'axes.html'), page('Axes', navFor('axes'), `
    <h1>Axes</h1>
    <p data-${P}-prose>
      ${axes.length} orthogonal axes. Each is a closed set, and an axis means
      the same thing on every component that supports it &mdash; so a value you
      have seen on one moves to another unchanged. That is the property the
      grammar exists to have.
    </p>
${axes.map(([name, a]) => `
    <h2 id="${name}">${name}</h2>
    ${a._note ? `<p data-${P}-prose>${prose(a._note)}</p>` : ''}
    <table data-${P}-size="sm">
      <caption><code>${a.attribute}</code> &mdash; default <code>${a.default}</code></caption>
      <thead><tr><th scope="col">Value</th><th scope="col">Supported on</th></tr></thead>
      <tbody>
${a.values.map(v => `        <tr>
          <th scope="row"><code>${esc(v)}</code></th>
          ${(() => {
            const on = components.filter(([, c]) => (c.axes ?? []).includes(name))
                                 .map(([n]) => `<a href="./${slug(n)}.html">${esc(n)}</a>`);
            return on.length ? `<td>${on.join(', ')}</td>`
                             : `<td data-${P}-cell="meta">nothing yet</td>`;
          })()}
        </tr>`).join('\n')}
      </tbody>
    </table>`).join('')}
`));

/* ---------- accessibility ---------- */

const checkedBy = r => ({ browser: 'browser tests', contrast: 'contrast check' })[r.by] ?? 'linter';
const allRules = components.flatMap(([n, c]) =>
  (c.a11y?.rules ?? []).map(r => ({ component: n, ...r })));
const bySc = {};
for (const r of allRules) (bySc[r.sc ?? 'no SC'] ??= []).push(r);

writeFileSync(join(OUT, 'accessibility.html'), page('Accessibility', navFor('a11y'), `
    <h1>Accessibility</h1>
    <p data-${P}-prose>
      Text contrast is AAA (7:1) in every theme, and the rest is held to
      WCAG 2.2 AA. Every rule below is checked, and <code>make check</code> fails on any of them. The linter
      checks your markup; the browser tests and
      <code>tools/contrast.mjs</code> check what ${M.name} does for you.
      ${allRules.length} rules across ${components.length} components,
      grouped by the success criterion they serve.
    </p>
${Object.entries(bySc).sort().map(([sc, rules]) => `
    <h2>${esc(sc)}</h2>
    <table data-${P}-size="sm">
      <caption>${rules.length} rule${rules.length === 1 ? '' : 's'}</caption>
      <thead><tr>
        <th scope="col">Component</th><th scope="col">Rule</th>
        <th scope="col">Requires</th><th scope="col">Checked by</th>
        <th scope="col">Severity</th>
      </tr></thead>
      <tbody>
${rules.map(r => `        <tr>
          <th scope="row"><a href="./${slug(r.component)}.html">${esc(r.component)}</a></th>
          <td><code>${esc(r.id)}</code></td>
          <td>${esc(r.require ?? (r.map ? 'the tone chooses the live-region role' : '—'))}</td>
          <td>${checkedBy(r)}</td>
          <td><span data-${P}-badge data-${P}-fill="soft" data-${P}-tone="${
            (r.severity ?? 'error') === 'error' ? 'danger' : 'warning'}">${
            esc(r.severity ?? 'error')}</span></td>
        </tr>`).join('\n')}
      </tbody>
    </table>`).join('')}
`));

/* ---------- tokens ---------- */

const tokenGroups = Object.entries(M.tokens ?? {}).filter(([k]) => !k.startsWith('_'));

writeFileSync(join(OUT, 'tokens.html'), page('Tokens', navFor('tokens'), `
    <h1>Tokens</h1>
    <p data-${P}-prose>
      The contract between the library and a theme. A theme supplies these; the
      components read them and nothing else, which is why a new theme is a block
      of values rather than a fork of the CSS.
    </p>
${tokenGroups.map(([group, entries]) => `
    <h2 id="${esc(group)}">${esc(group)}</h2>
    <table data-${P}-size="sm">
      <caption>${Array.isArray(entries) ? entries.length : Object.keys(entries).length} tokens</caption>
      <thead><tr><th scope="col">Token</th><th scope="col">Contract</th></tr></thead>
      <tbody>
${(Array.isArray(entries)
    ? entries.map(t => [t, ''])
    : Object.entries(entries)).filter(([k]) => !String(k).startsWith('_'))
  .map(([t, note]) => `        <tr>
          <th scope="row"><code>${esc(t)}</code></th>
          ${note ? `<td>${esc(typeof note === 'string' ? note : JSON.stringify(note))}</td>`
                 : `<td data-${P}-cell="meta">&mdash;</td>`}
        </tr>`).join('\n')}
      </tbody>
    </table>`).join('')}
`));

/* ---------- one page per component ---------- */

for (const [name, c] of components) {
  const rules = c.a11y?.rules ?? [];
  writeFileSync(join(OUT, `${slug(name)}.html`), page(name, navFor(name), `
    <h1>${esc(name)}</h1>
    ${c._note ? `<p data-${P}-prose>${prose(c._note)}</p>` : ''}

    <h2>Matches</h2>
    <p data-${P}-prose>
      ${(c.match ?? []).map(m => `<code>${esc(m)}</code>`).join(', ')}
      ${c.optIn ? `<span data-${P}-badge data-${P}-fill="soft" data-${P}-tone="info">opt-in</span>` : ''}
    </p>

    <h2>Axes</h2>
    ${(c.axes ?? []).length ? `
    <table data-${P}-size="sm">
      <caption>Axes this component reads, and their legal values</caption>
      <thead><tr>
        <th scope="col">Axis</th><th scope="col">Attribute</th>
        <th scope="col">Values</th><th scope="col">Default</th>
      </tr></thead>
      <tbody>
${c.axes.map(a => `        <tr>
          <th scope="row"><a href="./axes.html#${a}">${esc(a)}</a></th>
          <td><code>${esc(M.axes[a].attribute)}</code></td>
          <td>${M.axes[a].values.map(v => `<code>${esc(v)}</code>`).join(' · ')}</td>
          <td><code>${esc(M.axes[a].default)}</code></td>
        </tr>`).join('\n')}
      </tbody>
    </table>` : `<p data-${P}-prose data-${P}-emphasis="quiet">This component reads no axes.</p>`}

    ${c.inputs ? `
    <h2>Inputs</h2>
    <p data-${P}-prose>The only properties <code>style</code> may set on this component.</p>
    <table data-${P}-size="sm">
      <caption>Per-element values this component reads</caption>
      <thead><tr><th scope="col">Property</th><th scope="col">What it is</th></tr></thead>
      <tbody>
${inputsOf(c).map(([i, { about }]) => `        <tr><th scope="row"><code>${esc(i)}</code></th><td>${esc(about)}</td></tr>`).join('\n')}
      </tbody>
    </table>` : ''}

    ${(c.slots ?? []).length ? `
    <h2>Slots</h2>
    <div data-${P}-row>
      ${c.slots.map(s => `<code data-${P}-tag data-${P}-fill="soft" data-${P}-size="sm">${esc(s)}</code>`).join('\n      ')}
    </div>` : ''}

    <h2>Accessibility</h2>
    ${rules.length ? `
    <table data-${P}-size="sm">
      <caption>Rules this component is held to</caption>
      <thead><tr>
        <th scope="col">Rule</th><th scope="col">Requires</th><th scope="col">Checked by</th>
        <th scope="col">SC</th><th scope="col">Severity</th>
      </tr></thead>
      <tbody>
${rules.map(r => `        <tr>
          <th scope="row"><code>${esc(r.id)}</code></th>
          <td>${esc(r.require ?? (r.map ? 'the tone chooses the live-region role' : '—'))}</td>
          <td>${checkedBy(r)}</td>
          ${r.sc ? `<td>${esc(r.sc)}</td>` : `<td data-${P}-cell="meta">&mdash;</td>`}
          <td><span data-${P}-badge data-${P}-fill="soft" data-${P}-tone="${
            (r.severity ?? 'error') === 'error' ? 'danger' : 'warning'}">${
            esc(r.severity ?? 'error')}</span></td>
        </tr>`).join('\n')}
      </tbody>
    </table>` : `<p data-${P}-prose data-${P}-emphasis="quiet">No rules beyond the ones every component carries.</p>`}
`));
}

/* A page for a component that no longer exists would document it anyway, so
   anything this run did not write is removed. */
const expected = new Set(['index.html', 'axes.html', 'accessibility.html', 'tokens.html',
  ...components.map(([n]) => `${slug(n)}.html`)]);
for (const f of readdirSync(OUT).filter(f => f.endsWith('.html') && !expected.has(f))) {
  rmSync(join(OUT, f));
}
console.log(`docs/: ${expected.size} pages from the manifest`);
