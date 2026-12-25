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
import { inputsOf } from './derive.mjs';

const { ROOT, M, P } = load();
const START = `<!-- ${M.name.toUpperCase()} START -->`;
const END = `<!-- ${M.name.toUpperCase()} END -->`;

const axisRow = ([name, a]) =>
  `| \`${a.attribute}\` | ${a.values.map(v => `\`${v}\``).join(' · ')} | \`${a.default}\` |`;

const componentRow = ([name, c]) => {
  const match = (c.match ?? []).map(m => `\`${m}\``).join(', ');
  const axes = (c.axes ?? []).length ? c.axes.join(', ') : '—';
  /* A rule with a `by` is the library's to keep, not the author's. */
  const musts = (c.a11y?.rules ?? [])
    .filter(r => !r.by && (r.severity ?? 'error') === 'error')
    .map(r => r.id);
  return `| **${name}** | ${match} | ${axes} | ${musts.join(', ') || '—'} |`;
};

const components = Object.entries(M.components).filter(([n]) => !n.startsWith('_'));

const body = `${START}
## ulex

This repository builds ${M.name}, an HTML and CSS UI library designed so you can
compose markup you have not seen an example of and be right, with a linter to
confirm it.

Build pages from the vocabulary below: semantic elements first, then the
\`data-${P}-*\` attributes listed here. The vocabulary is closed, so the linter
reports any \`data-${P}-*\` attribute it does not list; that is how it catches
a misspelling or a guess before it reaches a page. Classes from other libraries
have no effect here, for the same reason.

After writing markup, run \`node tools/lint.mjs <paths>\` and fix what it
reports. Its messages name the attribute, axis or component to use instead.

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

A page's main action is a plain \`<button>\`, and the ones beside it are
\`outline\`. Keep a tone for a button that means something, such as \`danger\`.

### State comes from the platform

Express state with the attributes and pseudo-classes the platform already has:

${M.state.allowed.map(s => `\`${s}\``).join(' · ')}

These are what assistive technology announces, so styling the same hook keeps
what a component looks like and what it announces in step. A state attribute of
the library's own, such as \`data-${P}-active\`, would show a state nobody hears,
and the linter reports one.

### No inline style

Appearance comes from axes and components, so it stays consistent and
contrast-checked. Use \`style\` only for a component's declared inputs —
per-element values that cannot be an axis:

${Object.entries(M.components).filter(([, c]) => c.inputs)
  .flatMap(([n, c]) => inputsOf(c).map(([i, { about }]) => `- **${n}** \`${i}\` — ${about}`)).join('\n')}

\`\`\`html
<span data-${P}-bar-segment data-${P}-tone="info" style="--ulex-bar-part: 148"></span>  <!-- an input: fine -->
<p style="color: red">…</p>                                                           <!-- lint error -->
\`\`\`

If a design needs something the axes and components cannot express, raise it as
a gap in the library; a patch in the markup would bypass the contrast checks
that every axis value has passed.

### Extending

When a page needs something the vocabulary does not have, declare it as an
extension component rather than writing page CSS. An extension is declared the
way ulex declares its own components, so the linter and this guide can read it:

\`\`\`json
// ulex.extend.json, beside or above the pages that use it
{
  "prefix": "app",
  "css": ["ext/app.css"],
  "components": {
    "lanes": { "match": ["[data-app-lanes]"], "axes": ["size"] }
  }
}
\`\`\`

\`\`\`css
/* ext/app.css */
@layer ulex.extensions {
  [data-app-lanes] { display: grid; gap: var(--ulex-space-4); color: var(--ulex-text); }
}
\`\`\`

The build holds extension CSS to four things, each for a reason:

- it sits in \`@layer ulex.extensions\`, so it layers predictably above the library
- every selector targets the extension's own \`data-<prefix>-*\` attributes, so it
  cannot restyle core components or bare elements
- every colour is a \`--ulex-*\` token, so every colour it uses has already passed
  the contrast checks
- it reads only core tokens, the axis properties, and its own \`--<prefix>-*\` inputs

Markup uses attributes rather than classes throughout — the linter reports a
class anywhere except \`language-*\` on \`<code>\` — and page \`<style>\` blocks
are reported too, since the build cannot check them. The extension's namespace
is closed in the same way as \`data-${P}-*\`.

### Components

Bare semantic markup is always valid: \`<button>\`, \`<table>\`, \`<dialog>\`,
\`<details>\` are styled with no attributes at all. Attributes only refine.

| component | matches | axes | must have |
|---|---|---|---|
${components.filter(([, c]) => !c.module).map(componentRow).join('\n')}

### Documentation module

For documentation pages only, and loaded separately — \`ulex-docs.css\` and
\`ulex-docs.js\` — so other pages carry none of it. It adds docs navigation,
admonitions and code blocks with copy, line numbers and syntax highlighting.

| component | matches | axes | must have |
|---|---|---|---|
${components.filter(([, c]) => c.module === 'docs').map(componentRow).join('\n')}

### Root attributes

${Object.entries(M.rootAttributes).filter(([k]) => !k.startsWith('_'))
  .map(([k, v]) => `- \`${k}\`: ${v.map(x => `\`${x}\``).join(' · ')}`).join('\n')}

Set these on \`<html>\`. \`lichen\` and \`granite\` are dark themes, and follow the
browser: a reader who prefers light gets \`chalk\`. \`data-${P}-mode\` overrides the
browser, which is what a page's own light/dark button sets. A region can carry
\`data-${P}-theme\` too, and is then exactly the theme named.

### Accessibility

Text contrast is AAA (7:1) in every theme, and the rest is held to
${M.conformance.standard} ${M.conformance.enforced}. In practice: give every toned element text or a label as well as its
colour, give icon-only controls an \`aria-label\` (a glyph is not a name), and
keep low contrast for disabled controls, which the standard exempts.

### Commands

\`\`\`bash
make check     # drift, contrast, lint, tests — run before pushing
make gen       # regenerate the axis matrix and this file from the manifest
make size      # built CSS, raw and gzipped
\`\`\`

### Where things live

- \`SPEC.md\` — the reasoning behind all of the above
- \`spec/vocabulary.json\` — the single source of truth. Change it before the
  CSS; \`make check\` fails while the two disagree
- \`src/css/\` — the token contract, the three themes and the components
- \`hc ls\` — the backlog, kept in the helical workspace rather than here

To add a component, declare it in the manifest and then write its CSS. The
drift check fails on either one alone, because a component the manifest does
not know is one the linter cannot check.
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
