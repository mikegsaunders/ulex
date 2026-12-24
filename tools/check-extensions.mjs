#!/usr/bin/env node
/**
 * Holds every extension's CSS to the rules that make extending ulex safe.
 *
 * An extension is the sanctioned way to go beyond the vocabulary, so its CSS
 * gets the checks page CSS never could:
 *
 *   - it lives entirely in @layer ulex.extensions, so the cascade order is
 *     declared rather than an accident of load order
 *   - every selector targets the extension's own data-<prefix>-* attributes,
 *     so it cannot restyle core components or bare elements, and uses no
 *     classes, which ulex markup does not have
 *   - every colour comes from a --ulex-* token (or the axis properties the
 *     tone and emphasis axes set), never a literal -- so an extension cannot
 *     break a contrast guarantee, because every colour it can reach is one
 *     tools/contrast.mjs has already verified
 *   - it gives no core colour token a new value, for the same reason
 *   - custom properties it reads are core tokens, axis properties, or its own
 *     --<prefix>-* names
 *
 * Usage: node tools/check-extensions.mjs [ulex.extend.json ...]
 * With no arguments it checks every ulex.extend.json in the repository.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { load, readExtension } from './vocabulary.mjs';
import { resolveThemes } from './themes.mjs';

const { ROOT, M, P } = load();

/* Contrast is verified for the themes' own values, so these keep them. Sizes
   and spacing may be set again inside an extension. */
const COLOURS = new Set(Object.entries(resolveThemes(ROOT).lichen).filter(([, v]) => v.startsWith('#')).map(([k]) => k));

const find = dir => readdirSync(dir).flatMap(f => {
  if (f === 'node_modules' || f.startsWith('.') || f === 'dist' || f === 'reference') return [];
  const p = join(dir, f);
  return statSync(p).isDirectory() ? find(p) : f === 'ulex.extend.json' ? [p] : [];
});
const files = process.argv.slice(2).length ? process.argv.slice(2) : find(ROOT);

/* The CSS named colours. `transparent` and `currentColor` carry no colour of
   their own, so they are allowed. */
const NAMED = new Set(('aliceblue antiquewhite aqua aquamarine azure beige bisque black ' +
  'blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral ' +
  'cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen ' +
  'darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon ' +
  'darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink ' +
  'deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ' +
  'ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ' +
  'ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
  'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen ' +
  'lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen ' +
  'magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen ' +
  'mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream ' +
  'mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
  'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum ' +
  'powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown ' +
  'seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen ' +
  'steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow ' +
  'yellowgreen').split(' '));
const COLOUR_PROP = /(^|-)(color|background|border|outline|shadow|fill|stroke|column-rule|text-decoration)(-|$)/;
const LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/;

/* Walk a stylesheet into { prelude, body, line } blocks, tracking nesting so
   @layer and @media contents are visited with their enclosing at-rules. */
function blocks(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  const out = [];
  const stack = [];
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') {
      const prelude = src.slice(start, i).trim();
      const line = src.slice(0, i).split('\n').length;
      stack.push({ prelude, open: i, line, parents: stack.map(s => s.prelude) });
      start = i + 1;
    } else if (ch === '}') {
      const b = stack.pop();
      if (b) out.push({ ...b, body: src.slice(b.open + 1, i) });
      start = i + 1;
    } else if (ch === ';' && stack.length) {
      start = i + 1;
    }
  }
  return { out, src };
}

const problems = [];
let rules = 0;

for (const file of files) {
  let X;
  try { X = readExtension(file, M); } catch (e) { problems.push(e.message); continue; }
  const own = `data-${X.prefix}-`;
  const ownVar = `--${X.prefix}-`;

  for (const css of X.css) {
    const at = line => `${relative(ROOT, css)}:${line}`;
    const { out, src } = blocks(readFileSync(css, 'utf8'));

    /* Everything must sit inside the extensions layer. */
    const top = out.filter(b => b.parents.length === 0);
    for (const b of top) {
      if (b.prelude !== '@layer ulex.extensions') {
        problems.push(`${at(b.line)}  "${b.prelude}" is outside @layer ulex.extensions`);
      }
    }
    const stray = src.replace(/@layer ulex\.extensions\s*\{[\s\S]*\}\s*$/m, '').trim();
    if (!top.length || stray.length) {
      problems.push(`${at(1)}  wrap the whole file in @layer ulex.extensions { ... }`);
    }

    for (const b of out) {
      if (b.prelude.startsWith('@')) continue;       // @layer, @media, @supports
      rules++;
      for (const sel of b.prelude.split(',').map(s => s.trim())) {
        if (/(^|[\s>+~(])\.[A-Za-z_-]/.test(sel)) {
          problems.push(`${at(b.line)}  "${sel}" uses a class; select data-${X.prefix}-* attributes`);
        } else if (!sel.includes(`[${own}`)) {
          problems.push(`${at(b.line)}  "${sel}" does not target a data-${X.prefix}-* attribute, ` +
                        `so it would restyle core markup`);
        }
        if (sel.includes(`[data-${P}-`) && !sel.includes(`[${own}`)) {
          problems.push(`${at(b.line)}  "${sel}" selects core attributes`);
        }
      }
      for (const decl of b.body.split(';').map(d => d.trim()).filter(Boolean)) {
        const k = decl.indexOf(':');
        if (k < 0) continue;
        const prop = decl.slice(0, k).trim(), value = decl.slice(k + 1).trim();
        if (COLOURS.has(prop)) {
          problems.push(`${at(b.line)}  sets ${prop}; its contrast is verified only at the theme's value. ` +
                        `Set color or background instead`);
        }
        if (LITERAL.test(value)) {
          problems.push(`${at(b.line)}  ${prop}: ${value} -- a literal colour; use a --${P}-* token`);
        } else if (COLOUR_PROP.test(prop)) {
          const named = value.toLowerCase().match(/\b[a-z]+\b/g)?.find(w => NAMED.has(w));
          if (named) problems.push(`${at(b.line)}  ${prop}: ${value} -- "${named}" is a literal colour; use a --${P}-* token`);
        }
        for (const [, v] of value.matchAll(/var\(\s*(--[a-z0-9_-]+)/gi)) {
          const ok = v.startsWith(`--${P}-`) || v.startsWith('--_') || v.startsWith(ownVar);
          if (!ok) problems.push(`${at(b.line)}  reads ${v}; read --${P}-* tokens, axis properties or ${ownVar}*`);
        }
      }
    }
  }
}

if (problems.length) {
  for (const p of problems) console.log(`  ${p}`);
  console.log(`\n${files.length} extension(s): FAILED -- ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`${files.length} extension(s), ${rules} rule(s): every selector its own, every colour a token`);
