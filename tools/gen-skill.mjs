#!/usr/bin/env node
/**
 * Writes skill/ulex/: an agent skill for writing markup with ulex.
 *
 * AGENTS.md is for working on this repository. The skill is for using the
 * library in someone else's: it is what an agent loads when it is about to
 * write UI in a project that uses ulex. Like everything else here it is
 * generated -- from the manifest, the component demos and the examples'
 * extension -- so it cannot describe a vocabulary the linter no longer
 * accepts.
 *
 *   SKILL.md                    workflow, principles, axes, core components
 *   references/components.md    every core component, with a worked example
 *   references/docs-module.md   the documentation module
 *   references/extending.md     declaring an extension
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { load } from './vocabulary.mjs';
import { inputsOf } from './derive.mjs';

const { ROOT, M, P } = load();
const OUT = join(ROOT, 'skill', M.name);
mkdirSync(join(OUT, 'references'), { recursive: true });

const words = n => n.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
const anchor = n => words(n).replace(/\s+/g, '-');
const components = Object.entries(M.components).filter(([n]) => !n.startsWith('_'));
const core = components.filter(([, c]) => !c.module);
const docs = components.filter(([, c]) => c.module === 'docs');

/* The worked examples are the gallery's demos, so the skill shows exactly the
   markup that the gallery renders and the linter passes. */
const demoSrc = readFileSync(join(ROOT, 'spec/demos.html'), 'utf8');
const demos = new Map([...demoSrc.matchAll(
  /<template\s+data-demo="([^"]+)"[^>]*?(?:data-also="([^"]*)")?\s*>([\s\S]*?)<\/template>/g)]
  .map(([, name, , html]) => [name, html.replace(/^\n/, '').replace(/\s+$/, '')]));
/* Components that are the page itself have a prose demo in the gallery and a
   markup example here, written for the skill. */
for (const [, name, html] of demoSrc.matchAll(/<template\s+data-example="([^"]+)"\s*>([\s\S]*?)<\/template>/g)) {
  demos.set(name, html.replace(/^\n/, '').replace(/\s+$/, ''));
}
const dedent = s => {
  const lines = s.split('\n');
  const pad = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
  return lines.map(l => l.slice(pad)).join('\n');
};

const matchText = c => c.match.map(m => `\`${m}\``).join(', ');
const axesText = c => (c.axes ?? []).join(', ') || '—';
const requires = c => (c.a11y?.rules ?? []).filter(r => r.require && !r.by).map(r => r.require);

/* ---------- SKILL.md ---------- */

const axisRows = Object.entries(M.axes).map(([n, a]) =>
  `| ${n} | \`${a.attribute}\` | ${a.values.map(v => `\`${v}\``).join(' · ')} | \`${a.default}\` |`).join('\n');
const coreRows = core.map(([n, c]) =>
  `| [${words(n)}](references/components.md#${anchor(n)}) | ${matchText(c)} | ${axesText(c)} |`).join('\n');
const roots = Object.entries(M.rootAttributes).filter(([k]) => !k.startsWith('_'))
  .map(([k, v]) => `\`${k}\` (${v.map(x => `\`${x}\``).join(' · ')})`).join(', ');
const inputs = components.flatMap(([n, c]) => inputsOf(c)
  .map(([i, { about }]) => `- ${words(n)}: \`${i}\` — ${about}`)).join('\n');

writeFileSync(join(OUT, 'SKILL.md'), `---
name: ${M.name}
description: Write and edit HTML with the ${M.name} UI library — semantic elements refined by a closed set of data-${P}-* attributes, checked by a linter. Use this whenever you build or change UI markup in a project that uses ${M.name} (you will see data-${P}-* attributes, ${M.name}.css, or a ulex.extend.json), whether that is a page, form, table, dashboard, dialog, navigation or documentation page, and whenever the ulex linter reports errors — even if the request does not mention ${M.name} by name.
---

# ${M.name}

${M.name} is an HTML and CSS UI library built so that markup can be written
correctly without having seen an example of it, and checked by a linter. It
has one way to say each thing, which is what makes it predictable: a semantic
element, refined where needed by a small, closed vocabulary of attributes.

## How to work

1. **Start from semantic HTML.** \`<button>\`, \`<table>\`, \`<dialog>\`,
   \`<details>\`, \`<progress>\`, \`<meter>\`, \`<nav>\`, \`<kbd>\`, \`<pre>\` and form
   controls are styled with no attributes at all, and are usually most of a page.
2. **Refine with the vocabulary below** — axes to vary a component, component
   attributes where no element carries the meaning. Every attribute an agent
   may use is listed here or in the reference files.
3. **Lint, and fix what it reports.** Run \`npx @ulex/core lint <files>\` (in the
   ${M.name} repository itself, \`node tools/lint.mjs <files>\`). Its messages name
   the attribute, axis or component to use instead, so a fix is usually one
   edit. Repeat until it reports nothing. Where a framework or template writes
   the HTML, check the rendered page instead: load \`@ulex/core/ulex-check.js\`
   in a test or in development, and \`ulex.check()\` returns the same findings.

## The principles, and why they hold

- **Semantic elements first.** The element already tells assistive technology
  what something is, so styling it directly keeps the look and the meaning in
  step.
- **A closed vocabulary.** Every attribute is prefixed \`data-${P}-\`, so the
  linter can report one it does not know — a misspelling or a guess is caught
  rather than silently ignored.
- **Axes compose.** An axis means the same thing on every component that takes
  it, so a value seen on one component moves to another unchanged, and axes
  combine freely: tone, fill, size and shape together are always valid.
- **State comes from the platform** — ${M.state.allowed.map(s => `\`${s}\``).join(', ')}.
  These are what assistive technology announces, so styling the same hooks
  keeps what a component shows and what it announces in agreement.
- **Style only through the vocabulary.** Markup has no classes and pages have
  no \`<style>\` blocks, because the build could not check them for contrast or
  consistency. \`style\` is used only for a component's declared inputs (below).
  When a design needs something the vocabulary lacks, declare an extension —
  see [references/extending.md](references/extending.md).

## Axes

| axis | attribute | values | default |
|---|---|---|---|
${axisRows}

\`tone\` is what something means (danger, success); \`emphasis\` is how loudly it
says it. They combine: a quiet danger figure is both. Defaults never need
writing.

\`\`\`html
<button>Save</button>
<button data-${P}-tone="danger">Delete</button>
<button data-${P}-tone="danger" data-${P}-fill="outline" data-${P}-size="sm">Delete one</button>
<td data-${P}-cell="numeric" data-${P}-emphasis="quiet">0</td>
\`\`\`

A page's main action is a plain \`<button>\`, and the ones beside it are
\`outline\`. Keep a tone for a button that means something, such as \`danger\`.

## Core components

Each links to its entry in [references/components.md](references/components.md),
which has a worked example and the accessibility requirements the linter
checks.

| component | write it as | axes |
|---|---|---|
${coreRows}

**Inputs** — the only properties \`style\` may set, each on its own component:

${inputs}

## Accessibility the linter checks

The themes give text AAA contrast (7:1), and the linter holds markup to
${M.conformance.standard} ${M.conformance.enforced}. In practice:

- give a toned element text or a label as well as its colour
- give an icon-only control an \`aria-label\`, since a glyph is not a name
- label every form control, with \`<label for>\` or by wrapping it
- name every \`<nav>\` when a page has more than one, and mark the current item
  with \`aria-current="page"\`
- give a graphic such as a stacked bar \`role="img"\` and a name stating its values
- choose an alert's role by its tone: \`role="alert"\` for danger and warning,
  \`role="status"\` otherwise

## Setting up a page

Load \`${M.name}.css\` and, if the page uses tabs, tooltips, menus or toasts, \`${M.name}.js\`. Page-wide
choices go on \`<html>\`: ${roots}.

\`lichen\` and \`granite\` are dark themes that follow the browser: a reader who
prefers light gets \`chalk\`. \`data-${P}-mode\` overrides that, and is what a
page's own light/dark button sets. Name \`chalk\` for a page that is always light.
A region can name a theme too, and gets exactly that one.

The themes differ in colour and character and share one scale of text and
spacing, so a page needs no changes to move between them. When one part of a
page is too loose, such as a long table, put \`data-${P}-size="sm"\` on that
part; the rest needs no size at all.

For documentation pages there is an opt-in module with admonitions, code
blocks, a table of contents, a nav tree and a pager — see
[references/docs-module.md](references/docs-module.md).
`);

/* ---------- references/components.md ---------- */

const entry = ([n, c]) => {
  const reqs = requires(c);
  const example = demos.get(n);
  return `## ${words(n)}

${c._note ?? ''}

- **Write it as:** ${matchText(c)}
- **Axes:** ${axesText(c)}
${c.inputs ? `- **Inputs:** ${Object.keys(c.inputs).map(i => `\`${i}\``).join(', ')}\n` : ''}${reqs.length ? `- **The linter checks:** ${reqs.join('; ')}\n` : ''}
${example ? `\`\`\`html\n${dedent(example)}\n\`\`\`\n` : ''}`;
};
const referencePage = (title, intro, list) => `# ${title}

${intro}

${list.map(([n]) => `- [${words(n)}](#${anchor(n)})`).join('\n')}

${list.map(entry).join('\n')}`;

writeFileSync(join(OUT, 'references/components.md'), referencePage(
  `${M.name} core components`,
  `Every example is the markup the ${M.name} gallery renders and the linter passes.`,
  core));

writeFileSync(join(OUT, 'references/docs-module.md'), referencePage(
  `${M.name} documentation module`,
  `For documentation pages. Load \`${M.name}-docs.css\` and \`${M.name}-docs.js\` alongside the
core files; pages without documentation furniture carry none of it. Code
blocks name their language with \`class="language-…"\` on the \`<code>\` — the
HTML specification's convention, and the one class the linter accepts —
for highlighting of Python, JavaScript/TypeScript, HTML, CSS, JSON and shell.`,
  docs));

/* ---------- references/extending.md ---------- */

const ext = readFileSync(join(ROOT, 'examples/ulex.extend.json'), 'utf8');
const extCss = readFileSync(join(ROOT, 'examples/ext/examples.css'), 'utf8');
writeFileSync(join(OUT, 'references/extending.md'), `# Extending ${M.name}

Use an extension when a page needs something the vocabulary does not have — a
layout, a bespoke widget. It is declared the same way ${M.name} declares its own
components, so the linter checks it and other agents can read it.

## Declare it

Put a \`ulex.extend.json\` beside or above the pages that use it; the linter
finds the nearest one, the way most linters find their configuration.

- \`prefix\` — the extension's own namespace, so its attributes are
  \`data-<prefix>-*\`. The linter treats that namespace as closed, like
  \`data-${P}-*\`.
- \`css\` — the stylesheets that implement it.
- \`components\` — each with the attributes it matches, any core axes it takes,
  and any \`inputs\` (\`--<prefix>-*\` properties that \`style\` may set). An input
  is a description, or \`{ "type": "number", "about": "…" }\` to have its values
  checked: \`number\`, or \`length\` for a length or percentage. Neither may be
  negative.

## Write its CSS

The build (\`npx @ulex/core check-extensions\`, or \`make check\` in the ulex repository) holds extension
CSS to four things, each for a reason:

- everything sits in \`@layer ulex.extensions\`, so it layers predictably above
  the library
- every selector targets the extension's own \`data-<prefix>-*\` attributes, so
  it cannot restyle core components or bare elements
- every colour is a \`--${P}-*\` token, so every colour it uses has already passed
  the contrast checks — and a toned extension can read \`var(--_ink)\` to follow
  the \`tone\` axis
- it reads only core tokens, the axis properties and its own \`--<prefix>-*\`
  inputs

## A working example

\`\`\`json
${ext.trim()}
\`\`\`

\`\`\`css
${extCss.trim()}
\`\`\`
`);

console.log(`skill/${M.name}/: SKILL.md and 3 references, ${core.length} core and ${docs.length} docs components`);
