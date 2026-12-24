#!/usr/bin/env node
/**
 * Token contrast checker.
 *
 * Reads the accessibility contract from spec/vocabulary.json and the colour
 * tokens of each theme in src/css/01-themes.css, then verifies every
 * foreground token against every surface it is allowed to appear on -- the
 * cartesian product, not a spot check. Exits non-zero on failure so CI blocks a palette regression.
 *
 * Usage: node tools/contrast.mjs [--json]
 * No dependencies.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveThemes } from './themes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const asJson = args.includes('--json');

/* ---------- WCAG 2.2 relative luminance ---------- */
const toRGB = h => {
  h = h.trim().replace('#', '');
  if (h.length === 3) h = [...h].map(c => c + c).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
};
const lin = c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = hex => { const [r, g, b] = toRGB(hex).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)];
  const [hi, lo] = x > y ? [x, y] : [y, x];
  return (hi + 0.05) / (lo + 0.05);
};

const toHex = v => '#' + v.map(c =>
  Math.round(Math.max(0, Math.min(1, c)) * 255).toString(16).padStart(2, '0')).join('');

/* Replicates color-mix(in srgb, A p%, B) exactly: componentwise linear
   interpolation in gamma-encoded sRGB. Lets the checker verify tinted fills
   that the CSS computes at runtime, instead of leaving them unchecked. */
const mix = (a, b, p) => toHex(toRGB(a).map((c, i) => c * p + toRGB(b)[i] * (1 - p)));

const manifest = JSON.parse(readFileSync(join(ROOT, 'spec/vocabulary.json'), 'utf8'));
const profile = manifest.conformance;

const surfaceKeys = manifest.tokens.surfaces;
const textKeys = manifest.tokens.text.members;
const toneKeys = manifest.tokens.tones.members;
const edges = manifest.tokens.edges;

const results = [];
let failures = 0, checks = 0;

/* A soft tint is mixed into one surface, --ulex-surface, whatever the element
   sits on, so that is the only mix to verify. This holds the CSS to it. */
for (const dir of ['src/css', 'src/css/docs']) {
  for (const f of readdirSync(join(ROOT, dir)).filter(n => n.endsWith('.css'))) {
    for (const [line] of readFileSync(join(ROOT, dir, f), 'utf8').matchAll(/.*var\(--ulex-fill-soft-mix\).*/g)) {
      if (!line.includes('var(--ulex-fill-soft-mix), var(--ulex-surface))')) {
        console.error(`${dir}/${f}: a soft tint is mixed into something other than --ulex-surface:\n  ${line.trim()}`);
        process.exit(1);
      }
    }
  }
}

for (const [themeName, tok] of Object.entries(resolveThemes(ROOT))) {
  const surfaces = surfaceKeys.map(k => [k, tok[k]]);

  const check = (name, value, need, sc) => {
    for (const [sName, sHex] of surfaces) {
      checks++;
      const r = ratio(value, sHex);
      const ok = r >= need;
      if (!ok) failures++;
      results.push({ theme: themeName, token: name, value,
                     surface: sName, surfaceValue: sHex, ratio: +r.toFixed(2), need, sc, ok });
    }
  };

  for (const k of textKeys) if (tok[k]) check(k, tok[k], profile.textContrast, '1.4.6');

  /* ---- fill axis ---- */

  /* fill="solid": the label sits on the tone, not on a surface. */
  if (tok['--ulex-on-tone']) {
    for (const k of toneKeys) {
      if (!tok[k]) continue;
      checks++;
      const r = ratio(tok['--ulex-on-tone'], tok[k]);
      const ok = r >= profile.textContrast;
      if (!ok) failures++;
      results.push({ theme: themeName, token: '--ulex-on-tone',
        value: tok['--ulex-on-tone'], surface: `${k} (solid fill)`, surfaceValue: tok[k],
        ratio: +r.toFixed(2), need: profile.textContrast, sc: '1.4.6 fill=solid', ok });
    }
  }
  /* The current item's chip: text sits on it, so it is held to text
     contrast like any surface. */
  if (tok['--ulex-current-fill']) {
    checks++;
    const r = ratio(tok['--ulex-text'], tok['--ulex-current-fill']);
    const ok = r >= profile.textContrast;
    if (!ok) failures++;
    results.push({ theme: themeName, token: '--ulex-text',
      value: tok['--ulex-text'], surface: '--ulex-current-fill (current item)',
      surfaceValue: tok['--ulex-current-fill'], ratio: +r.toFixed(2),
      need: profile.textContrast, sc: '1.4.6 current item', ok });
  }
  if (tok['--ulex-neutral-on'] && tok['--ulex-neutral-fill']) {
    checks++;
    const r = ratio(tok['--ulex-neutral-on'], tok['--ulex-neutral-fill']);
    const ok = r >= profile.textContrast;
    if (!ok) failures++;
    results.push({ theme: themeName, token: '--ulex-neutral-on',
      value: tok['--ulex-neutral-on'], surface: '--ulex-neutral-fill (solid fill)',
      surfaceValue: tok['--ulex-neutral-fill'], ratio: +r.toFixed(2),
      need: profile.textContrast, sc: '1.4.6 fill=solid', ok });
  }

  /* fill="soft": the tone is the label AND the tint, so the tint erodes the
     very contrast it depends on. Verified against the computed mix. */
  const softPct = parseFloat(tok['--ulex-fill-soft-mix']) / 100;
  {
    for (const k of [...toneKeys, '--ulex-tone-neutral']) {
      for (const [sName, sHex] of surfaces.filter(([n]) => n === '--ulex-surface')) {
        checks++;
        const tint = mix(tok[k], sHex, softPct);
        const r = ratio(tok[k], tint);
        const ok = r >= profile.textContrast;
        if (!ok) failures++;
        results.push({ theme: themeName, token: k, value: tok[k],
          surface: `${sName} + ${Math.round(softPct * 100)}% tint`, surfaceValue: tint,
          ratio: +r.toFixed(2), need: profile.textContrast, sc: '1.4.6 fill=soft', ok });
      }
    }
  }
  /* A soft card holds more than its own tone: any text level, or a control in
     another tone. So everything readable is held to every tint. */
  for (const k of [...toneKeys, '--ulex-tone-neutral']) {
    const tint = mix(tok[k], tok['--ulex-surface'], softPct);
    for (const t of [...textKeys, ...toneKeys, '--ulex-tone-neutral'].filter(t => t !== k && tok[t])) {
      checks++;
      const r = ratio(tok[t], tint);
      const ok = r >= profile.textContrast;
      if (!ok) failures++;
      results.push({ theme: themeName, token: t, value: tok[t],
        surface: `--ulex-surface + ${Math.round(softPct * 100)}% ${k}`, surfaceValue: tint,
        ratio: +r.toFixed(2), need: profile.textContrast, sc: '1.4.6 inside fill=soft', ok });
    }
  }
  for (const k of toneKeys) if (tok[k]) check(k, tok[k], profile.textContrast, '1.4.6');
  for (const [k, spec] of Object.entries(edges)) {
    if (k.startsWith('_') || !tok[k] || spec.minContrast == null) continue;
    check(k, tok[k], profile.nonTextContrast, spec.sc ?? '1.4.11');
  }
}

if (asJson) {
  console.log(JSON.stringify({ checks, failures, results }, null, 2));
} else {
  let lastGroup = '';
  for (const r of results) {
    const group = r.theme;
    if (group !== lastGroup) { console.log(`\n===== ${group} =====`); lastGroup = group; }
    if (!r.ok || process.env.VERBOSE) {
      console.log(`${r.ok ? 'pass' : 'FAIL'}  ${String(r.ratio).padStart(6)}:1 (need ${r.need})  ` +
                  `${r.token.padEnd(20)} ${r.value} on ${r.surface} ${r.surfaceValue}  [${r.sc}]`);
    }
  }
  console.log(`\n${failures ? 'FAILED' : 'OK'}  ${checks - failures}/${checks} pairs pass (text ${profile.textContrast}:1, edges ${profile.nonTextContrast}:1)` +
              (failures ? ` — ${failures} failing (set VERBOSE=1 to see all pairs)` : ''));
}
process.exit(failures ? 1 : 0);
