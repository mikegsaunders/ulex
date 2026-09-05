import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (args) => {
  try {
    return { code: 0, out: JSON.parse(execFileSync('node',
      [join(ROOT, 'tools/lint.mjs'), '--json', ...args], { cwd: ROOT, encoding: 'utf8' })) };
  } catch (e) {
    return { code: e.status, out: JSON.parse(e.stdout) };
  }
};

test('every rule fires on the broken fixture', () => {
  const { code, out } = run(['test/fixtures/bad.html']);
  const rules = new Set(out.findings.map(f => f.rule));
  for (const expected of [
    'unknown-attribute', 'unknown-value', 'axis-unsupported', 'invented-state',
    'tone-second-channel', 'missing-accessible-name', 'axis-on-unknown-component',
    'field-label', 'placeholder-as-label', 'foreign-utility-class',
    'title-as-tooltip', 'nav-name-when-multiple', 'nav-current', 'skip-link',
  ]) assert.ok(rules.has(expected), `expected rule ${expected} to fire`);
  assert.equal(code, 1, 'errors must exit non-zero');
});

test('a misspelling in the namespace is an error, not a silent no-op', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const f = out.findings.find(x => x.rule === 'unknown-attribute');
  assert.match(f.message, /data-ulex-varient/);
  assert.match(f.message, /tone/, 'should offer the oat migration');
});

test('an axis value from another library is rejected with the legal set', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const f = out.findings.find(x => x.rule === 'unknown-value');
  assert.match(f.message, /neutral, accent, danger, success, warning, info/);
});

test('a glyph is not an accessible name', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const f = out.findings.filter(x => x.rule === 'missing-accessible-name');
  assert.ok(f.some(x => /glyph/.test(x.message)), 'icon-only button must be caught');
});

test('the example shell page is clean', () => {
  const { code, out } = run(['examples/shell.html']);
  assert.equal(out.errors, 0, JSON.stringify(out.findings, null, 2));
  assert.equal(out.warns, 0);
  assert.equal(code, 0);
});

test('findings are ordered by position', () => {
  const { out } = run(['test/fixtures/bad.html']);
  const lines = out.findings.map(f => f.line);
  assert.deepEqual(lines, [...lines].sort((a, b) => a - b));
});
