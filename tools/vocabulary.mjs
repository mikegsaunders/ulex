/**
 * Derives the vocabulary from spec/vocabulary.json.
 *
 * Shared by ulex-lint and the manifest/CSS drift check so the two can never
 * disagree about what the vocabulary is -- which would be the same drift the
 * manifest exists to prevent.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Reads and validates one extension manifest.
 *
 * An extension is a set of authored components declared exactly as ulex
 * declares its own, under a prefix of the project's choosing. Validation is
 * strict because an extension is the one sanctioned way to go beyond the
 * vocabulary: its components must live in its own namespace, may use core
 * axes but not add to them, and may not claim a bare element, which would
 * restyle core markup.
 */
export function readExtension(file, M) {
  const X = JSON.parse(readFileSync(file, 'utf8'));
  const where = file;
  const fail = msg => { throw new Error(`${where}: ${msg}`); };
  if (!/^[a-z][a-z0-9]*$/.test(X.prefix ?? '')) fail('needs a "prefix" of lowercase letters and digits');
  if (X.prefix === M.prefix) fail(`the prefix "${M.prefix}" belongs to the core vocabulary`);
  const own = new RegExp(`^data-${X.prefix}-`);
  for (const [name, spec] of Object.entries(X.components ?? {})) {
    if (M.components[name]) fail(`"${name}" is already a core component`);
    for (const sel of spec.match ?? []) {
      const attrs = [...sel.matchAll(/\[([a-z0-9-]+)/g)].map(m => m[1]);
      if (!attrs.some(a => own.test(a))) {
        fail(`"${name}" matches ${sel}, which has no data-${X.prefix}-* attribute; ` +
             `an extension selects only its own attributes, never bare elements or core ones`);
      }
    }
    for (const a of spec.axes ?? []) {
      if (!M.axes[a]) fail(`"${name}" lists axis "${a}", which is not a core axis`);
    }
    for (const i of Object.keys(spec.inputs ?? {})) {
      if (!i.startsWith(`--${X.prefix}-`)) fail(`input ${i} must be named --${X.prefix}-*`);
    }
  }
  const base = dirname(resolve(file));
  X.file = resolve(file);
  X.css = (X.css ?? []).map(c => resolve(base, c));
  for (const c of X.css) if (!existsSync(c)) fail(`declares ${c}, which does not exist`);
  return X;
}

export function load(extensionFiles = []) {
  const M = JSON.parse(readFileSync(join(ROOT, 'spec/vocabulary.json'), 'utf8'));
  const P = M.prefix;
  const extensions = extensionFiles.map(f => readExtension(f, M));
  const prefixes = [P, ...extensions.map(x => x.prefix)];
  /* Every declared namespace is closed in the same way. */
  const NS = new RegExp(`^data-(?:${prefixes.join('|')})-`);

  const axisByAttr = new Map();
  for (const [name, spec] of Object.entries(M.axes)) {
    axisByAttr.set(spec.attribute, { name, ...spec });
  }

  const known = new Map();
  for (const [a, spec] of axisByAttr) known.set(a, spec.values);
  for (const [a, values] of Object.entries(M.rootAttributes)) {
    if (!a.startsWith('_')) known.set(a, values);
  }

  const selectorAttrs = s => [...s.matchAll(/\[([a-z0-9-]+)(?:=["']?([^\]"']*)["']?)?\]/g)];
  const components = [];
  const declared = [
    ...Object.entries(M.components).map(([name, spec]) => [name, spec, null]),
    ...extensions.flatMap(x => Object.entries(x.components ?? {}).map(([name, spec]) => [name, spec, x])),
  ];
  for (const [name, spec, extension] of declared) {
    if (name.startsWith('_')) continue;
    const selectors = (spec.match ?? []).map(sel => {
      const tag = (/^([a-z][a-z0-9-]*)/.exec(sel) ?? [])[1] ?? null;
      return { tag, attrs: selectorAttrs(sel).map(m => ({ name: m[1], value: m[2] ?? null })) };
    });
    components.push({ name, spec, selectors, extension });
    for (const sel of selectors) for (const a of sel.attrs) {
      if (NS.test(a.name) && !known.has(a.name)) known.set(a.name, a.value ? [a.value] : null);
    }
    for (const slot of spec.slots ?? []) if (!known.has(slot)) known.set(slot, null);
    /* Attributes that belong to one component and take a closed set of
       values, declared on that component rather than at the root. */
    for (const [a, values] of Object.entries(spec.attributes ?? {})) known.set(a, values);
    for (const [a, values] of Object.entries(spec.cellModifiers ?? {})) {
      if (!a.startsWith('_')) known.set(a, values);
    }
  }
  for (const c of components) for (const sel of c.selectors) for (const a of sel.attrs) {
    if (!NS.test(a.name) || !a.value) continue;
    const cur = known.get(a.name);
    if (Array.isArray(cur) && !cur.includes(a.value)) cur.push(a.value);
  }

  return { ROOT, M, P, NS, axisByAttr, known, components, extensions,
           migrations: M.migrations ?? { attributes: {}, classes: {} } };
}

/** Declared token names: the structural contract plus every theme token. */
export function declaredTokens(M) {
  const t = M.tokens;
  const names = new Set([
    ...t.surfaces, ...t.text.members, ...t.tones.members,
    ...Object.keys(t.edges).filter(k => !k.startsWith('_')),
    ...t.type.roles, ...t.elevation.members, ...t.motion.members,
  ]);
  /* ranged entries are declared as prose ("--ulex-space-1 ... --ulex-space-16") */
  const ranges = [...t.layout, t.type.scale].filter(Boolean).join(' ');
  return { names, ranges };
}
