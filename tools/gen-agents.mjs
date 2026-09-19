#!/usr/bin/env node
/**
 * Writes AGENTS.md from spec/vocabulary.json.
 *
 * Generated, never hand-written, and injected between markers so it can be
 * regenerated in place. A hand-maintained agent guide drifts from the CSS
 * within a month, and a drifted guide is worse than none: it teaches an agent
 * to write markup the linter then rejects.
 *
 * Because it comes from the manifest it is exhaustive by construction -- every
 * component, every axis, every legal value.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { load } from './vocabulary.mjs';

const { ROOT, M, P } = load();
const START = `<!-- ${M.name.toUpperCase()} START -->`;
const END = `<!-- ${M.name.toUpperCase()} END -->`;

const axisRow = ([name, a]) =>
  `| \`${a.attribute}\` | ${a.values.map(v => `\`${v}\``).join(' · ')} | \`${a.default}\` |`;

const componentRow = ([name, c]) => {
  const match = (c.match ?? []).map(m => `\`${m}\``).join(', ');
  const axes = (c.axes ?? []).length ? c.axes.join(', ') : '—';
  const musts = (c.a11y?.rules ?? [])
    .filter(r => (r.severity ?? 'error') === 'error')
    .map(r => r.id)
    .concat(c.a11y?.requiresAccessibleName ? ['accessible-name'] : []);
  return `| **${name}** | ${match} | ${axes} | ${musts.join(', ') || '—'} |`;
};

const components = Object.entries(M.components).filter(([n]) => !n.startsWith('_'));

const body = `${START}
## ulex

This repository builds **${M.name}**, an HTML + CSS UI library. Its whole point is
that you can compose markup you have never seen an example of and be right —
and that a linter proves it.

**The one rule:** any \`data-${P}-*\` attribute not listed below is an error.
Run \`node tools/lint.mjs <paths>\` and fix what it says. Do not invent
attributes, and do not reach for another library's class names.

### Axes

Each is a closed set. An axis means the same thing on every component that
supports it, so a value you have seen on one moves to another unchanged.
Defaults never need writing.

| attribute | values | default |
|---|---|---|
${Object.entries(M.axes).map(axisRow).join('\n')}

\`\`\`html
<button>Save</button>
<button data-${P}-tone="danger">Delete</button>
<button data-${P}-tone="danger" data-${P}-fill="outline" data-${P}-size="sm">Delete</button>
\`\`\`

### State is never invented

State comes from the platform. These are the only hooks:

${M.state.allowed.map(s => `\`${s}\``).join(' · ')}

There is no \`data-${P}-active\`, no \`data-${P}-open\`, no \`.is-selected\`.
The thing that makes it look selected must be the thing that announces it.

### No inline style

\`style\` is not part of the vocabulary. It may set only a component's declared
**inputs** — a per-element value that cannot be an axis — and nothing else:

${Object.entries(M.components).filter(([, c]) => c.inputs)
  .flatMap(([n, c]) => Object.entries(c.inputs).map(([i, what]) => `- **${n}** \`${i}\` — ${what}`)).join('\n')}

\`\`\`html
<span data-${P}-bar-segment data-${P}-tone="info" style="--ulex-bar-part: 148"></span>  <!-- an input: fine -->
<p style="color: red">…</p>                                                           <!-- lint error -->
\`\`\`

If a design needs something the axes and components cannot say, that is a gap
in the library to raise, not something to patch in the markup.

### Components

Bare semantic markup is always valid: \`<button>\`, \`<table>\`, \`<dialog>\`,
\`<details>\` are styled with no attributes at all. Attributes only refine.

| component | matches | axes | must have |
|---|---|---|---|
${components.map(componentRow).join('\n')}

### Root attributes

${Object.entries(M.rootAttributes).filter(([k]) => !k.startsWith('_'))
  .map(([k, v]) => `- \`${k}\`: ${v.map(x => `\`${x}\``).join(' · ')}`).join('\n')}

### Accessibility

WCAG ${M.conformance.standard} level **${M.conformance.enforced}** is an enforced build gate, not an
aspiration; an opt-in AAA profile exists. Colour is never the only channel, a
glyph is not an accessible name, and low contrast is legitimate only on
disabled controls.

### Commands

\`\`\`bash
make check     # drift, contrast at AA and AAA, lint, tests — run before pushing
make gen       # regenerate the axis matrix and this file from the manifest
make size      # built CSS, raw and gzipped
\`\`\`

### Where things live

- \`SPEC.md\` — the reasoning behind all of the above, and the open questions
- \`spec/vocabulary.json\` — the single source of truth; **edit this first**,
  then the CSS. \`make check\` fails if they disagree
- \`src/css/\` — components; \`themes/\` — token sets
- \`.helical/tasks/\` — the backlog, as markdown

Adding a component means adding it to the manifest **and** the CSS. The drift
check exists because either one alone is a bug.
${END}`;

const path = join(ROOT, 'AGENTS.md');
let out = body;
if (existsSync(path)) {
  const existing = readFileSync(path, 'utf8');
  if (existing.includes(START) && existing.includes(END)) {
    out = existing.replace(new RegExp(`${START}[\\s\\S]*${END}`), body);
  } else {
    out = `${existing.trimEnd()}\n\n${body}`;
  }
}
writeFileSync(path, out.endsWith('\n') ? out : out + '\n');
console.log(`AGENTS.md: ${components.length} components, ${Object.keys(M.axes).length} axes`);
