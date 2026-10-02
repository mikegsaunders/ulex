#!/usr/bin/env node
/**
 * ulex-lint -- validates markup against spec/vocabulary.json.
 *
 * The central rule: any `data-ulex-*` attribute the manifest does not declare
 * is an error. That is only possible because the namespace is prefixed --
 * without a prefix a linter can validate values but never detect an invented
 * attribute, which is the most common failure mode.
 *
 * Every rule below is derived from the manifest. Nothing about the vocabulary
 * is hardcoded here, so the two cannot drift.
 *
 * Each page is checked against the core vocabulary plus the nearest
 * ulex.extend.json above it, found the way most linters find their config.
 *
 * Usage: node tools/lint.mjs [--level=aa|aaa] [--json] [paths...]
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { load } from './vocabulary.mjs';
import { parse, walk, attr, attrValue, hasAttr, textOf, hasNonColourChannel, isGlyphOnly,
         ancestors } from './html.mjs';

const argv = process.argv.slice(2);
const level = (argv.find(a => a.startsWith('--level=')) ?? '--level=aa').split('=')[1];
const asJson = argv.includes('--json');
const paths = argv.filter(a => !a.startsWith('--'));

/* Rebound per extension, so every rule below reads the vocabulary that applies
   to the page being checked: the core, plus that page's extension if any. */
let { ROOT, M, P, NS, axisByAttr, known, components, extensions, migrations: MIG } = load();
function use(extensionFiles) {
  ({ ROOT, M, P, NS, axisByAttr, known, components, extensions, migrations: MIG } = load(extensionFiles));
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

/* ---------- rules ---------- */

function lintFile(file) {
  const src = readFileSync(file, 'utf8');
  const tree = parse(src);
  const out = [];
  const at = (el, a) => ({ line: a?.line ?? el.line, col: a?.col ?? el.col });
  const add = (el, a, severity, rule, message, sc) =>
    out.push({ file, ...at(el, a), severity, rule, message, sc });

  const navs = [];
  const shells = [];
  const mains = [];

  /* Elements the HTML spec calls "labelable" can take their accessible name
     from an associated <label>, so the name check must look for one before
     declaring the element unnamed. */
  const LABELABLE = new Set(['button', 'input', 'meter', 'output', 'progress',
                             'select', 'textarea']);
  const byId = new Map();
  walk(tree, el => { const id = attrValue(el, 'id'); if (id) byId.set(id, el); });
  const labelledIds = new Set();
  walk(tree, el => {
    if (el.tag !== 'label') return;
    const f = attrValue(el, 'for');
    if (f) labelledIds.add(f);
  });
  const hasAssociatedLabel = el => {
    if (!LABELABLE.has(el.tag)) return false;
    const id = attrValue(el, 'id');
    if (id && labelledIds.has(id)) return true;
    return ancestors(el).some(a => a.tag === 'label');
  };

  walk(tree, el => {
    if (el.tag === 'nav') navs.push(el);
    if (hasAttr(el, `data-${P}-shell`)) shells.push(el);
    if (hasAttr(el, `data-${P}-main`)) mains.push(el);

    const mine = componentsFor(el);
    const supported = new Set(mine.flatMap(c => c.spec.axes ?? []));

    for (const a of el.attrs) {
      if (!NS.test(a.name)) continue;

      /* R4 -- invented state */
      if (stateForbidden.some(re => re.test(a.name))) {
        add(el, a, 'error', 'invented-state',
          `\`${a.name}\` invents a state. Use the platform: ${stateAllowed.join(', ')}.`);
        continue;
      }

      /* R1 -- unknown attribute in a declared namespace */
      if (!known.has(a.name)) {
        const ext = extensions.find(x => a.name.startsWith(`data-${x.prefix}-`));
        add(el, a, 'error', 'unknown-attribute', ext
          ? `\`${a.name}\` is not declared in ${relative(process.cwd(), ext.file)}. ` +
            `Declare it there as a component or slot.`
          : `\`${a.name}\` is not in the vocabulary. ` + suggestAttribute(a.name));
        continue;
      }

      /* R2 -- unknown value for a known attribute */
      const allowed = known.get(a.name);
      if (allowed && a.value != null && !allowed.includes(a.value)) {
        const renamed = MIG.values?.[a.name]?.[a.value];
        if (renamed) {
          add(el, a, 'error', 'unknown-value',
            `\`${a.value}\` was renamed. Use ${a.name}="${renamed}".`);
          continue;
        }
        const guess = nearest(a.value, allowed);
        add(el, a, 'error', 'unknown-value',
          `\`${a.value}\` is not a valid ${a.name}. Allowed: ${allowed.join(', ')}.` +
          (guess ? ` Did you mean \`${guess}\`?` : ''));
        continue;
      }

      /* R3 -- axis not supported by this component */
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

    /* R5 -- tone must never be the only channel (1.4.1).
       Children of role="img" are presentational: the graphic's accessible name
       replaces its whole subtree, so a bar segment needs no text of its own --
       text there would never be announced. */
    const toneAttr = attr(el, M.axes.tone.attribute);
    const insideNamedGraphic = ancestors(el).some(a =>
      attrValue(a, 'role') === 'img' &&
      (attrValue(a, 'aria-label')?.trim() || hasAttr(a, 'aria-labelledby')));
    /* An element hidden from assistive technology carries no information by
       construction -- a decorative spinner is the case in point. Its colour
       cannot be the only channel for something it never conveys, and the
       meaning has to live in the text beside it either way. */
    const decorative = attrValue(el, 'aria-hidden') === 'true'
      || ancestors(el).some(a => attrValue(a, 'aria-hidden') === 'true');
    if (toneAttr && M.axes.tone.requiresSecondChannel
        && !insideNamedGraphic && !decorative && !hasNonColourChannel(el)
        /* A <label for> gives the same accessible name aria-label would, so it
           is the same second channel: a danger-toned progress labelled
           "Failed imports" says what it is in words. */
        && !hasAssociatedLabel(el)) {
      add(el, toneAttr, 'error', 'tone-second-channel',
        `carries a tone but no text, aria-label or other non-colour channel.`, '1.4.1');
    }

    /* R5b -- the tone chooses the live-region role (4.1.3). Driven by the
       manifest's map, so the pairing is declared once and enforced here: a
       tone that looks urgent must not announce politely. */
    for (const c of mine) {
      const rule = (c.spec.a11y?.rules ?? []).find(r => r.id === 'live-role-by-tone');
      if (!rule?.map) continue;
      const tone = attrValue(el, M.axes.tone.attribute) ?? M.axes.tone.default;
      const want = rule.map[tone];
      const got = attrValue(el, 'role');
      if (want && got !== want) {
        add(el, attr(el, 'role') ?? toneAttr, rule.severity ?? 'error', 'live-role-by-tone',
          got ? `tone "${tone}" needs role="${want}", but this is role="${got}".`
              : `tone "${tone}" needs role="${want}" so it is announced.`, rule.sc);
      }
    }

    /* R5c -- a graphic needs a text equivalent (1.1.1). A bar whose meaning
       exists only as coloured widths is unreadable to anyone not looking at
       it, and its segments are told apart by colour alone. */
    for (const c of mine) {
      const rule = (c.spec.a11y?.rules ?? []).find(r => r.id === 'graphic-alt');
      if (!rule) continue;
      const named = attrValue(el, 'aria-label')?.trim() || hasAttr(el, 'aria-labelledby');
      if (attrValue(el, 'role') !== 'img' || !named) {
        add(el, null, rule.severity ?? 'error', 'graphic-alt',
          `${c.name} needs role="img" and a name stating the values as text.`, rule.sc);
      }
    }

    /* R5d -- a slot the component cannot mean anything without. */
    for (const c of mine) {
      for (const rule of (c.spec.a11y?.rules ?? []).filter(r => r.id === 'requires-slot')) {
        let found = false;
        walk(el, d => { if (hasAttr(d, rule.slot)) found = true; });
        if (!found) {
          add(el, null, rule.severity ?? 'error', 'requires-slot',
            `${c.name} needs a [${rule.slot}].`, rule.sc);
        }
      }
    }

    /* R5e -- a child element the component cannot work without. */
    for (const c of mine) {
      for (const rule of (c.spec.a11y?.rules ?? []).filter(r => r.id === 'requires-element')) {
        const found = el.children.some(k => k.type === 'element' && k.tag === rule.element);
        if (!found) {
          add(el, null, rule.severity ?? 'error', 'requires-element',
            `<${el.tag}> needs a <${rule.element}>.`, rule.sc);
        }
      }
    }

    /* R5g -- the component must carry an accessible name.
       Declarative, so a component says in the manifest that it needs naming
       and this decides how: text content, aria-label, aria-labelledby, or a
       <label> for the elements the HTML spec calls labelable. */
    for (const c of mine) {
      for (const rule of (c.spec.a11y?.rules ?? []).filter(r => r.id === 'requires-name')) {
        /* Which sources count is the component's call, not this rule's.
           Initials name an avatar; the links inside a <nav> do not name the
           nav, so a landmark declares nameFrom without "text". */
        const from = rule.nameFrom ?? ['aria-label', 'aria-labelledby', 'label', 'text'];
        const named =
          (from.includes('aria-label') && attrValue(el, 'aria-label')?.trim())
          || (from.includes('aria-labelledby') && hasAttr(el, 'aria-labelledby'))
          || (from.includes('label') && hasAssociatedLabel(el))
          || (from.includes('text') && textOf(el).trim());
        if (!named) {
          add(el, null, rule.severity ?? 'error', 'requires-name',
            `${c.name} has no accessible name: ${rule.require}.`, rule.sc);
        }
      }
    }

    /* R5h -- a navigation set must say which item you are on.
       A breadcrumb or pager whose current position is styled but not marked
       is a 4.1.2 failure: the highlight is invisible to anyone not looking. */
    for (const c of mine) {
      for (const rule of (c.spec.a11y?.rules ?? []).filter(r => r.id === 'requires-current')) {
        let found = false;
        walk(el, d => { if (attrValue(d, 'aria-current') === rule.value) found = true; });
        if (!found) {
          add(el, null, rule.severity ?? 'error', 'requires-current',
            `${c.name} marks no current item: ${rule.require}.`, rule.sc);
        }
      }
    }

    /* R5i -- a plain attribute the component is not correct without.
       Both users of this are decorative-by-contract: a skeleton and a spinner
       must be aria-hidden, so the page announces "loading" once from the
       region that is busy rather than once per placeholder. */
    for (const c of mine) {
      for (const rule of (c.spec.a11y?.rules ?? []).filter(r => r.id === 'requires-attribute')) {
        if (attrValue(el, rule.attribute) !== rule.value) {
          add(el, attr(el, rule.attribute), rule.severity ?? 'error', 'requires-attribute',
            `${c.name} needs ${rule.attribute}="${rule.value}": ${rule.require}.`, rule.sc);
        }
      }
    }

    /* R5f -- the tabs ARIA pattern. Roving tabindex cannot be checked
       statically (the script sets it), so this checks the wiring the markup
       must supply: a named tablist, and each tab naming a real panel with
       aria-controls -- which is also how the script finds the panels. */
    for (const c of mine) {
      const rule = (c.spec.a11y?.rules ?? []).find(r => r.id === 'aria-pattern');
      if (!rule) continue;
      const tabs = [];
      walk(el, d => { if (attrValue(d, 'role') === 'tab') tabs.push(d); });
      if (!attrValue(el, 'aria-label')?.trim() && !hasAttr(el, 'aria-labelledby')) {
        add(el, null, rule.severity ?? 'error', 'aria-pattern',
          `[role="tablist"] needs a name.`, rule.sc);
      }
      if (!tabs.length) {
        add(el, null, rule.severity ?? 'error', 'aria-pattern',
          `[role="tablist"] has no [role="tab"].`, rule.sc);
      }
      for (const t of tabs) {
        const target = byId.get(attrValue(t, 'aria-controls'));
        if (!target || attrValue(target, 'role') !== 'tabpanel') {
          add(t, null, rule.severity ?? 'error', 'aria-pattern',
            `[role="tab"] must point at a [role="tabpanel"] with aria-controls.`, rule.sc);
        }
        if (!hasAttr(t, 'aria-selected')) {
          add(t, null, rule.severity ?? 'error', 'aria-pattern',
            `[role="tab"] needs aria-selected.`, rule.sc);
        }
      }
    }

    /* R6 -- accessible name where the manifest requires one */
    const needsName = mine.filter(c => c.spec.a11y?.requiresAccessibleName);
    if (needsName.length) {
      const text = textOf(el);
      /* A lone glyph or emoji is the icon-only case, not a name. */
      const named = (text && !isGlyphOnly(text)) || attrValue(el, 'aria-label')?.trim()
        || hasAttr(el, 'aria-labelledby') || hasAttr(el, 'title')
        || hasAssociatedLabel(el);
      if (!named) {
        add(el, null, 'error', 'missing-accessible-name',
          `<${el.tag}> (${needsName.map(c => c.name).join('/')}) has no accessible name` +
          `${text ? ` -- "${text}" is a glyph, not a label` : ''}. Add text content or aria-label.`,
          '4.1.2');
      }
    }
    if (el.tag === 'dialog' && !attrValue(el, 'aria-label')?.trim() && !hasAttr(el, 'aria-labelledby')) {
      add(el, null, 'error', 'missing-accessible-name',
        `<dialog> needs aria-label or aria-labelledby.`, '4.1.2');
    }

    /* R7 -- field label association (3.3.2) */
    if (hasAttr(el, `data-${P}-field`)) {
      let control = null, label = null, placeholderOnly = false;
      walk(el, d => {
        if (['input', 'select', 'textarea'].includes(d.tag) &&
            attrValue(d, 'type') !== 'hidden') control ??= d;
        if (d.tag === 'label') label ??= d;
      });
      if (control) {
        const id = attrValue(control, 'id');
        const forAttr = label ? attrValue(label, 'for') : null;
        const wrapped = label && label.children.some(c => c === control);
        if (!label) {
          add(el, null, 'error', 'field-label', `field has no <label>.`, '3.3.2');
          placeholderOnly = !!attrValue(control, 'placeholder');
        } else if (!wrapped && (!forAttr || !id || forAttr !== id)) {
          add(el, null, 'error', 'field-label',
            `<label> is not associated with the control (label[for] must match the control id).`, '3.3.2');
        }
        if (placeholderOnly) {
          add(el, null, 'error', 'placeholder-as-label',
            `placeholder is not a label.`, '3.3.2');
        }
        if (attrValue(control, 'aria-invalid') === 'true' && !hasAttr(control, 'aria-describedby')) {
          add(el, null, 'error', 'error-message-linked',
            `aria-invalid without aria-describedby pointing at the message.`, '3.3.1');
        }
      }
    }

    /* R10 -- classes. ulex styles no class, so a class in the markup is either
       inert or relying on CSS the vocabulary cannot see. The one exception is
       language-* on <code>, the HTML specification's convention for naming a
       code block's language. Something the vocabulary lacks is added as an
       extension component, with attributes in the extension's own prefix. */
    const cls = (attrValue(el, 'class') ?? '').split(/\s+/).filter(Boolean);
    const stray = el.tag === 'code' ? cls.filter(c => !/^lang(uage)?-/.test(c)) : cls;
    if (stray.length) {
      const hints = stray.filter(c => c in MIG.classes).map(c => `"${c}" -> ${MIG.classes[c]}`);
      add(el, attr(el, 'class'), 'error', 'class-attribute',
        `ulex markup uses no classes (${stray.map(c => `"${c}"`).join(', ')}). ` +
        (hints.length ? `Use ${hints.join('; ')}. ` : '') +
        `For something the vocabulary lacks, declare an extension component in ulex.extend.json.`);
    }

    /* R14 -- <style> in a page. Page CSS would restyle the library where no
       check can see it; extension CSS lives in the files an extension
       declares, where the build holds it to tokens and its own attributes. */
    if (el.tag === 'style') {
      add(el, null, 'error', 'style-element',
        `a <style> block in the page bypasses the build's checks. ` +
        `Move it to a stylesheet declared by an extension in ulex.extend.json.`);
    }

    /* R11 -- [title] pressed into service as a tooltip (1.4.13) */
    if (hasAttr(el, 'title') && ['button', 'a', 'summary'].includes(el.tag) && textOf(el)) {
      add(el, attr(el, 'title'), 'warn', 'title-as-tooltip',
        `[title] is not a tooltip -- it is not dismissible or hoverable. ` +
        `Use data-${P}-tooltip.`, '1.4.13');
    }

    /* R13 -- inline style may set only a component's declared inputs.
       Everything that looks different comes from an axis or a component; a
       per-element value that cannot be an axis (a bar segment's share) is
       declared in the manifest as an input, which is what makes it explicit.
       This also covers what the old prose-justified rule caught, and more. */
    const style = attr(el, 'style');
    if (style) {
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
  });

  /* Table rules, from the manifest's declared severities. */
  const tableRules = M.components.table?.a11y?.rules ?? [];
  walk(tree, el => {
    if (el.tag !== 'table') return;
    const headers = tableRules.find(r => r.id === 'table-headers');
    if (headers) {
      walk(el, d => {
        if (d.tag === 'th' && !hasAttr(d, 'scope')) {
          add(d, null, headers.severity ?? 'warn', 'table-headers',
            `<th> has no scope. Implicit association covers simple tables, but ` +
            `scope="col" or scope="row" is unambiguous.`, headers.sc);
        }
      });
    }
    const naming = tableRules.find(r => r.id === 'caption-or-name');
    if (naming) {
      const hasCaption = el.children.some(c => c.type === 'element' && c.tag === 'caption');
      if (!hasCaption && !attrValue(el, 'aria-label')?.trim() && !hasAttr(el, 'aria-labelledby')) {
        add(el, null, naming.severity ?? 'warn', 'caption-or-name',
          `<table> has no caption or aria-label.`, naming.sc);
      }
    }
  });

  /* R8 -- multiple <nav> each need a name (1.3.1) */
  if (navs.length > 1) {
    for (const n of navs) {
      if (!attrValue(n, 'aria-label')?.trim() && !hasAttr(n, 'aria-labelledby')) {
        add(n, null, 'error', 'nav-name-when-multiple',
          `${navs.length} <nav> elements: each needs aria-label.`, '1.3.1');
      }
    }
  }

  /* R9 -- current page, and R12 -- skip link */
  for (const n of navs) {
    /* A <nav> that is a declared component states its own contract: breadcrumb
       and navTree require a current item, a pager has none to mark (neither
       previous nor next is where you are), and a toc's is set at runtime by
       the scroll-spy. So this heuristic applies only to plain navs, and the
       manifest decides for the rest. */
    if (componentsFor(n).length) continue;

    let links = 0, current = 0;
    /* The marker is counted on any element, not only on links. The best
       pagination markup makes the current page a <span> rather than a link to
       the page you are already on, and the rule must not punish that. */
    walk(n, d => {
      if (d.tag === 'a' && hasAttr(d, 'href')) links++;
      if (hasAttr(d, 'aria-current')) current++;
    });
    if (links > 1 && current === 0) {
      add(n, null, 'warn', 'nav-current',
        `no link marks the current page with aria-current="page".`);
    }
  }
  for (const s of shells) {
    let skip = false;
    walk(s, d => { if (hasAttr(d, `data-${P}-skip-link`)) skip = true; });
    if (!skip) add(s, null, 'warn', 'skip-link', `shell has no skip link to main content.`, '2.4.1');
  }

  /* R15 -- blocks that touch. Main adds no space between its children; the
     space comes from a stack, or from the margins headings and paragraphs
     carry. Two adjacent children with neither sit flush, which reads as a
     layout bug, and the fix is always the same: a stack around them. */
  const HEADING = /^h[1-6]$/;
  /* Components that carry their own block margin, as headings do. */
  const SPACED = [`data-${P}-admonition`, `data-${P}-code`];
  const ownMargin = el => HEADING.test(el.tag) || SPACED.some(n => hasAttr(el, n));
  const unrendered = el => ['script', 'template', 'style', 'dialog'].includes(el.tag) ||
    hasAttr(el, 'popover') || hasAttr(el, 'hidden') || hasAttr(el, `data-${P}-skip-link`);
  const describe = el => `<${el.tag}${el.attrs.filter(a => a.name.startsWith(`data-${P}-`))
    .slice(0, 1).map(a => ` ${a.name}${a.value ? `="${a.value}"` : ''}`).join('')}>`;
  for (const m of mains) {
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

const collect = p => {
  const st = statSync(p);
  if (st.isFile()) return /\.(html?|htm)$/.test(p) ? [p] : [];
  return readdirSync(p).flatMap(f => (f === 'node_modules' || f.startsWith('.'))
    ? [] : collect(join(p, f)));
};
const targets = (paths.length ? paths : ['examples'])
  .filter(p => { try { statSync(p); return true; } catch { return false; } })
  .flatMap(collect);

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
const findings = targets.flatMap(file => {
  const ext = extensionFor(file);
  use(ext ? [ext] : []);
  return lintFile(file);
});
const errors = findings.filter(f => f.severity === 'error').length;
const warns = findings.length - errors;

if (asJson) {
  console.log(JSON.stringify({ level, files: targets.length, errors, warns, findings }, null, 2));
} else {
  let last = '';
  for (const f of findings) {
    if (f.file !== last) { console.log(`\n${relative(ROOT, f.file)}`); last = f.file; }
    const tag = f.severity === 'error' ? 'error' : 'warn ';
    console.log(`  ${String(f.line).padStart(4)}:${String(f.col).padEnd(3)} ${tag}  ` +
                `${f.rule}${f.sc ? ` [${f.sc}]` : ''}\n         ${f.message}`);
  }
  console.log(`\n${targets.length} file(s), ${errors} error(s), ${warns} warning(s) ` +
              `at level ${level.toUpperCase()}`);
  if (!findings.length) console.log('clean');
}
process.exit(errors ? 1 : 0);
