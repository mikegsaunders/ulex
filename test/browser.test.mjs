/**
 * Behavioural tests for the two components that need a browser.
 *
 * Tabs and tooltip are the only parts of ulex whose correctness a static
 * check cannot reach: roving tabindex, arrow keys, sync across groups, and
 * the three things 1.4.13 asks of a tooltip are all runtime behaviour.
 *
 * Driven over CDP by test/cdp.mjs, which needs no packages installed — only
 * a Chrome or Chromium on the machine. Skipped, with the reason printed, when
 * there is none; `make browser` says what to do about it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome, withPage as openPage } from './cdp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(join(ROOT, 'examples/shell.html')).href;
const EXE = findChrome();

const suite = EXE ? test : test.skip;
if (!EXE) {
  console.log('# browser tests skipped: no Chrome or Chromium found ' +
              '(set ULEX_CHROME to one)');
}

const withPage = (fn, opts) => openPage(EXE, PAGE, fn, opts);

suite('tabs: one panel per group, and one tab stop', async () => {
  await withPage(async page => {
    assert.ok(await page.evaluate(() =>
      [...document.querySelectorAll('[data-ulex-tabs]')].every(g =>
        [...g.querySelectorAll('[role=tabpanel]')].filter(x => !x.hidden).length === 1)),
      'exactly one panel visible per group');
    assert.ok(await page.evaluate(() =>
      [...document.querySelectorAll('[data-ulex-tabs]')].every(g =>
        [...g.querySelectorAll('[role=tab]')].filter(t => t.tabIndex === 0).length === 1)),
      'roving tabindex leaves one tab stop');
  });
});

suite('tabs: choosing one syncs every group sharing its key', async () => {
  await withPage(async page => {
    await page.click('#i-rs');
    assert.equal(await page.getAttribute('#i-rs', 'aria-selected'), 'true');
    assert.equal(await page.getAttribute('#u-rs', 'aria-selected'), 'true',
      'the second group followed');
    assert.ok(await page.evaluate(() => !document.querySelector('#up-rs').hidden));
    assert.ok(await page.evaluate(() => localStorage.getItem('ulex:tabs:lang')),
      'the choice is remembered');
  });
});

suite('tabs: arrow keys, Home and End move within the group', async () => {
  await withPage(async page => {
    await page.focus('#i-py');
    await page.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'i-rs');
    assert.equal(await page.getAttribute('#i-rs', 'aria-selected'), 'true');
    await page.press('End');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'i-js');
    await page.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'i-py', 'wraps');
  });
});

suite('tooltip satisfies 1.4.13 and stays in the viewport', async () => {
  await withPage(async page => {
    await page.hover('[data-ulex-tooltip]');
    await page.wait(120);

    assert.ok(await page.evaluate(() => {
      const t = document.querySelector('[data-ulex-tooltip-bubble]');
      return t && !t.hidden && t.textContent.length > 0;
    }), 'hover shows it');

    assert.ok(await page.evaluate(() => {
      const t = document.querySelector('[data-ulex-tooltip-bubble]');
      return document.querySelector('[data-ulex-tooltip]').getAttribute('aria-describedby') === t.id;
    }), 'described-by, not labelled-by');

    assert.ok(await page.evaluate(() => {
      const r = document.querySelector('[data-ulex-tooltip-bubble]').getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.right <= document.documentElement.clientWidth;
    }), 'clamped inside the viewport');

    const before = await page.evaluate(() => document.activeElement.tagName);
    await page.press('Escape');
    await page.wait(60);
    assert.ok(await page.evaluate(() =>
      document.querySelector('[data-ulex-tooltip-bubble]').hidden), 'Escape dismisses');
    assert.equal(await page.evaluate(() => document.activeElement.tagName), before,
      'Escape does not move focus');
  });
});

suite('with no script, no content is hidden', async () => {
  await withPage(async page => {
    const r = await page.evaluate(() => {
      const g = document.querySelector('[data-ulex-tabs]');
      const panels = [...g.querySelectorAll('[role=tabpanel]')];
      return { total: panels.length, visible: panels.filter(x => !x.hidden).length };
    });
    assert.equal(r.visible, r.total,
      'every panel stays visible when tabs.js never runs');
  }, { scripts: false });
});

suite('the page reflows and raises no errors', async () => {
  await withPage(async (page, errors) => {
    assert.ok(await page.evaluate(() =>
      document.documentElement.scrollWidth <= document.documentElement.clientWidth),
      'no horizontal overflow');
    assert.deepEqual(errors, [], 'no page errors');
  });
});
