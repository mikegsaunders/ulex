/**
 * Builds the editor's view of the vocabulary: TypeScript types for the scripts
 * and for data-ulex-* attributes in JSX, and VS Code's hints for plain HTML.
 *
 * TypeScript checks the value of an attribute declared here. It says nothing of
 * a name it does not know, since any name with a hyphen is allowed in JSX, nor
 * of an axis on a component that does not take it. The linter does both, so
 * these help while typing and settle nothing.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from './vocabulary.mjs';
import { inputsOf } from './derive.mjs';

const { ROOT, M, P, known, bare, axisByAttr, components } = load();
const out = (file, text) => writeFileSync(join(ROOT, 'dist', file), text);
mkdirSync(join(ROOT, 'dist'), { recursive: true });

/* ---------- what each attribute is for ---------- */

const words = name => name.replace(/[A-Z]/g, c => ` ${c.toLowerCase()}`);
const firstSentence = note => (/^.*?[.](?=\s|$)/s.exec(note ?? '') ?? [note ?? ''])[0].replace(/\s+/g, ' ').replace(/ -- /g, ' — ');

function about(name) {
  const axis = axisByAttr.get(name);
  if (axis) return `Works on: ${components.filter(c => c.spec.axes?.includes(axis.name)).map(c => words(c.name)).join(', ')}.`;
  if (name in M.rootAttributes) return M.htmlOnly?.[name] ? 'Set on <html>.' : 'Set on <html>, or on a region that takes this theme alone.';
  const own = components.find(c => c.selectors.some(s => s.attrs.some(a => a.name === name)));
  if (own) return `${words(own.name)[0].toUpperCase()}${words(own.name).slice(1)}. ${firstSentence(own.spec._note)}`.trim();
  const part = components.find(c => c.spec.slots?.includes(name) || name in (c.spec.attributes ?? {}) || name in (c.spec.cellModifiers ?? {}));
  return part ? `Part of: ${words(part.name)}.` : '';
}

/* ---------- TypeScript ---------- */

const quoted = values => values.map(v => `'${v}'`);
function type(name) {
  if (M.freeText.includes(name)) return 'string';
  /* React writes a bare attribute as ="true", which the linter accepts. */
  return [...quoted(known.get(name) ?? []), ...(bare.has(name) ? ["''", 'true'] : [])].join(' | ');
}
const head = '/* Generated from spec/vocabulary.json. */\n';
const inputs = [...new Set(components.flatMap(c => inputsOf(c.spec).map(([k, i]) => `    /** ${i.about} */\n    '${k}'?: ${i.type === 'length' ? 'string' : 'string | number'};`)))].join('\n');

out('ulex.d.ts', `${head}
export interface ToastOptions {
  /** Danger and warning are announced at once; the rest wait their turn. */
  tone?: ${quoted(M.axes.tone.values).join(' | ')};
  placement?: ${quoted(known.get(`data-${P}-toast-placement`)).join(' | ')};
  /** Milliseconds before it goes: 6000 unless told otherwise, 0 to stay until dismissed. */
  duration?: number;
  /** The close button's name, for a page not in English. */
  closeLabel?: string;
}

declare global {
  interface Ulex {
    /** Shows a message, and returns its element. */
    toast(message: string, options?: ToastOptions): HTMLOutputElement;
    /** Wires up a [role="tablist"] added after the page loaded. */
    tabs: { init(tablist: Element): void };
    tooltip: { show(control: Element): void; hide(): void };
  }
  var ulex: Ulex;
}
`);

out('ulex-check.d.ts', `${head}
export interface Finding {
  element: Element;
  /** A selector that finds the element. */
  where: string;
  severity: 'error' | 'warn';
  rule: string;
  message: string;
  /** The WCAG success criterion, where there is one. */
  sc?: string;
}

declare global {
  interface Ulex {
    /** What is wrong with the page, or with one element of it. Empty when nothing is. */
    check(root?: Document | DocumentFragment | Element, options?: {
      /** The contents of any ulex.extend.json files. */
      extensions?: object[];
    }): Finding[];
  }
  var ulex: Ulex;
}
`);

out('attributes.d.ts', `${head}
export interface UlexAttributes {
${[...known.keys()].map(n => `  /** ${about(n)} */\n  '${n}'?: ${type(n)} | undefined;`).join('\n')}
}
`);

out('react.d.ts', `${head}import type { UlexAttributes } from './attributes.js';

declare module 'react' {
  interface HTMLAttributes<T> extends UlexAttributes {}
  interface CSSProperties {
${inputs}
  }
}
`);

out('astro.d.ts', `${head}import type { UlexAttributes } from './attributes.js';

declare global {
  namespace astroHTML.JSX {
    interface HTMLAttributes extends UlexAttributes {}
  }
}
`);

/* ---------- VS Code ---------- */

out('ulex.html-data.json', `${JSON.stringify({
  version: 1.1,
  globalAttributes: [...known.keys()].map(name => ({
    name,
    description: about(name),
    ...(known.get(name) ? { values: known.get(name).map(v => ({ name: v })) }
      : bare.has(name) && !M.freeText.includes(name) ? { valueSet: 'v' } : {}),
  })),
}, null, 1)}\n`);
