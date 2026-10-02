# ulex

Start with `AGENTS.md`. It is generated from `spec/vocabulary.json` by
`make gen` and lists every component, axis and legal value; it is not repeated
here, because two copies of the same facts would drift apart.

Then, as needed:

- `SPEC.md` — why the library is shaped the way it is
- `hc ls` — the backlog, and decisions waiting on a human (helical workspace)
- `make check` — run before pushing; it needs to pass

The vocabulary is closed: the linter reports any `data-ulex-*` attribute the
manifest does not declare. So a new attribute starts in `spec/vocabulary.json`,
then the CSS, and `make check` fails while the two disagree.

Record decisions in the relevant helical task (`hc set <ID> --append`) rather than in SPEC.md,
which describes the design as it stands.
