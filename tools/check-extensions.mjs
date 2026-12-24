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
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { load, readExtension } from './vocabulary.mjs';
import { resolveThemes } from './themes.mjs';

const { ROOT, M, P } = load();

/* Contrast is verified for the themes' own values, so these keep them. Sizes
   and spacing may be set again inside an extension. */
const COLOURS = new Set(Object.entries(resolveThemes(ROOT).lichen).filter(([, v]) => v.startsWith('#')).map(([k]) => k));

/* Links are not followed: one can be broken, or lead back to where it is. */
const find = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const f = e.name;
  if (f === 'node_modules' || f.startsWith('.') || f === 'dist') return [];
  return e.isDirectory() ? find(join(dir, f)) : e.isFile() && f === 'ulex.extend.json' ? [join(dir, f)] : [];
});
/* With none named: every one below here, or the nearest above, as the linter
   would use. Finding none is not a pass. */
const above = dir => {
  const f = join(dir, 'ulex.extend.json');
  return existsSync(f) ? [f] : dirname(dir) === dir ? [] : above(dirname(dir));
};
const named = process.argv.slice(2);
if (named.some(a => a.startsWith('-'))) {
  console.log('usage: ulex check-extensions [ulex.extend.json ...]');
  process.exit(named.includes('--help') ? 0 : 2);
}
const below = named.length ? named : find(process.cwd());
const files = below.length ? below : above(process.cwd());
if (!files.length) {
  console.error('No ulex.extend.json here, below or above, so nothing was checked.');
  process.exit(2);
}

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
  /* Comments go, and so does punctuation inside strings and url(), which would
     otherwise read as CSS. */
  const src = css.replace(/\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|url\([^"')]*\)/g, m =>
    m.startsWith('/*') ? m.replace(/[^\n]/g, ' ')
      : m.startsWith('url(') ? `url(${m.slice(4, -1).replace(/[^\n]/g, ' ')})`
      : m[0] + m.slice(1, -1).replace(/[{};,:#.()[\]]/g, ' ') + m.at(-1));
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

/* A block's own declarations, without the blocks nested in it. */
const ownBody = body => {
  for (let was; was !== body;) { was = body; body = body.replace(/[^;{}]*\{[^{}]*\}/g, ''); }
  return body;
};

/* Split on a character, but not inside () or []. */
function split(s, at) {
  const out = ['']; let depth = 0;
  for (const c of s) {
    if ('(['.includes(c)) depth++; else if (')]'.includes(c)) depth--;
    if (depth === 0 && at.includes(c)) out.push(c === ',' ? '' : c); else out[out.length - 1] += c;
  }
  return out;
}

/* True when a selector can match only the extension's own elements and what is
   inside them. A sibling of one is somebody else's, and so is `:not()` of one. */
function ownsSubject(sel, own) {
  const parts = split(sel.replace(/\s*([>+~])\s*/g, '$1').trim(), ' >+~');
  let sibling = false;
  for (const p of parts.reverse()) {
    if (!sibling && p.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '').includes(`[${own}`)) return true;
    sibling = p[0] === '+' || p[0] === '~';
  }
  return false;
}

const problems = [];
let rules = 0;

for (const file of files) {
  let X;
  try { X = readExtension(file, M); } catch (e) { problems.push(e.message); continue; }
  const own = `data-${X.prefix}-`;
  const ownVar = `--${X.prefix}-`;

  for (const css of X.css) {
    const at = line => `${relative(process.cwd(), css)}:${line}`;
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
      /* Not selectors: at-rules, and the steps of an animation. A rule nested in
         another is about whatever that one matched. */
      const step = b.parents.some(p => /^@(-\w+-)?keyframes/.test(p));
      const nested = b.parents.some(p => !p.startsWith('@'));
      if (!b.prelude.startsWith('@')) rules++;
      for (const sel of b.prelude.startsWith('@') || step ? [] : split(b.prelude, ',').map(s => s.trim())) {
        if (/\.[A-Za-z_-]/.test(sel.replace(/\[[^\]]*\]/g, ''))) {
          problems.push(`${at(b.line)}  "${sel}" uses a class; select data-${X.prefix}-* attributes`);
        } else if (!(nested && !/[+~]/.test(split(sel, ' ').join(''))) && !ownsSubject(sel, own)) {
          problems.push(`${at(b.line)}  "${sel}" does not target a data-${X.prefix}-* attribute, ` +
                        `so it would restyle core markup`);
        }
        if (sel.includes(`[data-${P}-`) && !sel.includes(`[${own}`)) {
          problems.push(`${at(b.line)}  "${sel}" selects core attributes`);
        }
      }
      for (const decl of ownBody(b.body).split(';').map(d => d.trim()).filter(Boolean)) {
        const k = decl.indexOf(':');
        if (k < 0) continue;
        const prop = decl.slice(0, k).trim(), value = decl.slice(k + 1).trim();
        if (COLOURS.has(prop)) {
          problems.push(`${at(b.line)}  sets ${prop}; its contrast is verified only at the theme's value. ` +
                        `Set color or background instead`);
        }
        if (LITERAL.test(value)) {
          problems.push(`${at(b.line)}  ${prop}: ${value} -- a literal colour; use a --${P}-* token`);
        } else if (COLOUR_PROP.test(prop) || prop.startsWith(ownVar)) {
          const named = value.toLowerCase().match(/(?<![\w-])[a-z]+(?![\w-])/g)?.find(w => NAMED.has(w));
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
  process.exitCode = 1;
} else console.log(`${files.length} extension(s), ${rules} rule(s): every selector its own, every colour a token`);
