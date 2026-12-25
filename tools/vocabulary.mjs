/**
 * Derives the vocabulary from spec/vocabulary.json.
 *
 * Shared by ulex-lint and the manifest/CSS drift check so the two can never
 * disagree about what the vocabulary is -- which would be the same drift the
 * manifest exists to prevent.
 */
import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExtension, derive } from './derive.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Reads and validates one extension manifest, and finds its stylesheets. */
export function readExtension(file, M) {
  const X = checkExtension(JSON.parse(readFileSync(file, 'utf8')), M, file);
  const fail = msg => { throw new Error(`${file}: ${msg}`); };
  const base = dirname(resolve(file));
  X.file = resolve(file);
  X.label = relative(process.cwd(), X.file);
  X.css = (X.css ?? []).map(c => resolve(base, c));
  /* The checker quotes what it reads, so it reads only stylesheets under the
     manifest: a repository being checked must not be able to name another file. */
  const inside = realpathSync(base) + sep;
  for (const c of X.css) {
    if (!existsSync(c)) fail(`declares ${c}, which does not exist`);
    const real = realpathSync(c);
    if (!real.startsWith(inside) || !real.endsWith('.css')) {
      fail(`declares ${c}, which is not a .css file in the manifest's folder or below it`);
    }
  }
  return X;
}

export function load(extensionFiles = []) {
  const M = JSON.parse(readFileSync(join(ROOT, 'spec/vocabulary.json'), 'utf8'));
  return { ROOT, ...derive(M, extensionFiles.map(f => readExtension(f, M))) };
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
