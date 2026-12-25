/**
 * Builds dist/ulex-check.js: the rules, the vocabulary and live.mjs in one file
 * that adds ulex.check() to a page. It is for tests and development, so it is
 * kept out of ulex.js.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(ROOT, f), 'utf8');

/* The modules share one scope here, so node --check in the Makefile catches two
   of them declaring the same name. */
const source = ['html', 'derive', 'rules', 'live'].map(f => read(`tools/${f}.mjs`)
  .replace(/^import [\s\S]*? from '\.\/[a-z]+\.mjs';\n/gm, '')
  .replace(/^export (?=const|function)/gm, '')).join('\n');
if (/^(import|export) /m.test(source)) throw new Error('gen-check: a module uses an import or export this does not handle');

const vocabulary = JSON.stringify(JSON.parse(read('spec/vocabulary.json'), (k, v) => (k.startsWith('_') ? undefined : v)));
mkdirSync(join(ROOT, 'dist'), { recursive: true });
writeFileSync(join(ROOT, 'dist/ulex-check.js'), `(function () {
'use strict';
${source}
const VOCABULARY = ${vocabulary};
(globalThis.ulex ??= {}).check = (root, options) => live(VOCABULARY, root, options);
})();
`);
