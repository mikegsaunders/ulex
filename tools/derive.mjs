/**
 * Turns the manifest into what the rules look up. No file access, so the linter
 * and the live check, which runs in a page, share it.
 */

/** The kinds of value an input can be declared to take. Neither may be negative. */
export const INPUT_TYPES = {
  number: 'a plain number, such as 3 or 0.5',
  length: 'a CSS length or percentage, such as 12rem or 60%',
};

/** A component's inputs as [name, { type, about }]. One declared with only a
 *  description takes any value. */
export const inputsOf = spec => Object.entries(spec.inputs ?? {})
  .map(([name, i]) => [name, typeof i === 'string' ? { about: i } : i]);

/**
 * Refuses an extension manifest that reaches outside its own namespace.
 *
 * An extension is a set of authored components declared exactly as ulex
 * declares its own, under a prefix of the project's choosing. Validation is
 * strict because an extension is the one sanctioned way to go beyond the
 * vocabulary: its components must live in its own namespace, may use core
 * axes but not add to them, and may not claim a bare element, which would
 * restyle core markup.
 */
export function checkExtension(X, M, where) {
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
    for (const [i, { type }] of inputsOf(spec)) {
      if (!i.startsWith(`--${X.prefix}-`)) fail(`input ${i} must be named --${X.prefix}-*`);
      if (type !== undefined && !Object.hasOwn(INPUT_TYPES, type)) {
        fail(`input ${i} has the type "${type}"; the types are ${Object.keys(INPUT_TYPES).join(' and ')}`);
      }
    }
    for (const key of ['slots', 'attributes', 'cellModifiers']) {
      const names = Array.isArray(spec[key]) ? spec[key] : Object.keys(spec[key] ?? {});
      for (const a of names.filter(a => !a.startsWith('_') && !own.test(a))) {
        fail(`"${name}" declares ${a} under "${key}"; an extension declares only data-${X.prefix}-* attributes`);
      }
    }
  }
  return X;
}

/** Everything the rules look up, from the manifest and any extensions. */
export function derive(M, extensions = []) {
  const P = M.prefix;
  const prefixes = [P, ...extensions.map(x => x.prefix)];
  /* Every declared namespace is closed in the same way. */
  const NS = new RegExp(`^data-(?:${prefixes.join('|')})-`);

  const axisByAttr = new Map();
  for (const [name, spec] of Object.entries(M.axes)) {
    axisByAttr.set(spec.attribute, { name, ...spec });
  }

  const known = new Map();
  /* Attributes that mean something with no value at all. */
  const bare = new Set();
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
      if (!NS.test(a.name)) continue;
      if (extension && a.name.startsWith(`data-${P}-`)
          && !(known.has(a.name) && (a.value == null || known.get(a.name)?.includes(a.value)))) {
        throw new Error(`${extension.label}: "${name}" matches ${a.name}${a.value ? `="${a.value}"` : ''}, ` +
          `which is not in the core vocabulary`);
      }
      if (!a.value) bare.add(a.name);
      if (!known.has(a.name)) known.set(a.name, a.value ? [a.value] : !extension && spec.values ? [...spec.values] : null);
    }
    for (const slot of spec.slots ?? []) { bare.add(slot); if (!known.has(slot)) known.set(slot, null); }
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

  return { M, P, NS, axisByAttr, known, bare, components, extensions,
           migrations: M.migrations ?? { attributes: {}, classes: {} } };
}
