/**
 * The linter's rules over a page in a browser, so they see what a framework or
 * a template finally produced. tools/gen-check.mjs builds this, with the rules
 * and the vocabulary, into dist/ulex-check.js.
 */
import { checkExtension, derive } from './derive.mjs';
import { check } from './rules.mjs';

/* Where ulex.js puts a menu and a tooltip, which is not the author's style. */
const PLACED = '[popover][role="menu"], [data-ulex-tooltip-bubble]';

function attrsOf(node) {
  const attrs = [...node.attributes].map(a => ({ name: a.name.toLowerCase(), value: a.value }));
  if (!node.matches(PLACED)) return attrs;
  return attrs.map(a => (a.name !== 'style' ? a
    : { ...a, value: a.value.split(';').filter(d => !/^\s*(top|left)\s*:/.test(d)).join(';') }));
}

function treeOf(node, parent, order) {
  const el = { type: 'element', tag: node.localName.toLowerCase(), attrs: attrsOf(node),
               children: [], parent, node, index: order.next++ };
  for (const c of node.childNodes) {
    if (c.nodeType === 1) {
      /* Development servers and CSS-in-JS put every stylesheet here as a
         <style>, so one in <head> says nothing about the author. */
      if (c.localName === 'style' && node.localName === 'head') continue;
      el.children.push(treeOf(c, el, order));
    } else if (c.nodeType === 3 && el.tag !== 'noscript') {
      /* The rules read source, where an ampersand is written this way. */
      el.children.push({ type: 'text', text: c.data.replace(/&/g, '&amp;'), parent: el });
    }
  }
  return el;
}

/** A selector for the element, to find it from a report. */
function where(node) {
  const path = [];
  for (let n = node; n?.nodeType === 1; n = n.parentNode) {
    if (/^[A-Za-z][\w-]*$/.test(n.id) && n.ownerDocument.getElementById(n.id) === n) { path.unshift(`#${n.id}`); break; }
    const same = [...(n.parentNode?.children ?? [])].filter(s => s.localName === n.localName);
    path.unshift(n.localName + (same.length > 1 ? `:nth-of-type(${same.indexOf(n) + 1})` : ''));
  }
  return path.join(' > ');
}

/**
 * ulex.check(root, { extensions }) -> what is wrong, in page order: a list of
 * { element, where, severity, rule, message, sc }.
 *
 * `root` is the page, or an element to report on alone. The rest of the page is
 * still read, since a label or a target may be elsewhere in it. `extensions` are
 * the contents of any ulex.extend.json files.
 */
export function live(M, root = document, { extensions = [] } = {}) {
  const page = root.nodeType === 9 ? root : root.ownerDocument;
  const top = page.contains(root) ? page.documentElement : root;
  const vocabulary = derive(M, extensions.map(x => {
    const label = `the "${x.prefix}" extension`;
    return { ...checkExtension(x, M, label), label };
  }));
  const tree = { type: 'root', tag: '#root', attrs: [], children: [], parent: null };
  const order = { next: 0 };
  tree.children = (top.nodeType === 1 ? [top] : [...top.children]).map(n => treeOf(n, tree, order));
  return check(tree, vocabulary, { whole: top === page.documentElement })
    .filter(f => root.contains(f.el.node))
    .sort((a, b) => a.el.index - b.el.index)
    .map(({ el, a, ...f }) => ({ element: el.node, where: where(el.node), ...f }));
}
