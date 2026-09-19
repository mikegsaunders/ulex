/**
 * Derives the vocabulary from spec/vocabulary.json.
 *
 * Shared by ulex-lint and the manifest/CSS drift check so the two can never
 * disagree about what the vocabulary is -- which would be the same drift the
 * manifest exists to prevent.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function load() {
  const M = JSON.parse(readFileSync(join(ROOT, 'spec/vocabulary.json'), 'utf8'));
  const P = M.prefix;
  const NS = new RegExp(`^data-${P}-`);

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
  for (const [name, spec] of Object.entries(M.components)) {
    if (name.startsWith('_')) continue;
    const selectors = (spec.match ?? []).map(sel => {
      const tag = (/^([a-z][a-z0-9-]*)/.exec(sel) ?? [])[1] ?? null;
      return { tag, attrs: selectorAttrs(sel).map(m => ({ name: m[1], value: m[2] ?? null })) };
    });
    components.push({ name, spec, selectors });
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

  return { ROOT, M, P, NS, axisByAttr, known, components,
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
