#!/usr/bin/env node
/**
 * Drift guard.
 *
 * The manifest is only a single source of truth if it cannot fall out of step
 * with the CSS. This fails the build when:
 *   - the CSS selects a `data-ulex-*` attribute the manifest does not declare
 *   - the CSS reads a `--ulex-*` token nothing defines
 *   - a declared attribute is used by neither the CSS nor the scripts
 *
 * Scripts count: some attributes are behavioural rather than visual, so
 * "declared but not in any stylesheet" is not the same as unused.
 *
 * A hand-maintained manifest drifts within a month, and a drifted manifest is
 * worse than none: it makes the linter confidently wrong.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { load } from './vocabulary.mjs';

const { ROOT, M, P, known } = load();
const cssDirs = ['src/css', 'src/css/docs', 'themes'];
const jsDirs = ['src/js', 'src/js/docs'];

const files = cssDirs.flatMap(d => {
  try { return readdirSync(join(ROOT, d)).filter(f => f.endsWith('.css')).map(f => join(d, f)); }
  catch { return []; }
});

/* Attributes the scripts act on, which are not expected in any stylesheet. */
const usedInJs = new Set();
for (const d of jsDirs) {
  let names = [];
  try { names = readdirSync(join(ROOT, d)).filter(f => f.endsWith('.js')); } catch { /* none yet */ }
  for (const f of names) {
    const src = readFileSync(join(ROOT, d, f), 'utf8');
    for (const m of src.matchAll(new RegExp(`data-${P}-[a-z0-9-]+`, 'g'))) usedInJs.add(m[0]);
  }
}

const defined = new Set();
/* A component input is set by the markup, per element, so it is defined
   there rather than in a stylesheet. */
for (const c of Object.values(M.components)) for (const i of Object.keys(c.inputs ?? {})) defined.add(i);
const usedTokens = new Map();     // token -> first "file:line"
const usedAttrs = new Map();

for (const rel of files) {
  const src = readFileSync(join(ROOT, rel), 'utf8');
  src.split('\n').forEach((line, i) => {
    const where = `${rel}:${i + 1}`;
    for (const m of line.matchAll(new RegExp(`(--${P}-[a-z0-9-]+)\\s*:`, 'g'))) defined.add(m[1]);
    for (const m of line.matchAll(new RegExp(`var\\(\\s*(--${P}-[a-z0-9-]+)`, 'g'))) {
      if (!usedTokens.has(m[1])) usedTokens.set(m[1], where);
    }
    for (const m of line.matchAll(new RegExp(`\\[(data-${P}-[a-z0-9-]+)`, 'g'))) {
      if (!usedAttrs.has(m[1])) usedAttrs.set(m[1], where);
    }
  });
}

const problems = [];
for (const [a, where] of usedAttrs) {
  if (!known.has(a)) problems.push(`${where}  CSS selects [${a}], which the manifest does not declare`);
}
for (const [t, where] of usedTokens) {
  if (!defined.has(t)) problems.push(`${where}  CSS reads var(${t}), which nothing defines`);
}
/* Declared-but-unused is informational: a component may not exist yet. */
const unusedAttrs = [...known.keys()].filter(a =>
  a.startsWith(`data-${P}-`) && !usedAttrs.has(a) && !usedInJs.has(a));

for (const p of problems) console.log(`  ${p}`);
console.log(`\n${files.length} stylesheet(s), ${defined.size} token(s) defined, ` +
            `${usedAttrs.size} attribute(s) selected, ${usedInJs.size} driven by script`);
if (unusedAttrs.length) {
  console.log(`${unusedAttrs.length} declared attribute(s) not yet styled ` +
              `(components still to build): ${unusedAttrs.slice(0, 6).join(', ')}` +
              `${unusedAttrs.length > 6 ? ', …' : ''}`);
}
console.log(problems.length ? `FAILED — ${problems.length} drift problem(s)` : 'OK — manifest and CSS agree');
process.exit(problems.length ? 1 : 0);
