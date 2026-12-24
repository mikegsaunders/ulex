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
/* End tags HTML lets an author leave out: opening one of these closes the
   listed elements, looking outwards as far as the container named. */
const SECTIONS = ['caption', 'colgroup', 'thead', 'tbody', 'tfoot'];
const CLOSES = {
  li: [['li'], ['ul', 'ol', 'menu']],
  dt: [['dt', 'dd'], ['dl']], dd: [['dt', 'dd'], ['dl']],
  option: [['option'], ['select', 'datalist', 'optgroup']], optgroup: [['option', 'optgroup'], ['select']],
  td: [['td', 'th'], ['tr', 'table']], th: [['td', 'th'], ['tr', 'table']],
  tr: [['tr', 'caption', 'colgroup'], ['table']],
  thead: [SECTIONS, ['table']], tbody: [SECTIONS, ['table']], tfoot: [SECTIONS, ['table']],
};
const CLOSES_P = new Set(('address article aside blockquote center details dialog dir div dl fieldset ' +
  'figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr main menu nav ol p pre search ' +
  'section table ul li dt dd').split(' '));
const P_ENDS_AT = ['button', 'td', 'th', 'caption', 'object', 'template', 'svg', 'math'];
const FOREIGN = new Set(['svg', 'math']);

/* Template syntax: the start of a tag and what ends it. */
const TEMPLATE_TAGS = [['{{', '}}'], ['{%', '%}'], ['<%', '%>'], ['<?', '?>']];
const TAG = '\\{\\{[\\s\\S]*?\\}\\}|\\{%[\\s\\S]*?%\\}|<%[\\s\\S]*?%>|<\\?[\\s\\S]*?\\?>';
export const TEMPLATED = /\{\{|\{%|<\?|<%|\$\{/;
const templateEnd = (src, i) => {
  for (const [open, close] of TEMPLATE_TAGS) {
    if (!src.startsWith(open, i)) continue;
    const end = src.indexOf(close, i + 2);
    if (end !== -1) return end + 2;
  }
  return -1;
};

export const lineCol = (src, i) => {
  let line = 1, last = 0;
  for (let k = 0; k < i; k++) if (src.charCodeAt(k) === 10) { line++; last = k + 1; }
  return { line, col: i - last + 1 };
};

function parseAttrs(src, from, to) {
  const attrs = [];
  /* A template tag between attributes is kept as an attribute of its own, so
     the ones it wraps are still read. */
  const re = new RegExp(`(${TAG}|[^\\s"'>/=]+?(?=${TAG})|[^\\s"'>/=]+)` +
    `(?:\\s*=\\s*(?:"((?:${TAG}|[^"])*)"|'((?:${TAG}|[^'])*)'|((?:${TAG}|[^\\s"'>])(?:${TAG}|[^\\s>])*)))?`, 'g');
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

  const closeUpTo = (tags, until) => {
    for (let n = cur; n !== root && !until.includes(n.tag); n = n.parent) if (tags.includes(n.tag)) cur = n.parent;
  };
  const inForeign = () => { for (let n = cur; n !== root; n = n.parent) if (FOREIGN.has(n.tag)) return true; return false; };

  const openEl = (tag, attrs, index, selfClosing) => {
    const [auto, until] = CLOSES[tag] ?? [];
    if (auto) closeUpTo(auto, [...until, 'template']);
    if (CLOSES_P.has(tag)) closeUpTo(['p'], P_ENDS_AT);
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
      const end = /--!?>/g; end.lastIndex = lt + 4;
      i = end.exec(src) ? end.lastIndex : src.length; continue;
    }
    /* What a template prints is text, as far as anyone can tell from here. */
    const tpl = src.startsWith('<?xml', lt) ? -1 : templateEnd(src, lt);
    if (tpl !== -1) { pushText(cur, src.slice(lt, tpl)); i = tpl; continue; }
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
      const skip = templateEnd(src, j);
      if (skip !== -1) { j = skip; continue; }
      if (quote) { if (c === quote) quote = null; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
      j++;
    }
    if (j >= src.length) { root.unfinished = lt; i = src.length; continue; }
    const attrs = parseAttrs(src, lt + nameMatch[0].length, j);
    /* Browsers honour "/>" only inside SVG and MathML. Elsewhere it is ignored,
       and the element stays open. */
    const slash = src[j - 1] === '/' && !(attrs.at(-1)?.value ?? '').endsWith('/');
    const selfClosing = slash && (FOREIGN.has(tag) || inForeign());
    const el = openEl(tag, attrs, lt, selfClosing);
    if (slash && !selfClosing && !VOID.has(tag)) el.slash = true;
    i = j + 1;

    /* raw-text elements: consume to the matching close tag */
    if (RAW.has(tag) && !selfClosing) {
      const close = new RegExp(`</${tag}(?=[\\s/>])`, 'gi'); close.lastIndex = i;
      const end = close.exec(src)?.index ?? src.length;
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
const codePoint = n => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\ufffd');
export const decode = t => t
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => codePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => codePoint(+d))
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

/* Plain shapes say nothing but their colour. A tick and a cross differ by
   shape, so they are not among them. */
const PLAIN_SHAPES = /^[\s\u00b7\u2022\u2219\u25a0\u25aa\u25cf\u25c6\u25fc\u25fe\u2b1b\u2b24]*$/u;

/** True if the element, or anything in it, says something colour does not. */
export const hasNonColourChannel = el => !PLAIN_SHAPES.test(decode(textOf(el))) || [el, ...descendants(el)].some(d =>
  attrValue(d, 'aria-label')?.trim() || attrValue(d, 'aria-labelledby')?.trim() ||
  (d.tag === 'img' && attrValue(d, 'alt')?.trim()) ||
  (d.tag === 'title' && d.children.some(c => c.text?.trim())));

export function ancestors(el) {
  const out = [];
  for (let n = el.parent; n && n.type === 'element'; n = n.parent) out.push(n);
  return out;
}
