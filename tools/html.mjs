/**
 * Minimal tolerant HTML parser.
 *
 * Enough to lint authored markup: element names, attributes with source
 * positions, text content, and parent/child structure. Deliberately not a
 * spec-compliant parser -- it tolerates template syntax ({{ }}, {% %}, <?php)
 * by treating it as text, and recovers from mismatched close tags rather than
 * throwing. No dependencies.
 */

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
/* Elements that implicitly close a previous sibling of the same kind. */
const CLOSES = {
  li: ['li'], dt: ['dt', 'dd'], dd: ['dt', 'dd'], p: ['p'],
  tr: ['tr', 'td', 'th'], td: ['td', 'th'], th: ['td', 'th'],
  option: ['option'], thead: ['thead', 'tbody'], tbody: ['thead', 'tbody'],
};

export const lineCol = (src, i) => {
  let line = 1, last = 0;
  for (let k = 0; k < i; k++) if (src.charCodeAt(k) === 10) { line++; last = k + 1; }
  return { line, col: i - last + 1 };
};

function parseAttrs(src, from, to) {
  const attrs = [];
  const re = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  re.lastIndex = 0;
  const chunk = src.slice(from, to);
  let m;
  while ((m = re.exec(chunk))) {
    const name = m[1];
    if (name === '/') continue;
    const value = m[2] ?? m[3] ?? m[4] ?? null;
    attrs.push({ name: name.toLowerCase(), rawName: name, value, index: from + m.index });
  }
  return attrs;
}

export function parse(src) {
  const root = { type: 'root', tag: '#root', attrs: [], children: [], parent: null };
  let cur = root, i = 0;

  const openEl = (tag, attrs, index, selfClosing) => {
    const auto = CLOSES[tag];
    if (auto) {
      while (cur !== root && auto.includes(cur.tag)) cur = cur.parent;
    }
    const el = { type: 'element', tag, attrs, children: [], parent: cur, index };
    cur.children.push(el);
    if (!selfClosing && !VOID.has(tag)) cur = el;
    return el;
  };

  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt === -1) { pushText(cur, src.slice(i)); break; }
    if (lt > i) pushText(cur, src.slice(i, lt));

    /* comment / doctype / CDATA -- skipped wholesale */
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4);
      i = end === -1 ? src.length : end + 3; continue;
    }
    if (src.startsWith('<!', lt) || src.startsWith('<?', lt)) {
      const end = src.indexOf('>', lt);
      i = end === -1 ? src.length : end + 1; continue;
    }

    /* close tag */
    if (src.startsWith('</', lt)) {
      const end = src.indexOf('>', lt);
      if (end === -1) { i = src.length; continue; }
      const tag = src.slice(lt + 2, end).trim().toLowerCase();
      /* pop to the nearest matching ancestor; ignore strays */
      let node = cur;
      while (node !== root && node.tag !== tag) node = node.parent;
      if (node !== root) cur = node.parent;
      i = end + 1; continue;
    }

    /* open tag -- anything not matching a tag-name start is literal text */
    const nameMatch = /^<([a-zA-Z][a-zA-Z0-9:-]*)/.exec(src.slice(lt, lt + 64));
    if (!nameMatch) { pushText(cur, '<'); i = lt + 1; continue; }

    const tag = nameMatch[1].toLowerCase();
    /* find the tag's closing '>', skipping quoted attribute values */
    let j = lt + nameMatch[0].length, quote = null;
    while (j < src.length) {
      const c = src[j];
      if (quote) { if (c === quote) quote = null; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
      j++;
    }
    if (j >= src.length) { i = src.length; continue; }
    const selfClosing = src[j - 1] === '/';
    const attrs = parseAttrs(src, lt + nameMatch[0].length, selfClosing ? j - 1 : j);
    const el = openEl(tag, attrs, lt, selfClosing);
    i = j + 1;

    /* raw-text elements: consume to the matching close tag */
    if (RAW.has(tag) && !selfClosing) {
      const close = src.toLowerCase().indexOf(`</${tag}`, i);
      const end = close === -1 ? src.length : close;
      if (end > i) pushText(el, src.slice(i, end));
      if (cur === el) cur = el.parent;
      i = end;
    }
  }
  return root;
}

function pushText(parent, text) {
  if (!text) return;
  parent.children.push({ type: 'text', text, parent });
}

/* ---------- helpers ---------- */

export function walk(node, fn) {
  for (const c of node.children ?? []) {
    if (c.type === 'element') { fn(c); walk(c, fn); }
  }
}

export const descendants = node => { const out = []; walk(node, el => { out.push(el); }); return out; };
export const contains = (node, test) => descendants(node).some(test);

export const attr = (el, name) => el.attrs.find(a => a.name === name);
export const attrValue = (el, name) => attr(el, name)?.value ?? null;
export const hasAttr = (el, name) => el.attrs.some(a => a.name === name);

/* Entity decode, enough to tell a glyph from a word.
 *
 * The symbol entities matter because icon-only controls are written with them
 * (&times;, &check;, &rarr;). An unknown named entity is replaced with a
 * non-letter placeholder rather than left as literal text: leaving `&times;`
 * alone makes it look like the five letters t-i-m-e-s, so a close button would
 * silently count as having an accessible name. Erring toward "this is a glyph"
 * asks for a label, which is the safe direction. */
const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  times: '\u00d7', divide: '\u00f7', minus: '\u2212', plus: '+', plusmn: '\u00b1',
  middot: '\u00b7', bull: '\u2022', hellip: '\u2026', mdash: '\u2014', ndash: '\u2013',
  check: '\u2713', cross: '\u2717', dagger: '\u2020', sect: '\u00a7', para: '\u00b6',
  larr: '\u2190', uarr: '\u2191', rarr: '\u2192', darr: '\u2193',
  laquo: '\u00ab', raquo: '\u00bb', copy: '\u00a9', reg: '\u00ae', deg: '\u00b0',
  star: '\u2606', starf: '\u2605', hearts: '\u2665', spades: '\u2660',
};
export const decode = t => t
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&([a-z][a-z0-9]*);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? '\ufffd');

/**
 * True when the text carries no letters or digits in any script -- a glyph,
 * icon character or emoji. Such content is not an accessible name.
 */
export const isGlyphOnly = t => t.length > 0 && !/[\p{L}\p{N}]/u.test(decode(t));

/** Text content without comments; `announced` leaves out aria-hidden parts. */
export function textOf(node, { announced = false } = {}) {
  let out = '';
  const visit = n => {
    for (const c of n.children ?? []) {
      if (c.type === 'text') out += c.text;
      else if (c.type === 'element' && !RAW.has(c.tag) &&
               !(announced && attrValue(c, 'aria-hidden') === 'true')) visit(c);
    }
  };
  visit(node);
  /* A template expression counts as text -- we cannot know it is empty. */
  return out.replace(/\s+/g, ' ').trim();
}

/** True if the element, or anything in it, says something in words. */
export const hasNonColourChannel = el => !!textOf(el) || [el, ...descendants(el)].some(d =>
  attrValue(d, 'aria-label')?.trim() || attrValue(d, 'aria-labelledby')?.trim() ||
  (d.tag === 'img' && attrValue(d, 'alt')?.trim()) ||
  (d.tag === 'title' && d.children.some(c => c.text?.trim())));

export function ancestors(el) {
  const out = [];
  for (let n = el.parent; n && n.type === 'element'; n = n.parent) out.push(n);
  return out;
}
