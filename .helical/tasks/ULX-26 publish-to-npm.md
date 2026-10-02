---
id: ULX-26
title: Publish to npm
status: todo
horizon: now
flow: clear
labels:
  - infra
created: '2026-10-02'
updated: '2026-10-02'
---

ULX-14 chose the bare name `ulex`. On 2026-10-02 it was still free on the
registry and Mike logged in to npm on this machine as `mikegsaunders`.

Made ready the same day:

- `files` names the six built dist files and `skill/ulex` only. It had been
  shipping the 175 kB bundled gallery, the `.gz` size reports and the skill
  evaluation workspace: 90 files and 214 kB, now 60 and 110 kB.
- `prepack` runs `make css js`, because `dist/` is git-ignored and a publish
  must never ship a stale or missing build.
- A `LICENSE` file, since package.json said MIT and there was none.
- Checked by packing, installing the tarball into an empty project and
  running `npx ulex lint` there.

Left to decide: the first version (0.1.0, as a usable pre-release, rather
than a 0.0.x placeholder), then `npm publish` after `make check`. A published
version can only be unpublished within 72 hours, so the first one should be
one Mike is content to leave up.
