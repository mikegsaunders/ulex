/**
 * Colour token values, resolved without a CSS engine.
 *
 * Shared by tools/contrast.mjs, which verifies these values, and by the
 * browser tests, which check the cascade actually delivers them. The second
 * check exists because the first cannot see selectors: a block that is
 * verified on paper can still lose in the browser to a rule from elsewhere.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';

export const MODES = ['light', 'dark'];

/* ---------- parse colour tokens out of a stylesheet ---------- */
/* A value is a hex colour, which holds in both modes, or
   light-dark(<light>, <dark>). The AA values come first; a
   `/* @profile aaa *\/` comment starts the AAA overlay. Returns
   { light, dark, 'light (aaa)', 'dark (aaa)' }, each a complete token set,
   or only the tokens the file declares, for a theme's overrides. */
const HEX = '#[0-9a-fA-F]{3,8}';
export function parseColours(css) {
  const [base, aaa = ''] = css.split(/\/\*\s*@profile\s+aaa\s*\*\//i);
  const read = body => {
    const out = { light: {}, dark: {} };
    for (const m of body.matchAll(new RegExp(`(--ulex-[a-z0-9-]+)\\s*:\\s*(?:light-dark\\(\\s*(${HEX})\\s*,\\s*(${HEX})\\s*\\)|(${HEX}))\\s*;`, 'g'))) {
      const [, name, light, dark, both] = m;
      out.light[name] = (light ?? both).toLowerCase();
      out.dark[name] = (dark ?? both).toLowerCase();
    }
    /* The soft-fill tint is a percentage, not a colour, but the checker needs
       it to reconstruct the mix. */
    for (const m of body.matchAll(/(--ulex-fill-soft-mix)\s*:\s*([\d.]+)%\s*;/g)) {
      out.light[m[1]] = out.dark[m[1]] = `${m[2]}%`;
    }
    return out;
  };
  const b = read(base), a = read(aaa);
  const modes = {};
  for (const mode of MODES) {
    modes[mode] = b[mode];
    modes[`${mode} (aaa)`] = { ...b[mode], ...a[mode] };
  }
  return modes;
}

/* ---------- every theme, mode and level ---------- */
/* The shared palette, with each theme's own colour overrides on top. Keys
   are `<mode>` and `<mode> (aaa)`, as parseColours returns them. */
export function resolveThemes(root) {
  const palette = parseColours(readFileSync(join(root, 'src/css/01-palette.css'), 'utf8'));
  const themes = {};
  for (const file of readdirSync(join(root, 'themes')).filter(f => f.endsWith('.css')).sort()) {
    const own = parseColours(readFileSync(join(root, 'themes', file), 'utf8'));
    themes[basename(file, '.css')] = Object.fromEntries(
      Object.entries(palette).map(([key, tokens]) => [key, { ...tokens, ...own[key] }]));
  }
  return themes;
}
