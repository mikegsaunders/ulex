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
import { readFileSync } from 'node:fs';
import { parseTheme } from '../tools/themes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(join(ROOT, 'examples/shell.html')).href;
const DOCS = pathToFileURL(join(ROOT, 'examples/docs-profile.html')).href;
const GALLERY = pathToFileURL(join(ROOT, 'examples/gallery.html')).href;
const EXE = findChrome();

const suite = EXE ? test : test.skip;
if (!EXE) {
  console.log('# browser tests skipped: no Chrome or Chromium found ' +
              '(set ULEX_CHROME to one)');
}

const withPage = (fn, opts) => openPage(EXE, PAGE, fn, opts);
const withDocs = (fn, opts) => openPage(EXE, DOCS, fn, opts);
const withGallery = (fn, opts) => openPage(EXE, GALLERY, fn, opts);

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

suite('dropdown: the platform opens it, the script makes it a menu', async () => {
  await withPage(async page => {
    const focused = () => page.evaluate(() =>
      document.activeElement.textContent.trim().slice(0, 20));

    assert.equal(await page.getAttribute('[popovertarget=actions-menu]', 'aria-expanded'),
      'false', 'closed to begin with');

    await page.click('[popovertarget="actions-menu"]');
    await page.wait(150);
    assert.equal(await page.getAttribute('[popovertarget=actions-menu]', 'aria-expanded'),
      'true', 'the trigger announces the open state');
    assert.equal(await focused(), 'Open in viewer', 'focus enters the menu');

    assert.ok(await page.evaluate(() => {
      const r = document.querySelector('#actions-menu').getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 &&
        r.right <= document.documentElement.clientWidth &&
        r.bottom <= document.documentElement.clientHeight;
    }), 'placed inside the viewport');

    await page.press('ArrowDown');
    assert.equal(await focused(), 'Export MARC');
    await page.press('End');
    assert.equal(await focused(), 'Withdraw');
    await page.press('ArrowDown');
    assert.equal(await focused(), 'Open in viewer', 'wraps');

    await page.press('Escape');
    await page.wait(150);
    assert.equal(await focused(), 'Actions', 'Escape returns focus to the trigger');
    assert.equal(await page.getAttribute('[popovertarget=actions-menu]', 'aria-expanded'), 'false');
  });
});

suite('toast: the tone chooses the politeness, and it can be dismissed', async () => {
  await withPage(async page => {
    await page.click('#toast-ok');
    await page.wait(150);
    assert.deepEqual(await page.evaluate(() => {
      const r = document.querySelector('[data-ulex-toast-region]');
      const t = document.querySelector('[data-ulex-toast]');
      return { role: r.getAttribute('role'), live: r.getAttribute('aria-live'),
               tone: t.getAttribute('data-ulex-tone'),
               close: !!t.querySelector('[data-ulex-toast-close]') };
    }), { role: 'status', live: 'polite', tone: 'success', close: true },
      'a success toast is announced politely and carries a close button');

    await page.click('#toast-bad');
    await page.wait(150);
    assert.ok(await page.evaluate(() =>
      !!document.querySelector('[data-ulex-toast-region][role=alert][aria-live=assertive]')),
      'danger gets its own assertive region, not the polite queue');

    /* 2.2.1 -- the close button is what makes the timer optional. */
    const before = await page.evaluate(() =>
      document.querySelectorAll('[data-ulex-toast]').length);
    await page.click('[data-ulex-toast-close]');
    await page.wait(100);
    const after = await page.evaluate(() =>
      document.querySelectorAll('[data-ulex-toast]').length);
    assert.equal(after, before - 1, 'the close button dismisses exactly one toast');
  });
});

suite('toast: the timer holds while the pointer is on it', async () => {
  await withPage(async page => {
    await page.evaluate(() => window.ulex.toast('Held', { duration: 400 }));
    await page.wait(80);
    await page.hover('[data-ulex-toast]');
    await page.wait(700);
    assert.ok(await page.evaluate(() => !!document.querySelector('[data-ulex-toast]')),
      'hovering past the duration must keep it — reading it is enough to hold it');
  });
});

suite('the docs profile is three columns that collapse in order', async () => {
  for (const [width, columns] of [[1400, 3], [900, 3], [600, 1]]) {
    await withDocs(async (page, errors) => {
      const cols = await page.evaluate(() =>
        getComputedStyle(document.querySelector('[data-ulex-shell]'))
          .gridTemplateColumns.split(' ').length);
      assert.equal(cols, columns, `at ${width}px the shell should have ${columns} column(s)`);
      assert.ok(await page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth),
        `no horizontal overflow at ${width}px`);
      assert.deepEqual(errors, [], `no page errors at ${width}px`);
    }, { viewport: { width, height: 900 } });
  }
});

suite('the copy button is created, not authored, and copies the code alone', async () => {
  await withDocs(async page => {
    assert.equal(await page.evaluate(() =>
      document.querySelectorAll('[data-ulex-code-copy]').length), 2,
      'one per code block, added by the script');
    assert.equal(await page.getAttribute('[data-ulex-code-copy]', 'aria-label'),
      'Copy a minimal ulex page', 'the name says what it copies');

    assert.ok(await page.evaluate(() =>
      [...document.querySelectorAll('[data-ulex-code] pre')].every(p => p.tabIndex === 0)),
      'a block that scrolls must be scrollable from the keyboard');

    /* Line numbers are a CSS counter, so they are not in the text that would
       reach the clipboard. This is the defect the component exists to avoid. */
    assert.ok(await page.evaluate(() =>
      !/^\s*1/.test(document.querySelector('[data-ulex-code="numbered"] pre').textContent)),
      'line numbers must not be part of the copied text');
  });
});

suite('the scroll-spy always marks exactly one section', async () => {
  await withDocs(async page => {
    const current = () => page.evaluate(() =>
      [...document.querySelectorAll('[data-ulex-toc] [aria-current]')]
        .map(a => a.textContent.trim()));

    assert.deepEqual(await current(), ['The documentation profile'],
      'above the first heading, the first entry is the honest answer');

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.wait(250);
    assert.deepEqual(await current(), ['Keys'],
      'at the foot of the page the last section is current, ' +
      'even though it can never reach the top');
  }, { viewport: { width: 1400, height: 500 } });
});

suite('the gallery shows every component in the manifest', async () => {
  const M = JSON.parse(readFileSync(join(ROOT, 'spec/vocabulary.json'), 'utf8'));
  const comps = Object.entries(M.components).map(([n, c]) => [n, c.match]);
  await withGallery(async (page, errors) => {
    /* A toast only exists once something is announced. */
    await page.click('#g-toast-ok');
    await page.wait(150);
    const missing = await page.evaluate(new Function(
      `return ${JSON.stringify(comps)}.filter(([n, sels]) =>
         !sels.some(s => { try { return document.querySelector(s); } catch (e) { return false; } }))
       .map(([n]) => n);`));
    assert.deepEqual(missing, [],
      'every component needs a demo in spec/demos.html; missing: ' + missing.join(', '));
    assert.deepEqual(errors, [], 'no page errors');
  });
});

/* The contrast checker verifies each mode's tokens as its own theme file
   declares them. It cannot see selectors, so it cannot see one theme file's
   rule winning over another's on a page that loads both -- which is exactly
   what the gallery does. This checks the browser delivers what was verified,
   for every theme, mode and level. */
suite('every theme, mode and level computes the values the contrast checker verified', async () => {
  const cases = [];
  for (const theme of ['plain', 'quiet']) {
    const modes = parseTheme(readFileSync(join(ROOT, `themes/${theme}.css`), 'utf8'));
    for (const [key, tokens] of Object.entries(modes)) {
      const [, mode, level] = /^(\w+)(?: \((\w+)\))?$/.exec(key);
      cases.push({ theme, mode, level: level ?? 'aa', tokens });
    }
  }
  assert.equal(cases.length, 8, 'two themes, two modes, two levels');

  await withGallery(async page => {
    const wrong = [];
    for (const c of cases) {
      const got = await page.evaluate(new Function(`
        var r = document.documentElement;
        r.setAttribute('data-ulex-theme', ${JSON.stringify(c.theme)});
        r.setAttribute('data-ulex-mode', ${JSON.stringify(c.mode)});
        r.setAttribute('data-ulex-level', ${JSON.stringify(c.level)});
        var cs = getComputedStyle(r), out = {};
        ${JSON.stringify(Object.keys(c.tokens))}.forEach(function (t) {
          out[t] = cs.getPropertyValue(t).trim().toLowerCase();
        });
        return out;`));
      for (const [t, want] of Object.entries(c.tokens)) {
        if (got[t] !== want) wrong.push(`${c.theme}/${c.mode}/${c.level} ${t}: verified ${want}, browser ${got[t]}`);
      }
    }
    assert.deepEqual(wrong, [], 'the cascade delivers something other than what was verified');
  });
});

suite('the switcher applies a choice and remembers it', async () => {
  await withGallery(async page => {
    await page.evaluate(() => {
      const el = document.getElementById('g-sw-theme');
      el.value = 'plain';
      el.dispatchEvent(new Event('change'));
    });
    assert.equal(await page.evaluate(() =>
      document.documentElement.getAttribute('data-ulex-theme')), 'plain');

    await page.evaluate(() => location.reload());
    await page.wait(600);
    assert.equal(await page.evaluate(() =>
      document.documentElement.getAttribute('data-ulex-theme')), 'plain', 'survives a reload');
    assert.equal(await page.evaluate(() =>
      document.getElementById('g-sw-theme').value), 'plain', 'and the control shows it');
  });
});
