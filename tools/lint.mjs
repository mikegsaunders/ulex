#!/usr/bin/env node
/**
 * ulex-lint -- validates markup against spec/vocabulary.json.
 *
 * The central rule: any `data-ulex-*` attribute the manifest does not declare
 * is an error. That is only possible because the namespace is prefixed --
 * without a prefix a linter can validate values but never detect an invented
 * attribute, which is the most common failure mode.
 *
 * What each component must have is declared in the manifest, and checked by the
 * function of the same name in RULES below.
 *
 * Each page is checked against the core vocabulary plus the nearest
 * ulex.extend.json above it, found the way most linters find their config.
 *
 * Usage: node tools/lint.mjs [--json] [paths...]
 */
import { readFileSync, readdirSync, statSync, existsSync, realpathSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './vocabulary.mjs';
import { parse, walk, descendants, contains, attr, attrValue, hasAttr, textOf, hasNonColourChannel,
         isGlyphOnly, ancestors, lineCol, TEMPLATED } from './html.mjs';

/* Rebound per extension, so every rule below reads the vocabulary that applies
   to the page being checked: the core, plus that page's extension if any. */
let { M, P, NS, axisByAttr, known, bare, components, extensions, migrations: MIG } = load();
function use(extensionFiles) {
  ({ M, P, NS, axisByAttr, known, bare, components, extensions, migrations: MIG } = load(extensionFiles));
}

const stateForbidden = (M.state.forbiddenPatterns ?? []).map(p => new RegExp(p));
const stateAllowed = M.state.allowed ?? [];

/* ---------- matching ---------- */

const matchesSelector = (el, sel) => {
  if (sel.tag && el.tag !== sel.tag) return false;
  return sel.attrs.every(a => {
    const found = attr(el, a.name);
    if (!found) return false;
    return a.value == null || found.value === a.value;
  });
};
const componentsFor = el => components.filter(c => c.selectors.some(s => matchesSelector(el, s)));

/* ---------- did-you-mean ---------- */

function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1,
                       d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}
const nearest = (word, pool) => {
  let best = null, bestD = Infinity;
  for (const c of pool) { const d = distance(word, c); if (d < bestD) { bestD = d; best = c; } }
  return bestD <= Math.max(2, Math.ceil(word.length / 3)) ? best : null;
};

const suffix = a => a.replace(NS, '');

/**
 * Suggest a replacement for an unrecognised attribute. Compares the part
 * AFTER the namespace -- otherwise the shared `data-ulex-` prefix dominates
 * the edit distance and every guess looks equally close. Falls back to the
 * migration table of other libraries' spellings, which is where most wrong
 * spellings actually come from.
 */
function suggestAttribute(name) {
  const want = suffix(name);
  const near = nearest(want, [...known.keys()].map(suffix));
  if (near) return `Did you mean \`data-${P}-${near}\`?`;
  const migKey = nearest(want, Object.keys(MIG.attributes));
  if (migKey) {
    const to = MIG.attributes[migKey];
    return `\`${migKey}\` maps to \`${to.startsWith('data-') ? to : `data-${P}-${to}`}\`.`;
  }
  return `Valid axes: ${[...axisByAttr.keys()].join(', ')}.`;
}

/* ---------- names ---------- */

const labelledBy = el => !!attrValue(el, 'aria-labelledby')?.trim();
const ariaNamed = el => !!attrValue(el, 'aria-label')?.trim() || labelledBy(el);

/* Elements the HTML spec calls "labelable" can take their accessible name
   from an associated <label>. */
const LABELABLE = new Set(['button', 'input', 'meter', 'output', 'progress', 'select', 'textarea']);

/** The name an element gets from what is inside it, as a browser computes it. */
const contentName = el => {
  /* A label on something inside replaces that thing's own contents. */
  const part = n => {
    if (n.type === 'text') return n.text;
    if (n.type !== 'element' || attrValue(n, 'aria-hidden') === 'true') return '';
    const label = attrValue(n, 'aria-labelledby')?.trim() || attrValue(n, 'aria-label')?.trim();
    if (label) return ` ${label} `;
    if (n.tag === 'img') return ` ${attrValue(n, 'alt') ?? ''} `;
    if (['script', 'style', 'textarea'].includes(n.tag)) return '';
    return n.children.map(part).join('');
  };
  let name = el.children.map(part).join('').replace(/\s+/g, ' ').trim();
  /* A submit or reset input has a name of the browser's own; a plain
     input[type=button] has only its value. */
  if (el.tag === 'input') {
    name += attrValue(el, 'value') ?? (/^(submit|reset)$/i.test(attrValue(el, 'type')) ? 'Submit' : '');
  }
  return name.trim();
};

/* ---------- component rules ---------- */

/**
 * One check per rule id a component may declare in the manifest. Each is given
 * the element, the rule as declared and the page, and returns what is wrong: a
 * message, a list of { el, a, message, severity }, or nothing.
 *
 * A rule the linter cannot check says who does, with `by`. A rule with neither
 * a check here nor a `by` throws, so nothing can be declared and not enforced;
 * test/lint.test.mjs goes further and breaks each one to see it reported.
 */
const RULES = {
  'accessible-name': (el, rule, page) => {
    /* A bar's contents are what a browser without <progress> shows, not its name. */
    const text = ['progress', 'meter'].includes(el.tag) ? '' : contentName(el);
    if ((text && !isGlyphOnly(text)) || ariaNamed(el) || attrValue(el, 'title')?.trim()
        || page.labelled(el)) return;
    return `<${el.tag}> has no accessible name` +
      `${text ? ` -- "${text}" is a glyph, not a label` : ''}. Add text content or aria-label.`;
  },

  /* Which sources count is the component's call. Initials name an avatar; the
     links inside a <nav> do not name the nav, so a landmark declares nameFrom
     without "text". */
  'requires-name': (el, rule, page) => {
    const from = rule.nameFrom ?? ['aria-label', 'aria-labelledby', 'label', 'text'];
    const named = (from.includes('aria-label') && attrValue(el, 'aria-label')?.trim())
      || (from.includes('aria-labelledby') && labelledBy(el))
      || (from.includes('label') && page.labelled(el))
      || (from.includes('text') && textOf(el));
    if (!named) return `has no accessible name: ${rule.require}.`;
  },

  /* Without closedby a click outside does nothing, which people read as a
     fault, so the page says which it means. */
  'outside-click': el => {
    if (hasAttr(el, 'open') || ['any', 'closerequest', 'none'].includes(attrValue(el, 'closedby'))) return;
    return `does not say whether a click outside closes it. Add closedby="any", ` +
      `or closedby="closerequest" where a stray click would lose work.`;
  },

  'group-name': (el, rule) => {
    const legend = el.tag === 'fieldset' && el.children.some(k => k.tag === 'legend' && textOf(k));
    if (legend || ((attrValue(el, 'role') === 'group' || el.tag === 'fieldset') && ariaNamed(el))) return;
    return `needs ${rule.require}.`;
  },

  'no-li-wrapper': el => {
    if (el.children.some(k => ['li', 'ul', 'ol'].includes(k.tag))) {
      return `wraps its controls in a list. Put them straight inside the group.`;
    }
  },

  'anchor-needs-href': el => {
    if (el.tag === 'a' && !hasAttr(el, 'href')) {
      return `<a> without href cannot be focused or followed. Add href, or use <button>.`;
    }
  },

  /* The tone chooses the live-region role (4.1.3): a tone that looks urgent
     must not announce politely. */
  'live-role-by-tone': (el, rule) => {
    const tone = attrValue(el, M.axes.tone.attribute) ?? M.axes.tone.default;
    const want = rule.map[tone];
    const got = attrValue(el, 'role');
    if (!want || got === want) return;
    return [{ a: attr(el, 'role') ?? attr(el, M.axes.tone.attribute),
      message: got ? `tone "${tone}" needs role="${want}", but this is role="${got}".`
                   : `tone "${tone}" needs role="${want}" so it is announced.` }];
  },

  /* A bar whose meaning exists only as coloured widths is unreadable to anyone
     not looking at it. */
  'graphic-alt': el => {
    if (attrValue(el, 'role') !== 'img' || !ariaNamed(el)) {
      return `needs role="img" and a name stating the values as text.`;
    }
  },

  /* A <div> or <span> with no role is generic, and a generic element cannot
     be named: assistive technology drops the label. */
  'name-needs-role': el => {
    if (['div', 'span'].includes(el.tag) && ariaNamed(el) && !hasAttr(el, 'role')) {
      return `has a name but no role, so the name is ignored. Add role="group".`;
    }
  },

  'requires-slot': (el, rule) => {
    if (!contains(el, d => hasAttr(d, rule.slot))) return `needs a [${rule.slot}].`;
  },

  'requires-element': (el, rule) => {
    if (!el.children.some(k => k.tag === rule.element)) return `<${el.tag}> needs a <${rule.element}>.`;
  },

  /* A current position that is styled but not marked is invisible to anyone
     not looking. */
  'requires-current': (el, rule) => {
    if (!contains(el, d => attrValue(d, 'aria-current') === rule.value)) {
      return `marks no current item: ${rule.require}.`;
    }
  },

  /* Decorative by contract: a skeleton and a spinner are aria-hidden, so the
     page announces "loading" once, from the region that is busy. */
  'requires-attribute': (el, rule) => {
    if (attrValue(el, rule.attribute) === rule.value) return;
    return [{ a: attr(el, rule.attribute),
              message: `needs ${rule.attribute}="${rule.value}": ${rule.require}.` }];
  },

  /* The wiring the tabs script needs from the markup: a named tablist, and
     each tab naming a real panel. The script supplies the roving tabindex. */
  'aria-pattern': (el, rule, page) => {
    const out = [];
    const tabs = descendants(el).filter(d => attrValue(d, 'role') === 'tab');
    if (!ariaNamed(el)) out.push({ message: `[role="tablist"] needs a name.` });
    if (!tabs.length) out.push({ message: `[role="tablist"] has no [role="tab"].` });
    for (const t of tabs) {
      const panel = page.byId.get(attrValue(t, 'aria-controls'));
      if (!panel || attrValue(panel, 'role') !== 'tabpanel') {
        out.push({ el: t, message: `[role="tab"] must point at a [role="tabpanel"] with aria-controls.` });
      }
      if (!hasAttr(t, 'aria-selected')) out.push({ el: t, message: `[role="tab"] needs aria-selected.` });
    }
    return out;
  },

  'field-label': el => {
    const { control, label } = fieldParts(el);
    if (!control) return;
    if (!label) return `field has no <label>.`;
    if (!textOf(label) && !hasNonColourChannel(label)) return `<label> is empty, so the control has no name.`;
    const id = attrValue(control, 'id');
    if (!ancestors(control).includes(label) && (!id || attrValue(label, 'for') !== id)) {
      return `<label> is not associated with the control (label[for] must match the control id).`;
    }
  },

  'placeholder-as-label': el => {
    const { control, label } = fieldParts(el);
    if (control && !label && attrValue(control, 'placeholder')) return `placeholder is not a label.`;
  },

  'error-message-linked': el => {
    const { control } = fieldParts(el);
    if (control && attrValue(control, 'aria-invalid') === 'true' && !attrValue(control, 'aria-describedby')?.trim()) {
      return `aria-invalid without aria-describedby pointing at the message.`;
    }
  },

  'table-headers': el => descendants(el).filter(d => d.tag === 'th' && !hasAttr(d, 'scope')).map(th => ({
    el: th, message: `<th> has no scope. Implicit association covers simple tables, but ` +
                     `scope="col" or scope="row" is unambiguous.` })),

  'caption-or-name': el => {
    if (!el.children.some(k => k.tag === 'caption') && !ariaNamed(el)) return `<table> has no caption or aria-label.`;
  },

  'skip-link': el => {
    if (!contains(el, d => hasAttr(d, `data-${P}-skip-link`))) return `shell has no skip link to main content.`;
  },

  'targets-main': (el, rule, page) => {
    const href = attrValue(el, 'href') ?? '';
    if (TEMPLATED.test(href)) return;
    if (!/^#./.test(href)) return `needs ${rule.require}.`;
    const target = page.byId.get(href.slice(1));
    if (!target) return [{ message: `points at ${href}, which is not on this page.`, severity: page.missing }];
    if (target.tag !== 'main' && !hasAttr(target, `data-${P}-main`)) {
      return `points at a <${target.tag}>: needs ${rule.require}.`;
    }
  },
};

/* Declared on a component but checked across the page, in lintSource. */
const PAGE_RULES = new Set(['tone-second-channel', 'nav-name-when-multiple', 'nav-current']);

const fieldParts = el => {
  const inside = descendants(el);
  return {
    control: inside.find(d => ['input', 'select', 'textarea'].includes(d.tag) && attrValue(d, 'type') !== 'hidden'),
    label: inside.find(d => d.tag === 'label'),
  };
};

/* Attributes whose value is the id of another element, or a list of them. */
export const REFERENCES = ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-errormessage',
  'popovertarget', 'commandfor', 'list'];

/* ---------- a page ---------- */

/** Lint one page's source against the core vocabulary plus any extensions. */
export function lintSource(src, { file = '', extensionFiles = [] } = {}) {
  use(extensionFiles);
  const tree = parse(src);
  const all = descendants(tree);
  const out = [];
  const add = (el, a, severity, rule, message, sc) =>
    out.push({ file, ...lineCol(src, (a ?? el).index), severity, rule, message, sc });

  const byId = new Map();
  for (const el of all) {
    const id = attrValue(el, 'id');
    if (id && !byId.has(id)) byId.set(id, el);
  }
  const labelledIds = new Set(all.filter(el => el.tag === 'label').map(el => attrValue(el, 'for')));

  /* In a fragment or a template, what an attribute points at may be in another
     file, and two branches may share an id. There these are warnings. */
  const whole = all.some(el => el.tag === 'html') && !/\{%|<\?|<%/.test(src);
  if (tree.unfinished != null) {
    add({ index: tree.unfinished }, null, 'error', 'unfinished-tag',
      `this tag never ends, so nothing after it was checked. Look for a missing quote or ">".`);
  }
  const page = {
    byId,
    missing: whole ? 'error' : 'warn',
    labelled: el => LABELABLE.has(el.tag)
      && (labelledIds.has(attrValue(el, 'id') ?? NaN) || ancestors(el).some(a => a.tag === 'label')),
  };

  const seenIds = new Set();
  for (const el of all) {
    const mine = componentsFor(el);
    const supported = new Set(mine.flatMap(c => c.spec.axes ?? []));

    if (el.slash) {
      add(el, null, 'error', 'self-closing',
        `<${el.tag} /> does not close itself in HTML: what follows ends up inside it. Write <${el.tag}></${el.tag}>.`);
    }

    /* A control needs a name wherever it is; inside a field, the field's own
       rule says so. */
    if ((['select', 'textarea'].includes(el.tag) ||
         (el.tag === 'input' && !/^(hidden|submit|reset|button|image)$/i.test(attrValue(el, 'type') ?? '')))
        && !ariaNamed(el) && !attrValue(el, 'title')?.trim() && !page.labelled(el)
        && ![el, ...ancestors(el)].some(a => hasAttr(a, `data-${P}-field`))) {
      add(el, null, 'error', 'control-name',
        `<${el.tag}> has no label. Put it in a [data-${P}-field] with a <label>, or give it an aria-label` +
        `${attrValue(el, 'placeholder') ? '; a placeholder is not a label' : ''}.`, '4.1.2');
    }

    /* The same attribute twice: the browser keeps the first and says nothing.
       A template may choose between two, so those are left alone. */
    if (!el.attrs.some(a => TEMPLATED.test(a.name))) {
      el.attrs.forEach((a, i) => {
        const first = el.attrs.findIndex(b => b.name === a.name);
        if (first < i) {
          add(el, a, 'error', 'duplicate-attribute',
            `\`${a.name}\` is set twice. The browser keeps only the first` +
            `${el.attrs[first].value == null ? '' : `, "${el.attrs[first].value}"`}.`);
        }
      });
    }

    const id = attr(el, 'id');
    if (id?.value && !TEMPLATED.test(id.value) && !ancestors(el).some(a => a.tag === 'template')) {
      if (seenIds.has(id.value)) {
        add(el, id, page.missing, 'duplicate-id',
          `id="${id.value}" is already used on this page, so anything pointing at it finds only the first.`);
      }
      seenIds.add(id.value);
    }

    for (const name of REFERENCES) {
      const ref = attr(el, name);
      if (!ref?.value || TEMPLATED.test(ref.value)) continue;
      for (const target of ref.value.split(/\s+/).filter(t => t && !byId.has(t))) {
        add(el, ref, page.missing, 'missing-reference',
          `\`${name}\` points at "${target}", and nothing on this page has that id.`, '1.3.1');
      }
    }

    for (const a of el.attrs) {
      if (!NS.test(a.name)) continue;

      if (stateForbidden.some(re => re.test(a.name))) {
        add(el, a, 'error', 'invented-state',
          `\`${a.name}\` invents a state. Use the platform: ${stateAllowed.join(', ')}.`);
        continue;
      }

      if (!known.has(a.name)) {
        const ext = extensions.find(x => a.name.startsWith(`data-${x.prefix}-`));
        add(el, a, 'error', 'unknown-attribute', ext
          ? `\`${a.name}\` is not declared in ${relative(process.cwd(), ext.file)}. ` +
            `Declare it there as a component or slot.`
          : `\`${a.name}\` is not in the vocabulary. ` + suggestAttribute(a.name));
        continue;
      }

      const allowed = known.get(a.name);
      if (TEMPLATED.test(a.value ?? '')) {
        /* Its value is not known until the page is rendered. */
      } else if (allowed && !a.value && !bare.has(a.name)) {
        add(el, a, 'error', 'unknown-value', `\`${a.name}\` needs a value: ${allowed.join(', ')}.`);
        continue;
      } else if (!allowed && a.value && a.name.startsWith(`data-${P}-`) && !M.freeText.includes(a.name)) {
        add(el, a, 'error', 'unknown-value', `\`${a.name}\` takes no value, so "${a.value}" does nothing.` +
          `${M.axes.tone.values.includes(a.value) ? ` Did you mean ${M.axes.tone.attribute}="${a.value}"?` : ''}`);
        continue;
      } else if (allowed && a.value && !allowed.includes(a.value)) {
        const guess = nearest(a.value, allowed);
        add(el, a, 'error', 'unknown-value',
          `\`${a.value}\` is not a valid ${a.name}. Allowed: ${allowed.join(', ')}.` +
          (guess ? ` Did you mean \`${guess}\`?` : ''));
        continue;
      }

      /* A page-wide attribute on something inside the page. */
      const htmlOnly = M.htmlOnly?.[a.name];
      if (htmlOnly && el.tag !== 'html') {
        add(el, a, 'error', 'html-only', `\`${a.name}\` works only on <html>: ${htmlOnly}.`);
        continue;
      }

      const axis = axisByAttr.get(a.name);
      if (axis) {
        if (!mine.length) {
          add(el, a, 'error', 'axis-on-unknown-component',
            `\`${a.name}\` on <${el.tag}>, which is not a ulex component. ` +
            `Add the component attribute, or remove the axis.`);
        } else if (!supported.has(axis.name)) {
          add(el, a, 'error', 'axis-unsupported',
            `${mine.map(c => c.name).join('/')} does not support \`${axis.name}\`. ` +
            `Supported here: ${[...supported].join(', ') || 'none'}.`);
        }
      }
    }

    /* Tone must never be the only channel (1.4.1).
       Children of role="img" are presentational: the graphic's accessible name
       replaces its whole subtree, so a bar segment needs no text of its own.
       An element hidden from assistive technology carries no information by
       construction, a decorative spinner being the case in point; its meaning
       lives in the text beside it either way. A <label for> names an element
       as aria-label would, so it is the same second channel. */
    const toneAttr = attr(el, M.axes.tone.attribute);
    if (toneAttr && M.axes.tone.requiresSecondChannel) {
      const up = ancestors(el);
      const inNamedGraphic = up.some(a => attrValue(a, 'role') === 'img' && ariaNamed(a));
      const decorative = [el, ...up].some(a => attrValue(a, 'aria-hidden') === 'true');
      if (!inNamedGraphic && !decorative && !hasNonColourChannel(el) && !page.labelled(el)
          && !(el.tag === 'input' && contentName(el))) {
        add(el, toneAttr, 'error', 'tone-second-channel',
          `carries a tone but no text, aria-label or other non-colour channel.`, '1.4.1');
      }
    }

    /* What each component declares about itself. */
    for (const c of mine) {
      for (const rule of c.spec.a11y?.rules ?? []) {
        if (rule.by || PAGE_RULES.has(rule.id)) continue;
        if (!RULES[rule.id]) {
          throw new Error(`${c.name} declares the rule "${rule.id}", which the linter has no check for. ` +
            `Rules it knows: ${Object.keys(RULES).join(', ')}.`);
        }
        const found = RULES[rule.id](el, rule, page) ?? [];
        for (const f of typeof found === 'string' ? [{ message: found }] : found) {
          add(f.el ?? el, f.a, f.severity ?? rule.severity ?? 'error', rule.id, `${c.name}: ${f.message}`, rule.sc);
        }
      }
    }

    /* ulex styles no class, so a class in the markup is either inert or relying
       on CSS the vocabulary cannot see. The one exception is language-* on
       <code>, the HTML specification's convention for naming a code block's
       language. */
    const cls = (attrValue(el, 'class') ?? '').split(/\s+/).filter(Boolean);
    const stray = el.tag === 'code' ? cls.filter(c => !/^lang(uage)?-/.test(c)) : cls;
    if (stray.length) {
      const hints = stray.filter(c => c in MIG.classes).map(c => `"${c}" -> ${MIG.classes[c]}`);
      add(el, attr(el, 'class'), 'error', 'class-attribute',
        `ulex markup uses no classes (${stray.map(c => `"${c}"`).join(', ')}). ` +
        (hints.length ? `Use ${hints.join('; ')}. ` : '') +
        `For something the vocabulary lacks, declare an extension component in ulex.extend.json.`);
    }

    /* Page CSS would restyle the library where no check can see it; extension
       CSS lives in the files an extension declares. */
    if (el.tag === 'style') {
      add(el, null, 'error', 'style-element',
        `a <style> block in the page bypasses the build's checks. ` +
        `Move it to a stylesheet declared by an extension in ulex.extend.json.`);
    }

    /* [title] pressed into service as a tooltip. */
    if (hasAttr(el, 'title') && ['button', 'a', 'summary'].includes(el.tag) && textOf(el)) {
      add(el, attr(el, 'title'), 'warn', 'title-as-tooltip',
        `[title] is not a tooltip -- it is not dismissible or hoverable. ` +
        `Use data-${P}-tooltip.`, '1.4.13');
    }

    /* Inline style may set only a component's declared inputs. Everything that
       looks different comes from an axis or a component. */
    const style = attr(el, 'style');
    if (style && !TEMPLATED.test(style.value ?? '')) {
      const inputs = new Set(mine.flatMap(c => Object.keys(c.spec.inputs ?? {})));
      const decls = (style.value ?? '').split(';').map(d => d.trim()).filter(Boolean);
      const bad = decls.map(d => d.split(':')[0].trim()).filter(prop => !inputs.has(prop));
      if (bad.length) {
        add(el, style, 'error', 'inline-style',
          `\`style\` sets ${bad.map(b => `\`${b}\``).join(', ')}, which ` +
          (inputs.size
            ? `${mine.map(c => c.name).join('/')} does not take. Its inputs: ${[...inputs].join(', ')}.`
            : mine.length
              ? `${mine.map(c => c.name).join('/')} takes no inputs. Use its axes instead.`
              : `is not a component input. Use an axis or a component; style may set only declared inputs.`));
      }
    }
  }

  const navs = all.filter(el => el.tag === 'nav');
  if (navs.length > 1) {
    for (const n of navs.filter(n => !ariaNamed(n))) {
      add(n, null, 'error', 'nav-name-when-multiple',
        `${navs.length} <nav> elements: each needs aria-label.`, '1.3.1');
    }
  }

  /* A <nav> that is a declared component states its own contract: breadcrumb
     and navTree require a current item, a pager has none to mark, and a toc's
     is set at runtime by the scroll-spy. So this applies only to plain navs.
     The marker counts on any element: the best pagination markup makes the
     current page a <span> rather than a link to the page you are on. */
  for (const n of navs.filter(n => !componentsFor(n).length)) {
    const inside = descendants(n);
    if (inside.filter(d => d.tag === 'a' && hasAttr(d, 'href')).length > 1
        && !inside.some(d => hasAttr(d, 'aria-current'))) {
      add(n, null, 'warn', 'nav-current', `no link marks the current page with aria-current="page".`);
    }
  }

  /* Blocks that touch. Main adds no space between its children; the space
     comes from a stack, or from the margins headings and paragraphs carry. Two
     adjacent children with neither sit flush, which reads as a layout bug. */
  const SPACED = [`data-${P}-admonition`, `data-${P}-code`];
  const ownMargin = el => /^h[1-6]$/.test(el.tag) || SPACED.some(n => hasAttr(el, n));
  const unrendered = el => ['script', 'template', 'style', 'dialog'].includes(el.tag) ||
    hasAttr(el, 'popover') || hasAttr(el, 'hidden') || hasAttr(el, `data-${P}-skip-link`);
  const describe = el => `<${el.tag}${el.attrs.filter(a => a.name.startsWith(`data-${P}-`))
    .slice(0, 1).map(a => ` ${a.name}${a.value ? `="${a.value}"` : ''}`).join('')}>`;
  for (const m of all.filter(el => hasAttr(el, `data-${P}-main`))) {
    const kids = m.children.filter(c => c.type === 'element' && !unrendered(c));
    for (let i = 1; i < kids.length; i++) {
      const [a, b] = [kids[i - 1], kids[i]];
      const spaced = ownMargin(a) || ownMargin(b) || a.tag === 'p' ||
        (a.tag === 'details' && b.tag === 'details');
      if (!spaced) {
        add(b, null, 'warn', 'unspaced-blocks',
          `${describe(b)} sits flush against the ${describe(a)} before it: main adds no ` +
          `space between its children. Wrap them in a [data-${P}-stack].`);
      }
    }
  }

  return out.sort((a, b) => a.line - b.line || a.col - b.col);
}

/* ---------- run ---------- */

const USAGE = 'usage: ulex lint [--json] [files or folders...]   (the current folder if none are named)';

/* Exits 0 for clean, 1 for errors in the markup, 2 when it could not check what
   it was asked to: a run that looked at nothing must not read as a pass. */
function main(argv) {
  const asJson = argv.includes('--json');
  if (argv.includes('--help')) { console.log(USAGE); return 0; }
  const stop = message => { console.error(message); return 2; };
  const unknown = argv.find(a => a.startsWith('-') && a !== '--json');
  if (unknown) return stop(`${unknown}: no such option\n${USAGE}`);

  /* In a folder, the pages. A template named outright is read too; a script is
     not HTML until it has been rendered. */
  const PAGE = /\.x?html?$/i;
  const TEMPLATE = /\.(php|erb|ejs|njk|liquid|twig|hbs|mustache|j2|jinja2?|tmpl|gohtml)$/i;
  const under = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.name === 'node_modules' || e.name.startsWith('.')) return [];
    const p = join(dir, e.name);
    return e.isDirectory() ? under(p) : e.isFile() && PAGE.test(e.name) ? [p] : [];
  });
  const targets = [];
  for (const p of argv.filter(a => a !== '--json').concat(argv.some(a => a !== '--json') ? [] : ['.'])) {
    const st = statSync(p, { throwIfNoEntry: false });
    if (!st) return stop(`${p}: no such file or folder`);
    if (st.isDirectory()) targets.push(...under(p));
    else if (PAGE.test(p) || TEMPLATE.test(p)) targets.push(p);
    else return stop(`${p}: not HTML. Lint the page it renders.`);
  }
  if (!targets.length) return stop('No .html files there, so nothing was checked.');

  /* The nearest ulex.extend.json at or above a file, if any. */
  const extensionFor = file => {
    let dir = dirname(resolve(file));
    for (;;) {
      const f = join(dir, 'ulex.extend.json');
      if (existsSync(f)) return f;
      const up = dirname(dir);
      if (up === dir) return null;
      dir = up;
    }
  };
  let findings;
  try {
    findings = targets.flatMap(file => {
      const ext = extensionFor(file);
      return lintSource(readFileSync(file, 'utf8'), { file, extensionFiles: ext ? [ext] : [] });
    });
  } catch (e) { return stop(e.message); }
  const errors = findings.filter(f => f.severity === 'error').length;
  const warns = findings.length - errors;

  if (asJson) {
    console.log(JSON.stringify({ files: targets.length, errors, warns, findings }, null, 2));
  } else {
    let last = '';
    for (const f of findings) {
      if (f.file !== last) { console.log(`\n${relative(process.cwd(), f.file)}`); last = f.file; }
      const tag = f.severity === 'error' ? 'error' : 'warn ';
      console.log(`  ${String(f.line).padStart(4)}:${String(f.col).padEnd(3)} ${tag}  ` +
                  `${f.rule}${f.sc ? ` [${f.sc}]` : ''}\n         ${f.message}`);
    }
    console.log(`\n${targets.length} file(s), ${errors} error(s), ${warns} warning(s)`);
    if (!findings.length) console.log('clean');
  }
  return errors ? 1 : 0;
}

/* Run as a command, and also when reached through a symlink in node_modules/.bin. */
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  /* Not process.exit, which cuts off output still on its way down a pipe. */
  process.exitCode = main(process.argv.slice(2));
}
