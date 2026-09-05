# ulex

Latin for gorse — *whin*, in Scotland. Everywhere, beautiful, spiky, flammable.

A lightweight, opinionated HTML + CSS UI component library with two themes,
designed so that **an agent can write correct markup without having seen an
example**, and a linter can prove it did.

> Pre-alpha. This repository currently contains the specification, the
> vocabulary manifest, the theme token sets, and the contrast checker.
> No components yet.

## Why

Oat is close to what I want — semantic, tiny, no dependencies — but agents
guess at it, because it mixes three parallel mechanisms (`data-variant`, bare
classes, semantic elements) with no derivable rule for choosing between them.
`<button data-variant="success">` parses, validates, renders as a primary
button and reports nothing.

The fix is a **closed, orthogonal, prefixed vocabulary** plus a linter that
treats any unrecognised `data-ux-*` attribute as an error.

```html
<button>Save</button>
<button data-ux-tone="danger">Delete</button>
<button data-ux-tone="danger" data-ux-fill="outline" data-ux-size="sm">Delete</button>
```

Five axes — `tone`, `fill`, `size`, `shape`, `align` — each a closed enum,
meaning the same thing on every component that supports it. State is never
invented: `disabled`, `aria-current`, `aria-expanded`, `[open]`.

## Accessibility

**WCAG 2.2 AA is an enforced floor**, checked in CI, not an aspiration. An
opt-in AAA profile is available where AAA is actually achievable.

Both source palettes fail AA today, in the same two places:

| | Token | Ratio | Needs |
|---|---|---|---|
| helical | `--line` on `--bg` | 1.17:1 | 3:1 (1.4.11) |
| oat light | `--border` on `#fff` | 1.42:1 | 3:1 (1.4.11) |
| helical | `--text-faint` on `--surface` | 3.97:1 | 4.5:1 (1.4.3) |
| oat light | `--faint-foreground` on `#fff` | 2.33:1 | 4.5:1 (1.4.3) |

Both causes are structural rather than cosmetic: a single border token doing
two jobs with different contrast duties, and a "faint" text token used for live
content it is not contrast-legal for. See [SPEC.md §5](SPEC.md#5-token-contract).

```
$ node tools/contrast.mjs --level=aa
OK  108/108 pairs pass at level AA

$ node tools/contrast.mjs --level=aaa
OK  108/108 pairs pass at level AAA
```

## Layout

```
SPEC.md                  the specification
spec/vocabulary.json     single source of truth — CSS, docs, lint rules and
                         AGENTS.md are all generated from this
themes/plain.css         shadcn / oat lineage, light + dark
themes/quiet.css         zed / delta / helical lineage, dark
tools/contrast.mjs       token contrast checker (no dependencies)
```

## Acceptance tests

Not a component gallery. Two real rebuilds: paratext's review UI (whose ~60
lines of workaround CSS are the actual test) and helical's board.

## Name

**ulex**, prefix `ux`. See [SPEC.md §11](SPEC.md#11-name).
