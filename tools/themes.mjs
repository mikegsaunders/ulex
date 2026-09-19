/**
 * Theme token values, resolved without a CSS engine.
 *
 * Shared by tools/contrast.mjs, which verifies these values, and by the
 * browser tests, which check the cascade actually delivers them. The second
 * check exists because the first cannot see selectors: a block that is
 * verified on paper can still lose in the browser to a rule from another
 * theme file.
 */
/* ---------- parse token values out of a theme stylesheet ---------- */
/* Blocks are delimited by `/* @mode <name> *\/` and `/* @profile <name> *\/`
   comments so a mode's tokens can be resolved without a CSS engine. */
export function parseTheme(css) {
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

