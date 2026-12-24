/**
 * The linter against markup nobody wrote.
 *
 * Its promise is about pages it has never seen: valid ones pass, and a mistake
 * is caught wherever it is. So this composes the gallery's demos at random --
 * nested, with random legal axis values, written in any of HTML's spellings --
 * and checks that the result is clean, then that one mistake in it is reported.
 *
 * A failure prints its seed. ULEX_SEED=<seed> runs that one alone, and
 * ULEX_RUNS=5000 looks harder.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lintSource } from '../tools/lint.mjs';
import { load } from '../tools/vocabulary.mjs';
import { parse, descendants, attr, attrValue } from '../tools/html.mjs';
import { random } from './random.mjs';

const { M, P, NS, components, known } = load();
const demos = [...readFileSync(new URL('../spec/demos.html', import.meta.url), 'utf8')
  .matchAll(/<template\s+data-demo="[^"]+"[^>]*>([\s\S]*?)<\/template>/g)].map(m => m[1]);

const SEEDS = process.env.ULEX_SEED ? [Number(process.env.ULEX_SEED)]
  : Array.from({ length: Number(process.env.ULEX_RUNS) || 300 }, (_, i) => i);

/* ---------- composing a page ---------- */

const WRAPPERS = [
  x => `<div data-ulex-stack>${x}</div>`,
  x => `<div data-ulex-row data-ulex-align="center">${x}</div>`,
  x => `<article data-ulex-card>${x}</article>`,
  x => `<details><summary>More</summary>${x}</details>`,
  x => `<section>${x}</section>`,
];

const matches = (el, c) => c.selectors.some(s => (!s.tag || s.tag === el.tag) &&
  s.attrs.every(a => attr(el, a.name) && (a.value == null || attrValue(el, a.name) === a.value)));
const set = (el, name, value) => {
  const a = attr(el, name);
  if (a) a.value = value; else el.attrs.push({ name, value });
};

function compose(pick) {
  /* Each demo once at most: their ids would clash. */
  const left = [...demos];
  const parts = Array.from({ length: pick([1, 2, 3]) }, () => {
    let html = left.splice(left.indexOf(pick(left)), 1)[0];
    for (let depth = pick([0, 1, 2]); depth > 0; depth--) html = pick(WRAPPERS)(html);
    return html;
  });
  const tree = parse(`<!doctype html><html lang="en"><head><title>t</title></head><body>` +
    `<main data-ulex-main><div data-ulex-stack>${parts.join('')}</div></main></body></html>`);
  /* References to the gallery's own sections, which are not on this page, are
     plain links and so not checked. */
  for (const el of descendants(tree)) {
    for (const c of components.filter(c => matches(el, c))) {
      for (const axis of c.spec.axes ?? []) {
        if (pick([true, false, false])) set(el, M.axes[axis].attribute, pick(M.axes[axis].values));
      }
      /* A callout's role follows from its tone. */
      const role = c.spec.a11y?.rules?.find(r => r.map);
      if (role) set(el, 'role', role.map[attrValue(el, M.axes.tone.attribute) ?? M.axes.tone.default]);
    }
  }
  return tree;
}

/* ---------- writing it out, in any of the spellings HTML allows ---------- */

const VOID = new Set(['input', 'hr', 'br', 'img', 'meta', 'link']);
const OPTIONAL_END = new Set(['li', 'td', 'th', 'tr', 'option']);

function write(node, pick) {
  if (node.type === 'text') return node.text;
  const inner = node.children.map(c => write(c, pick)).join(pick(['', '', '', '', '<!-- <b class="x"> -->']));
  if (node.type === 'root') return `<!doctype html>${inner}`;
  const odd = s => pick([s, s, s.toUpperCase()]);
  const attrs = node.attrs.map(a => {
    if (a.value == null) return odd(a.name);
    const forms = [`"${a.value}"`, `"${a.value}"`];
    if (!a.value.includes("'")) forms.push(`'${a.value}'`);
    if (/^[\w-]+$/.test(a.value)) forms.push(a.value);
    return `${odd(a.name)}${pick(['=', '=', ' = '])}${pick(forms)}`;
  });
  const open = `<${[odd(node.tag), ...attrs].join(pick([' ', ' ', '\n  ']))}${pick(['', ' '])}`;
  if (VOID.has(node.tag)) return `${open}${pick(['>', ' />'])}`;
  const end = OPTIONAL_END.has(node.tag) && pick([true, false]) ? '' : `</${odd(node.tag)}>`;
  return `${open}>${inner}${end}`;
}

/* ---------- one mistake ---------- */

/* Each changes the page and names the rule that must report it, or returns
   nothing when the page has no place for that mistake. */
const own = tree => descendants(tree).flatMap(el => el.attrs.filter(a => NS.test(a.name)).map(a => ({ el, a })));
const MISTAKES = {
  'unknown-attribute': (tree, pick) => {
    const { a } = pick(own(tree));
    const i = pick([...a.name].map((_, i) => i).slice(`data-${P}-`.length));
    const name = a.name.slice(0, i) + a.name[i] + a.name.slice(i);
    if (known.has(name)) return false;
    a.name = name;
  },
  'unknown-value': (tree, pick) => { const on = own(tree).filter(({ a }) => known.get(a.name) && a.value);
    if (!on.length) return false;
    pick(on).a.value += 'x';
  },
  'duplicate-attribute': (tree, pick) => { const { el, a } = pick(own(tree)); el.attrs.push({ ...a }); },
  'duplicate-id': (tree, pick) => { const ids = descendants(tree).filter(el => attr(el, 'id'));
    if (!ids.length) return false;
    const id = attrValue(pick(ids), 'id');
    set(pick(descendants(tree).filter(el => !attr(el, 'id'))), 'id', id);
  },
  'missing-reference': (tree, pick) => {
    const refs = descendants(tree).flatMap(el => el.attrs.filter(a =>
      ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'popovertarget'].includes(a.name)));
    if (!refs.length) return false;
    pick(refs).value += '-gone';
  },
  'class-attribute': (tree, pick) => { set(pick(descendants(tree)), 'class', 'btn'); },
  'inline-style': (tree, pick) => { set(pick(descendants(tree)), 'style', 'color: red'); },
};

/* ---------- what must hold ---------- */

const replay = seed => `\nreplay with ULEX_SEED=${seed} node --test test/markup.test.mjs`;

test('any composition of valid markup is clean, however it is spelled', () => {
  for (const seed of SEEDS) {
    const pick = random(seed);
    const html = write(compose(pick), pick);
    const [f] = lintSource(html);
    assert.ok(!f, f && `${f.line}:${f.col} ${f.rule}: ${f.message}\nin\n${html}${replay(seed)}`);
  }
});

test('one mistake anywhere is reported by the rule for it', () => {
  const made = new Set();
  for (const seed of SEEDS) {
    const pick = random(seed);
    const tree = compose(pick);
    const rule = pick(Object.keys(MISTAKES));
    if (MISTAKES[rule](tree, pick) === false) continue;
    made.add(rule);
    const html = write(tree, pick);
    assert.ok(lintSource(html).some(f => f.rule === rule), `${rule} was missed in\n${html}${replay(seed)}`);
  }
  if (SEEDS.length > 100) assert.deepEqual([...made].sort(), Object.keys(MISTAKES).sort(), 'every mistake was tried');
});

test('markup cut or scrambled part-way never stops the linter', () => {
  for (const seed of SEEDS) {
    const pick = random(seed);
    let html = write(compose(pick), pick);
    const at = () => pick([...Array(html.length).keys()]);
    for (let i = 0; i < 3; i++) { const from = at(); html = html.slice(0, from) + html.slice(from + pick([1, 5, 40])); }
    try { lintSource(html.slice(0, at())); } catch (e) { assert.fail(`${e.stack}\n${html}${replay(seed)}`); }
  }
});
