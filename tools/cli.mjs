#!/usr/bin/env node
/**
 * The ulex command.
 *
 *   ulex lint [--json] [paths...]   check markup against the vocabulary
 *   ulex check-extensions [ulex.extend.json ...]     check extension CSS
 *   ulex skill install [--project] [--link]          install the agent skill
 *   ulex skill path                                  print where the skill lives
 *
 * The skill is installed where agents look for it: the shared Agent Skills
 * directory (~/.agents/skills, read by Codex, pi and most tools that follow
 * the standard) and Claude Code's own (~/.claude/skills). --project installs
 * into ./.agents/skills and ./.claude/skills instead, so it travels with the
 * repository. It is copied by default, so an installed skill does not change
 * under you when node_modules does; --link symlinks it instead, which suits
 * working on ulex itself.
 *
 * It is a command rather than an install script on purpose: writing into a
 * home directory during `npm install` is surprising, and often disabled.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = join(ROOT, 'skill', 'ulex');
const [cmd, ...rest] = process.argv.slice(2);

const run = tool => {
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', tool), ...rest], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
};

const USAGE = `usage:
  ulex lint [--json] [files or folders...]
  ulex check-extensions [ulex.extend.json ...]
  ulex skill install [--project] [--link]
  ulex skill path`;

function install(args) {
  /* This replaces folders, so it does nothing it was not plainly asked to. */
  const unknown = args.find(a => a !== '--project' && a !== '--link');
  if (unknown) {
    console.log(unknown === '--help' ? USAGE : `${unknown}: no such option\n${USAGE}`);
    process.exit(unknown === '--help' ? 0 : 2);
  }
  const project = args.includes('--project');
  const link = args.includes('--link');
  const base = project ? process.cwd() : homedir();
  const targets = [join(base, '.agents', 'skills', 'ulex'), join(base, '.claude', 'skills', 'ulex')];
  /* A repository can make .claude/skills a link to anywhere, and installing
     replaces what is there, so a project install stays inside the project. */
  for (const t of project ? targets : []) {
    let up = dirname(t);
    while (!existsSync(up)) up = dirname(up);
    if (!(realpathSync(up) + sep).startsWith(realpathSync(base) + sep)) {
      console.error(`${up} leads outside this project, to ${realpathSync(up)}. Nothing was installed.`);
      process.exit(1);
    }
  }
  for (const t of targets) {
    mkdirSync(dirname(t), { recursive: true });
    if (existsSync(t) || isLink(t)) rmSync(t, { recursive: true, force: true });
    if (link) symlinkSync(SKILL, t, 'dir');
    else cpSync(SKILL, t, { recursive: true });
    console.log(`${link ? 'linked' : 'copied'}  ${t}`);
  }
  console.log(`\nThe ulex skill is available to agents reading ${project ? 'this project' : 'your user'} skills.`);
}
const isLink = p => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };

switch (cmd) {
  case 'lint': run('lint.mjs'); break;
  case 'check-extensions': run('check-extensions.mjs'); break;
  case 'skill':
    if (rest[0] === 'install') install(rest.slice(1));
    else if (rest[0] === 'path') console.log(resolve(SKILL));
    else { console.error('usage: ulex skill install [--project] [--link] | ulex skill path'); process.exit(2); }
    break;
  default:
    console.log(USAGE);
    process.exit(!cmd || cmd === '--help' ? 0 : 2);
}
