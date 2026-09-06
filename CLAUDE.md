# ulex

Start with **`AGENTS.md`** — it is generated from `spec/vocabulary.json` by
`make gen` and lists every component, axis and legal value. It is not
duplicated here, because two copies of the same facts is exactly the drift
this project is built to prevent.

Then, as needed:

- `SPEC.md` — why the library is shaped the way it is, and the open questions
- `.helical/tasks/` — the backlog and the decisions still waiting on a human
- `make check` — run this before pushing; it must be green

One rule above all others: **any `data-ulex-*` attribute the manifest does not
declare is an error.** Add to `spec/vocabulary.json` first, then the CSS —
`make check` fails if they disagree.
