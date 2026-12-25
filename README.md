# ulex

A small, opinionated HTML and CSS UI library, built so that **an agent
can write correct markup it has never seen an example of**, and a linter can
prove it did. Text contrast is WCAG AAA in every theme, and everything else is
built to WCAG 2.2 AA or better.

![A record review page in lichen, on deep teal: a scanned title page beside a comparison table, verdict buttons and notes](.github/screenshots/lichen.png)

| granite | chalk |
|---|---|
| ![A results page in granite, near-black: figures, a warning and a table of records](.github/screenshots/granite.png) | ![The same results page in chalk, on warm off-white](.github/screenshots/chalk.png) |

> 0.1.0, an early release: names and tokens may still change before 1.0.

## Install

```bash
npm install @ulex/core
```

With a bundler:

```js
import '@ulex/core/ulex.css';
import '@ulex/core/ulex.js';        // tabs, tooltips, menus, toasts, dialogs
import '@ulex/core/ulex-docs.css';  // documentation pages only
import '@ulex/core/ulex-docs.js';
```

Without one, copy the files you need from `node_modules/@ulex/core/dist/` and
link them:

```html
<html lang="en" data-ulex-theme="granite">
<link rel="stylesheet" href="ulex.css">
<script src="ulex.js" defer></script>
```

Then write HTML, and check it with `npx @ulex/core lint <files>`.

## The idea

Most UI libraries give an agent several parallel ways to say the same thing —
variant attributes, utility classes, semantic elements — with no rule for
choosing between them. So agents guess, and markup that parses and renders can
still be wrong with nothing to report it.

ulex has one way to say each thing:

- **Semantic elements first.** `<button>`, `<table>`, `<dialog>`, `<details>`,
  `<progress>` are styled with no attributes at all.
- **A closed, prefixed vocabulary** of `data-ulex-*` attributes for everything
  an element cannot say. Any attribute not in the vocabulary is a lint error —
  possible only because the namespace is prefixed.
- **Axes that compose.** Six closed sets — `tone`, `emphasis`, `fill`, `size`,
  `shape`, `align` — each meaning the same thing on every component that takes
  it, so a value seen on one component moves to another unchanged.
- **State from the platform.** `disabled`, `[open]`, `aria-current`,
  `aria-expanded`, `aria-selected`. Never a `data-ulex-active`.
- **No inline style,** except the few per-element values a component declares
  as inputs (a bar segment's share, a placeholder's width).

```html
<button>Save</button>
<button data-ulex-tone="danger">Delete</button>
<button data-ulex-tone="danger" data-ulex-fill="outline" data-ulex-size="sm">Delete</button>
<td data-ulex-cell="numeric" data-ulex-emphasis="quiet">0</td>
```

## One source of truth

`spec/vocabulary.json` declares every component, axis, legal value, input and
accessibility rule. Everything else is generated from it or checked against
it:

| from the manifest | |
|---|---|
| `AGENTS.md` | the agent guide — every component, axis and value |
| `docs/` | a reference page per component, plus axes, rules and tokens |
| `examples/gallery.html` | every component, with a theme and mode switcher |
| `examples/matrix.html` | every legal axis combination, linted |
| `tools/rules.mjs` | every rule a component declares; the tests break each one to see it caught |
| `tools/check-manifest.mjs` | fails the build if the CSS and manifest disagree |

## Accessibility

Text contrast is 7:1 (AAA) in every theme, checked against every surface text
can sit on, and a browser test confirms the cascade actually delivers
the verified values. The linter checks the rest in the same pass: colour never
the only channel, accessible names, labels, live-region politeness chosen by
tone, current-page markers, references that point at something, decorative
placeholders hidden from assistive technology. [ACCESSIBILITY.md](ACCESSIBILITY.md)
says what has been tested, what has not, and how to report a barrier.

```
$ npx @ulex/core lint page.html
    16:5   error  unknown-attribute
         `data-ulex-varient` is not in the vocabulary. `variant` maps to `data-ulex-tone`.
    30:5   error  tone-second-channel [1.4.1]
         carries a tone but no text, aria-label or other non-colour channel.
    41:5   error  inline-style
         `style` sets `color`, which is not a component input. Use an axis or a component.
```

### Types and editor hints

These catch a wrong value as you type. They cannot tell an invented attribute,
or an axis on a component that does not take it, so keep running the linter.

- **VS Code, in HTML:** suggests attributes and their values. In
  `.vscode/settings.json`:
  ```json
  { "html.customData": ["./node_modules/@ulex/core/dist/ulex.html-data.json"] }
  ```
- **React:** put `/// <reference types="@ulex/core/react" />` in any `.d.ts` file
  the project includes.
- **Astro:** the same in `src/env.d.ts`, with `@ulex/core/astro`.
- **Scripts:** `ulex.toast()` and the rest are typed wherever
  `@ulex/core/ulex.js` is imported.

### Checking a live page

The command reads files, so it cannot see what React, Astro or a server template
finally produces. `ulex-check.js` runs the same rules over the page itself, in
tests or while developing. It adds one function, and pages for readers do not
need it:

```js
import '@ulex/core/ulex-check.js';

ulex.check();                      // the whole page
ulex.check(element);               // report on one part of it
ulex.check(document, { extensions: [extension] });  // the contents of ulex.extend.json
```

It returns a list, empty when nothing is wrong, of
`{ element, where, severity, rule, message, sc }`, where `where` is a selector
that finds the element. Three things show only in source, so the command is still
worth running on HTML you write by hand: tags left unfinished or closed with
`/>`, attributes set twice, and `<style>` blocks in `<head>`, where development
servers put every stylesheet.

## For agents

`skill/ulex/` is an agent skill, generated from the manifest like everything
else: the workflow, the vocabulary, a worked example per component, and the
linter as the check. Install it where agents look for skills:

```bash
npx @ulex/core skill install            # ~/.agents/skills (Codex, pi, …) and ~/.claude/skills
npx @ulex/core skill install --project  # ./.agents/skills and ./.claude/skills, committed with the repo
npx @ulex/core lint <files>             # the check the skill tells agents to run
```

It copies by default, so an installed skill does not shift when `node_modules`
does; `--link` symlinks instead.

## Extending

A page that needs something the vocabulary lacks declares it as an extension:
authored components in a `ulex.extend.json`, under a prefix of the project's
choosing, with CSS in the files it names. The linter treats that namespace as
closed, exactly like `data-ulex-*`, and `npx @ulex/core check-extensions` holds the extension's CSS
to its own layer, its own attributes and `--ulex-*` colour tokens — so an
extension leaves core components alone. Which of those colours it puts together
is its own to check.

Classes and page `<style>` blocks are lint errors; an extension is the way to
add styling. `skill/ulex/references/extending.md` shows a whole one.

## Themes

Two dark themes, and one light theme that both share:

- **lichen** — deep teal and cream, flat and thin-lined, monospaced metadata;
  the default
- **granite** — near-black greys with a pale indigo accent, soft shadows
- **chalk** — warm off-white with an indigo accent, soft shadows

Put `data-ulex-theme="lichen"` or `"granite"` on `<html>` and the page follows
the browser: a reader who prefers light gets chalk. `data-ulex-mode="light"` or
`"dark"` overrides the browser, which is what a page's own light/dark button
should set. For a page that is always light, name `chalk`. A region inside a
page can name a theme too, and gets exactly that one.

The Dark Reader extension paints a grey theme of its own while a page loads,
then removes it on finding the page already dark, which shows as a flash. If
your site has a dark theme, `<meta name="darkreader-lock">` early in `<head>`
turns Dark Reader off there.

A theme sets colour and character: corners, shadows, the metadata face, how
labels are cased. Text sizes and spacing are the same in all three, so changing
theme does not change the layout. Where one part of a page needs to be denser,
put `data-ulex-size="sm"` on that part. All three are in `ulex.css`; a theme is
a block of token values, and components read tokens and nothing else.

## Working on ulex

In a checkout of the repository:

```bash
make check     # drift, contrast, lint, tests — run before pushing
make serve     # examples and docs on http://localhost:4173
make gen       # regenerate everything derived from the manifest
make bundle    # dist/gallery.html — the gallery as one self-contained file
make size      # built CSS and JS, raw and gzipped
```

There are no dependencies, runtime or dev. The browser tests drive a Chrome
the machine already has, over the DevTools Protocol, and skip when there is
none.

## Scripts

Script is used only where the platform cannot express the behaviour: roving
tabindex for tabs, the three things 1.4.13 asks of a tooltip, menu keyboard
movement on top of the popover API, toast timing that pauses while it is being
read, and — for documentation pages — copy buttons, scroll-spy and syntax
highlighting. With no script, nothing is hidden behind a control that does not
work.

## Layout

```
spec/vocabulary.json       the single source of truth — edit this first
spec/demos.html            one example per component, for the gallery
src/css/                   tokens, themes, base, axes, layout and components
src/js/                    the scripts above
tools/                     linter, contrast checker, drift check, generators
test/                      linter, random-markup and browser tests
examples/                  gallery, matrix, and real pages built with ulex
docs/                      generated reference
SPEC.md                    design rationale
```
