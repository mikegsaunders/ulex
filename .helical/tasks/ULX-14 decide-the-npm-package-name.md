---
id: ULX-14
title: Decide the npm package name
status: done
horizon: future
flow: clear
labels:
  - infra
created: '2026-09-05'
updated: '2026-09-06'
outcome: The bare name, `ulex`. Mike's call. package.json already carries it; reserving it is a separate step and needs an npm login this machine does not have.
---

`ulex` is free on npm. Decide between the bare name and a scope, and reserve it before publishing anything.

Decided: the bare `ulex`, not a scope.

It matches the repository, the `data-ulex-*` prefix and the manifest's own
`name`, and the package is already shaped to publish — `exports` maps the two
stylesheets, the two themes, the script and the manifest, and `files` is
explicit. A scope was the safer option and was rejected as unnecessary: nothing
about this project needs an org namespace, and every import specifier would
have carried the cost forever.

**Not yet reserved.** `npm whoami` returns 401 on this machine, so the name is
decided but not held. That is one `npm login` and one `npm publish` away, and
the version is still `0.0.0`, which is the right thing to fix in the same pass:
reserving a name by publishing `0.0.0` publishes an empty `dist/`, since `make
css`/`make js` write it and it is gitignored. Whoever publishes first should run
`make size` and check `dist/` is populated.
