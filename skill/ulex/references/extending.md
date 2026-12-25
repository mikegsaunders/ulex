# Extending ulex

Use an extension when a page needs something the vocabulary does not have — a
layout, a bespoke widget. It is declared the same way ulex declares its own
components, so the linter checks it and other agents can read it.

## Declare it

Put a `ulex.extend.json` beside or above the pages that use it; the linter
finds the nearest one, the way most linters find their configuration.

- `prefix` — the extension's own namespace, so its attributes are
  `data-<prefix>-*`. The linter treats that namespace as closed, like
  `data-ulex-*`.
- `css` — the stylesheets that implement it.
- `components` — each with the attributes it matches, any core axes it takes,
  and any `inputs` (`--<prefix>-*` properties that `style` may set). An input
  is a description, or `{ "type": "number", "about": "…" }` to have its values
  checked: `number`, or `length` for a length or percentage. Neither may be
  negative.

## Write its CSS

The build (`npx @ulex/core check-extensions`, or `make check` in the ulex repository) holds extension
CSS to four things, each for a reason:

- everything sits in `@layer ulex.extensions`, so it layers predictably above
  the library
- every selector targets the extension's own `data-<prefix>-*` attributes, so
  it cannot restyle core components or bare elements
- every colour is a `--ulex-*` token, so every colour it uses has already passed
  the contrast checks — and a toned extension can read `var(--_ink)` to follow
  the `tone` axis
- it reads only core tokens, the axis properties and its own `--<prefix>-*`
  inputs

## A working example

```json
{
  "_comment": "The example pages' own layout, declared as an extension: the page furniture the core vocabulary deliberately does not have. It doubles as the reference for how a project extends ulex.",
  "prefix": "ex",
  "css": [
    "ext/examples.css"
  ],
  "components": {
    "cards": {
      "match": [
        "[data-ex-cards]"
      ],
      "_note": "A responsive grid of cards: as many columns as fit at 15rem each."
    },
    "lanes": {
      "match": [
        "[data-ex-lanes]"
      ],
      "_note": "The three-lane board layout, collapsing to one column on narrow screens."
    },
    "laneRows": {
      "match": [
        "[data-ex-lane-rows]"
      ],
      "_note": "A lane's list of tasks, scrolling within a fixed height."
    },
    "matrixCount": {
      "match": [
        "[data-ex-count]"
      ],
      "_note": "The combination count beside a matrix heading. Plain text rather than a badge, because the matrix must not dress itself in the components it tests."
    },
    "matrixAxes": {
      "match": [
        "[data-ex-axes]"
      ],
      "_note": "The axis product under a matrix heading, as a small caption."
    },
    "split": {
      "match": [
        "[data-ex-split]"
      ],
      "_note": "A scan beside the fields that describe it; one column below the shell's breakpoint."
    },
    "splitMedia": {
      "match": [
        "[data-ex-split-media]"
      ],
      "_note": "The scan's column, sticky under the nav by --ulex-nav-h."
    }
  }
}
```

```css
/* The example pages' extension -- see ../ulex.extend.json.
 *
 * Everything here is page layout the core vocabulary deliberately lacks. It is
 * held to the extension rules by tools/check-extensions.mjs: it lives in the
 * extensions layer, selects only data-ex-* attributes, and takes every colour
 * from a --ulex-* token. */

@layer ulex.extensions {

  [data-ex-cards] {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
    gap: var(--ulex-space-3);
  }

  [data-ex-lanes] {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--ulex-space-4);
    align-items: start;
  }
  @media (max-width: 60rem) {
    [data-ex-lanes] { grid-template-columns: 1fr; }
  }
  [data-ex-lane-rows] { max-block-size: 26rem; overflow-y: auto; }

  [data-ex-count] {
    font-family: var(--ulex-font-meta);
    font-weight: var(--ulex-weight-normal);
    color: var(--ulex-text-subtle);
  }
  [data-ex-axes] {
    margin-block: 0 var(--ulex-space-3);
    font-size: var(--ulex-text-8);
    letter-spacing: var(--ulex-label-tracking);
    text-transform: var(--ulex-label-case);
    color: var(--ulex-text-subtle);
  }

  /* The scan beside the fields, held under the shell's nav by its published
     height, and stacked below the shell's breakpoint, where the nav stops
     being sticky. */
  [data-ex-split] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    gap: var(--ulex-space-6);
    align-items: start;
  }
  @media (min-width: 48rem) {
    [data-ex-split-media] {
      position: sticky;
      inset-block-start: calc(var(--ulex-nav-h) + var(--ulex-space-3));
    }
  }
  @media (max-width: 47.999rem) {
    [data-ex-split] { grid-template-columns: minmax(0, 1fr); }
  }
  [data-ex-split-media] img {
    display: block;
    inline-size: 100%;
    max-block-size: calc(90dvh - var(--ulex-nav-h));
    object-fit: contain;
    border: 1px solid var(--ulex-edge-subtle);
  }
}
```
