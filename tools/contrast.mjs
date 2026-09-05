#!/usr/bin/env node
/**
 * Token contrast checker.
 *
 * Reads the accessibility contract from spec/vocabulary.json and the token
 * values from themes/*.css, then verifies every foreground token against
 * EVERY surface it is allowed to appear on -- the cartesian product, not a
 * spot check. Exits non-zero on failure so CI blocks a palette regression.
 *
 * Usage: node tools/contrast.mjs [--level=aa|aaa] [--json]
 * No dependencies.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const level = (args.find(a => a.startsWith('--level=')) ?? '--level=aa').split('=')[1];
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

/* ---------- parse token values out of a theme stylesheet ---------- */
/* Blocks are delimited by `/* @mode <name> *\/` and `/* @profile <name> *\/`
   comments so a mode's tokens can be resolved without a CSS engine. */
function parseTheme(css) {
  const modes = {};
  const parts = css.split(/\/\*\s*@(mode|profile)\s+([a-z]+)\s*\*\//i);
  let current = null;
  for (let i = 1; i < parts.length; i += 3) {
    const kind = parts[i], name = parts[i + 1], body = parts[i + 2] ?? '';
    const key = kind.toLowerCase() === 'mode' ? name : `@${name}`;
    const tokens = {};
    for (const m of body.matchAll(/(--ulex-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
      tokens[m[1]] = m[2].toLowerCase();
    }
    /* The soft-fill tint is a percentage, not a colour, but the checker needs
       it to reconstruct the mix. */
    for (const m of body.matchAll(/(--ulex-fill-soft-mix)\s*:\s*([\d.]+)%\s*;/g)) {
      tokens[m[1]] = `${m[2]}%`;
    }
    // a profile block overlays the most recent mode
    if (key.startsWith('@') && current) modes[`${current} (${name})`] = { ...modes[current], ...tokens };
    else { modes[key] = tokens; current = key; }
  }
  return modes;
}

const manifest = JSON.parse(readFileSync(join(ROOT, 'spec/vocabulary.json'), 'utf8'));
const profile = manifest.conformance.profiles[level];
if (!profile) { console.error(`unknown level: ${level}`); process.exit(2); }

const surfaceKeys = manifest.tokens.surfaces;
const textKeys = manifest.tokens.text.members;
const toneKeys = manifest.tokens.tones.members;
const edges = manifest.tokens.edges;

const results = [];
const softMix = {};
let failures = 0, checks = 0;

for (const file of readdirSync(join(ROOT, 'themes')).filter(f => f.endsWith('.css'))) {
  const themeName = basename(file, '.css');
  const modes = parseTheme(readFileSync(join(ROOT, 'themes', file), 'utf8'));

  /* At AAA, only the profile-resolved variants are in scope: the base blocks
     hold the AA palette by design, and a mode with no AAA overlay is itself
     the error. */
  const entries = Object.entries(modes);
  const aaaVariants = entries.filter(([n]) => n.includes('(aaa)'));
  const inScope = level === 'aaa' ? aaaVariants : entries.filter(([n]) => !n.includes('(aaa)'));

  if (level === 'aaa') {
    for (const [n] of entries.filter(([n]) => !n.includes('(aaa)'))) {
      if (!aaaVariants.some(([v]) => v.startsWith(n + ' '))) {
        console.error(`missing AAA profile for ${themeName} / ${n}`);
        failures++;
      }
    }
  }

  for (const [modeName, tok] of inScope) {
    const surfaces = surfaceKeys.filter(k => tok[k]).map(k => [k, tok[k]]);
    if (!surfaces.length) continue;
    if (tok['--ulex-fill-soft-mix']) {
      softMix[modeName] = parseFloat(tok['--ulex-fill-soft-mix']) / 100;
    }

    const check = (name, value, need, sc) => {
      for (const [sName, sHex] of surfaces) {
        checks++;
        const r = ratio(value, sHex);
        const ok = r >= need;
        if (!ok) failures++;
        results.push({ theme: themeName, mode: modeName, token: name, value,
                       surface: sName, surfaceValue: sHex, ratio: +r.toFixed(2), need, sc, ok });
      }
    };

    for (const k of textKeys) if (tok[k]) check(k, tok[k], profile.textContrast, '1.4.3/1.4.6');

    /* ---- fill axis ---- */

    /* fill="solid": the label sits on the tone, not on a surface. */
    if (tok['--ulex-on-tone']) {
      for (const k of toneKeys) {
        if (!tok[k]) continue;
        checks++;
        const r = ratio(tok['--ulex-on-tone'], tok[k]);
        const ok = r >= profile.textContrast;
        if (!ok) failures++;
        results.push({ theme: themeName, mode: modeName, token: '--ulex-on-tone',
          value: tok['--ulex-on-tone'], surface: `${k} (solid fill)`, surfaceValue: tok[k],
          ratio: +r.toFixed(2), need: profile.textContrast, sc: '1.4.3 fill=solid', ok });
      }
    }
    if (tok['--ulex-neutral-on'] && tok['--ulex-neutral-fill']) {
      checks++;
      const r = ratio(tok['--ulex-neutral-on'], tok['--ulex-neutral-fill']);
      const ok = r >= profile.textContrast;
      if (!ok) failures++;
      results.push({ theme: themeName, mode: modeName, token: '--ulex-neutral-on',
        value: tok['--ulex-neutral-on'], surface: '--ulex-neutral-fill (solid fill)',
        surfaceValue: tok['--ulex-neutral-fill'], ratio: +r.toFixed(2),
        need: profile.textContrast, sc: '1.4.3 fill=solid', ok });
    }

    /* fill="soft": the tone is the label AND the tint, so the tint erodes the
       very contrast it depends on. Verified against the computed mix. */
    const softPct = softMix[modeName];
    if (softPct != null) {
      for (const k of [...toneKeys, '--ulex-tone-neutral']) {
        if (!tok[k]) continue;
        for (const [sName, sHex] of surfaces) {
          checks++;
          const tint = mix(tok[k], sHex, softPct);
          const r = ratio(tok[k], tint);
          const ok = r >= profile.textContrast;
          if (!ok) failures++;
          results.push({ theme: themeName, mode: modeName, token: k, value: tok[k],
            surface: `${sName} + ${Math.round(softPct * 100)}% tint`, surfaceValue: tint,
            ratio: +r.toFixed(2), need: profile.textContrast, sc: '1.4.3 fill=soft', ok });
        }
      }
    }
    for (const k of toneKeys) if (tok[k]) check(k, tok[k], profile.textContrast, '1.4.3/1.4.6');
    for (const [k, spec] of Object.entries(edges)) {
      if (k.startsWith('_') || !tok[k] || spec.minContrast == null) continue;
      check(k, tok[k], profile.nonTextContrast, spec.sc ?? '1.4.11');
    }
  }
}

if (asJson) {
  console.log(JSON.stringify({ level, checks, failures, results }, null, 2));
} else {
  let lastGroup = '';
  for (const r of results) {
    const group = `${r.theme} / ${r.mode}`;
    if (group !== lastGroup) { console.log(`\n===== ${group}  (level ${level.toUpperCase()}) =====`); lastGroup = group; }
    if (!r.ok || process.env.VERBOSE) {
      console.log(`${r.ok ? 'pass' : 'FAIL'}  ${String(r.ratio).padStart(6)}:1 (need ${r.need})  ` +
                  `${r.token.padEnd(20)} ${r.value} on ${r.surface} ${r.surfaceValue}  [${r.sc}]`);
    }
  }
  console.log(`\n${failures ? 'FAILED' : 'OK'}  ${checks - failures}/${checks} pairs pass at level ${level.toUpperCase()}` +
              (failures ? ` — ${failures} failing (set VERBOSE=1 to see all pairs)` : ''));
}
process.exit(failures ? 1 : 0);
