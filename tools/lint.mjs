#!/usr/bin/env node
/**
 * ulex lint -- checks HTML files against spec/vocabulary.json.
 *
 * The rules are in rules.mjs. Each page is checked against the core vocabulary
 * plus the nearest ulex.extend.json above it, found the way most linters find
 * their config.
 *
 * Usage: node tools/lint.mjs [--json] [paths...]
 */
import { readFileSync, readdirSync, statSync, existsSync, realpathSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './vocabulary.mjs';
import { check } from './rules.mjs';
import { parse, contains, lineCol } from './html.mjs';

/** Lint one page's source against the core vocabulary plus any extensions. */
export function lintSource(src, { file = '', extensionFiles = [] } = {}) {
  const tree = parse(src);
  /* In a fragment or a template, what an attribute points at may be in another
     file, and two branches may share an id. There these are warnings. */
  const whole = contains(tree, el => el.tag === 'html') && !/\{%|<\?|<%/.test(src);
  return check(tree, load(extensionFiles), { whole })
    .map(({ el, a, ...f }) => ({ file, ...lineCol(src, (a ?? el).index), ...f }))
    .sort((a, b) => a.line - b.line || a.col - b.col);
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
