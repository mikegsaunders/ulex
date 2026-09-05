---
id: ULX-7
title: Run make check in CI
status: todo
horizon: next
flow: clear
priority: high
labels:
  - infra
created: '2026-09-05'
updated: '2026-09-05'
---

Everything the project claims is already checked by `make check` — manifest and CSS agreement, contrast at AA and AAA, both example pages linted, the tests — but nothing runs it on push.

A GitHub Actions workflow on Node with no other dependencies is enough.
