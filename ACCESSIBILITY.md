# Accessibility

ulex aims for pages that anyone can read and use, with the library doing as much
of that work as it can.

## What we hold to

- **Text contrast is WCAG AAA**, 7:1 or better, for every text colour on every
  surface it can sit on, in all three themes.
- **Everything else is WCAG 2.2 AA or better.** Focus rings and reduced motion
  also meet their AAA criteria. Targets are at least 24px, which is AA; AAA asks
  for 44px.

These are the library's targets, not a claim that a page using ulex conforms.
That also depends on the page's content, order and wording.

## How it is checked

These run on every push, and any failure stops it:

- a contrast check over every theme's colours
- a linter for accessible names, labels, broken references, and colour used as
  the only signal
- browser tests, in Chrome, Firefox and WebKit, for keyboard use, focus, target
  size, reflow and forced colours

Users can run the same linter on their own pages with
`npx @ulex/core lint <files>`.

## What has not been tested

- **Screen readers:** no testing yet with NVDA, JAWS, VoiceOver or TalkBack.
- **Safari itself:** the browser tests run in Chrome, Firefox and WebKit, which is
  Safari's engine, but on Linux. Safari on a Mac or iPhone has not been tried.
- **People:** no testing yet with disabled users.

## Reporting a barrier

Open an issue on this repository. Say what you were trying to do and what got in
the way; your browser and any assistive technology help if you want to share
them. There is no need to say anything about yourself or to send a recording.

A barrier in ulex is treated as a bug, and fixed with a test where one can catch
it.

## Contributing

People and coding agents follow the same rules: start with `AGENTS.md`, and run
`make check` before pushing. A new component declares its accessibility rules in
`spec/vocabulary.json`, and each rule needs a check that enforces it.
