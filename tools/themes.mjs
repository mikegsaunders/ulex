/**
 * Theme token values, resolved without a CSS engine.
 *
 * Shared by tools/contrast.mjs, which verifies these values, and by the
 * browser tests, which check the cascade actually delivers them. The second
 * check exists because the first cannot see selectors: a block that is
 * verified on paper can still lose in the browser to a rule from elsewhere.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* { theme: { token: value } }, every declaration in the theme's block. */
export function resolveThemes(root) {
  const css = readFileSync(join(root, 'src/css/01-themes.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const read = body => Object.fromEntries([...body.matchAll(/(--ulex-[a-z0-9-]+|color-scheme)\s*:\s*([^;]+);/g)]
    .map(m => [m[1], m[2].trim()]));
  const themes = {};
  let light = null;
  for (const [, selector, body] of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    const name = /data-ulex-theme="([^"]+)"/.exec(selector)?.[1];
    if (name) themes[name] = read(body);
    else light = read(body);
  }
  if (JSON.stringify(light) !== JSON.stringify(themes.chalk)) {
    throw new Error('01-themes.css: the prefers-color-scheme block and the chalk block differ');
  }
  const tokens = t => Object.keys(themes[t]).sort().join();
  for (const t of Object.keys(themes)) {
    if (tokens(t) !== tokens('lichen')) throw new Error(`01-themes.css: ${t} and lichen do not state the same tokens`);
  }
  return themes;
}
