/**
 * What only a browser can show: behaviour, layout and the cascade.
 *
 * A rule the manifest marks `"by": "browser"` is named in the title of the test
 * that holds it, as [component/rule]; test/lint.test.mjs fails if one is not.
 *
 * Driven over CDP by test/cdp.mjs, which needs no packages installed — only
 * a Chrome or Chromium on the machine. CI also runs it in Firefox and WebKit. Skipped, with the reason printed, when
 * there is none; `make browser` says what to do about it.
 */
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { random } from './random.mjs';
import { BROKEN } from './broken.mjs';
import { lintSource } from '../tools/lint.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { resolveThemes } from '../tools/themes.mjs';

/* Chrome unless ULEX_ENGINE names another: see test/playwright.mjs. */
const ENGINE = process.env.ULEX_ENGINE || 'chrome';
const { findBrowser, launch } = await import(ENGINE === 'chrome' ? './cdp.mjs' : './playwright.mjs');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(join(ROOT, 'examples/shell.html')).href;
const DOCS = pathToFileURL(join(ROOT, 'examples/docs-profile.html')).href;
const GALLERY = pathToFileURL(join(ROOT, 'examples/gallery.html')).href;
const EXE = findBrowser();

/* Collected, then run a few at a time at the foot of this file. Each test has a
   browser context of its own, so they cannot disturb each other. */
const cases = [];
const suite = (name, fn) => cases.push([name, fn]);
if (!EXE) {
  console.log('# browser tests skipped: no Chrome or Chromium found ' +
              '(set ULEX_CHROME to one)');
}

/* One Chrome for the whole file. Each test still gets a fresh browser context,
   so storage cannot leak between tests; what is shared is only the start-up
   cost, which was most of this file's running time. */
let browser;
const withPage = (fn, opts) => browser.page(PAGE, fn, opts);
const withDocs = (fn, opts) => browser.page(DOCS, fn, opts);
const withGallery = (fn, opts) => browser.page(GALLERY, fn, opts);

suite('tabs: one panel per group, and one tab stop', async () => {
  await withPage(async page => {
    assert.ok(await page.evaluate(() =>
      [...document.querySelectorAll('[role=tablist]')].every(l =>
        [...l.querySelectorAll('[role=tab]')].map(t => document.getElementById(t.getAttribute('aria-controls')))
          .filter(x => !x.hidden).length === 1)),
      'exactly one panel visible per group');
    assert.ok(await page.evaluate(() =>
      [...document.querySelectorAll('[role=tablist]')].every(l =>
        [...l.querySelectorAll('[role=tab]')].filter(t => t.tabIndex === 0).length === 1)),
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

suite('tabs: arrow keys, Home and End move within the group [tabs/roving-tabindex]', async () => {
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

suite('tooltip satisfies 1.4.13 and stays in the viewport [tooltip/dismissible]', async () => {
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
      const l = document.querySelector('[role=tablist]');
      const panels = [...l.querySelectorAll('[role=tab]')].map(t => document.getElementById(t.getAttribute('aria-controls')));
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

/* ULX-8: paratext's review screens, rebuilt. They are the real acceptance
   test, so they are held to the same reflow bar at the narrowest width WCAG
   names (1.4.10, 320 CSS px), in every theme. */
suite('the paratext review screens reflow at 320px in every theme [shell/reflow]', async () => {
  const bad = [];
  for (const file of ['review.html', 'review-results.html', 'review-eval.html']) {
    const url = pathToFileURL(join(ROOT, 'examples', file)).href;
    await browser.page(url, async (page, errors) => {
      for (const theme of ['lichen', 'granite', 'chalk']) {
        const r = await page.evaluate(new Function(`
          document.documentElement.setAttribute('data-ulex-theme', '${theme}');
          return new Promise(function (done) { setTimeout(function () {
            done([document.documentElement.scrollWidth, document.documentElement.clientWidth]);
          }, 300); });`));
        if (r[0] > r[1]) bad.push(`${file} in ${theme}: ${r[0]}px of content in ${r[1]}px`);
      }
      if (errors.length) bad.push(`${file}: ${errors.join('; ')}`);
    }, { viewport: { width: 320, height: 800 } });
  }
  assert.deepEqual(bad, []);
});

/* Gaps the review rebuild found in the library, each now closed. */
suite('the review rebuild: diffs, toned fields and badges in buttons', async () => {
  const at = file => pathToFileURL(join(ROOT, 'examples', file)).href;
  const token = name => `(function () { var p = document.createElement('i');
    p.style.color = 'var(${name})'; document.body.append(p);
    var c = getComputedStyle(p).color; p.remove(); return c; })()`;

  await browser.page(at('review-results.html'), async page => {
    const r = await page.evaluate(new Function(`
      var ins = getComputedStyle(document.querySelector('ins'));
      var del = getComputedStyle(document.querySelector('del'));
      var pressed = document.querySelector('#export [aria-pressed="true"]');
      var badge = getComputedStyle(pressed.querySelector('[data-ulex-badge]'));
      return { ins: ins.color, insLine: ins.textDecorationLine,
               del: del.color, delLine: del.textDecorationLine,
               success: ${token('--ulex-tone-success')}, danger: ${token('--ulex-tone-danger')},
               badgeColour: badge.color, badgeBg: badge.backgroundColor,
               buttonColour: getComputedStyle(pressed).color };`));
    assert.equal(r.ins, r.success, '<ins> is success');
    assert.equal(r.del, r.danger, '<del> is danger');
    assert.match(r.insLine, /underline/, 'and keeps its underline');
    assert.match(r.delLine, /line-through/, 'and its strike-through');
    assert.equal(r.badgeColour, r.buttonColour, 'a badge in a pressed button takes its label colour');
    assert.equal(r.badgeBg, 'rgba(0, 0, 0, 0)', 'rather than the fill it would vanish into');
  });

  await browser.page(at('review-eval.html'), async page => {
    const r = await page.evaluate(new Function(`
      var f = document.querySelector('[data-ulex-field][data-ulex-tone="warning"]');
      var plain = document.querySelector('[data-ulex-field]:not([data-ulex-tone])');
      return { hint: getComputedStyle(f.querySelector('[data-ulex-hint]')).color,
               edge: getComputedStyle(f.querySelector('input')).borderTopColor,
               plainEdge: getComputedStyle(plain.querySelector('input, textarea')).borderTopColor,
               warning: ${token('--ulex-tone-warning')} };`));
    assert.equal(r.hint, r.warning, 'a toned field colours its hint');
    assert.equal(r.edge, r.warning, 'and its control edge');
    assert.notEqual(r.plainEdge, r.warning, 'an untoned field does not');
  });
});

suite('dropdown: the platform opens it, the script makes it a menu [dropdown/menu-keyboard]', async () => {
  await withPage(async page => {
    const focused = () => page.evaluate(() =>
      document.activeElement.textContent.trim().slice(0, 20));

    assert.equal(await page.getAttribute('[popovertarget=actions-menu]', 'aria-expanded'),
      'false', 'closed to begin with');

    await page.click('[popovertarget="actions-menu"]');
    await page.until(() => document.activeElement.getAttribute('role') === 'menuitem');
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
    await page.until(() => document.querySelector('[popovertarget=actions-menu]').getAttribute('aria-expanded') === 'false');
    assert.equal(await focused(), 'Actions', 'Escape returns focus to the trigger');
    assert.equal(await page.getAttribute('[popovertarget=actions-menu]', 'aria-expanded'), 'false');
  });
});

suite('toast: the tone chooses the politeness, and it can be dismissed [toast/dismissible]', async () => {
  await withPage(async page => {
    await page.click('#toast-ok');
    await page.wait(150);
    assert.deepEqual(await page.evaluate(() => {
      const t = document.querySelector('[data-ulex-toast]');
      const r = t.closest('[data-ulex-toast-region]');
      return { role: r.getAttribute('role'), live: r.getAttribute('aria-live'),
               tone: t.getAttribute('data-ulex-tone'),
               close: !!t.querySelector('[data-ulex-toast-close]') };
    }), { role: 'status', live: 'polite', tone: 'success', close: true },
      'a success toast is announced politely and carries a close button');

    await page.click('#toast-bad');
    await page.wait(150);
    assert.ok(await page.evaluate(() =>
      !!document.querySelector('[data-ulex-toast-region][role=alert][aria-live=assertive] > [data-ulex-tone=danger]')),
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

suite('toast: the timer holds while the pointer or focus is on it, whichever leaves first', async () => {
  await withPage(async page => {
    const there = () => page.evaluate(() => !!document.querySelector('[data-ulex-toast]'));
    await page.evaluate(() => { window.ulex.toast('Held', { duration: 1000 }); });
    await page.hover('[data-ulex-toast]');
    await page.focus('[data-ulex-toast-close]');
    await page.hover('h1');
    await page.wait(1300);
    assert.ok(await there(), 'the pointer left, but focus is still inside');
    await page.hover('[data-ulex-toast]');
    await page.focus('#toast-ok');
    await page.wait(1300);
    assert.ok(await there(), 'focus left, but the pointer is still on it');
    await page.hover('h1');
    assert.ok(await page.until(() => !document.querySelector('[data-ulex-toast]')), 'and it goes once neither is');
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

suite('the copy button is created, not authored, and copies the code alone [code/scrollable-region]', async () => {
  await withDocs(async page => {
    assert.equal(await page.evaluate(() =>
      document.querySelectorAll('[data-ulex-code-copy]').length), 2,
      'one per code block that has not turned it off, added by the script');
    assert.equal(await page.getAttribute('[data-ulex-code-copy]', 'aria-label'),
      'Copy a minimal ulex page', 'the name says what it copies');
    assert.equal(await page.evaluate(() =>
      document.querySelectorAll('[data-ulex-copy="off"] button').length), 0,
      'data-ulex-copy="off" leaves the button out');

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

/* The contrast checker reads each theme's block. It cannot see selectors, so
   it cannot see a rule from elsewhere winning. This checks the browser delivers
   what was verified, by every route to each theme: named on the page, named on
   a region inside every other, chosen by the mode, and asked for by the
   browser. */
const readTokens = `function (el, names) {
  var cs = getComputedStyle(el), out = {};
  names.forEach(function (n) {
    out[n] = n === 'color-scheme' ? cs.colorScheme : cs.getPropertyValue(n).trim(); });
  return out;
}`;
/* Computed values keep var() substituted, so compare what a var() resolves to. */
const settled = t => Object.fromEntries(Object.entries(t).map(([k, v]) =>
  [k, v.replace(/var\((--[a-z-]+)\)/g, (_, n) => t[n])]));

suite('every route to a theme delivers the values the contrast checker verified', async () => {
  const themes = Object.fromEntries(Object.entries(resolveThemes(ROOT)).map(([n, t]) => [n, settled(t)]));
  const names = Object.keys(themes);
  const routes = [];
  for (const scheme of ['dark', 'light']) for (const theme of [null, ...names]) for (const mode of [null, 'light', 'dark']) {
    const light = theme === 'chalk' || (mode ?? scheme) === 'light';
    routes.push({ scheme, theme, mode, want: light ? 'chalk' : theme ?? 'lichen' });
  }
  const wrong = [];
  await Promise.all(['dark', 'light'].map(scheme => browser.page(PAGE, async page => {
    for (const c of routes.filter(r => r.scheme === scheme)) {
      const got = await page.evaluate(new Function(`
        var read = ${readTokens}, r = document.documentElement;
        [['data-ulex-theme', ${JSON.stringify(c.theme)}], ['data-ulex-mode', ${JSON.stringify(c.mode)}]]
          .forEach(function (a) { if (a[1]) r.setAttribute(a[0], a[1]); else r.removeAttribute(a[0]); });
        var names = ${JSON.stringify(Object.keys(themes.lichen))}, out = { page: read(r, names) };
        ${JSON.stringify(names)}.forEach(function (t) {
          var box = document.createElement('div');
          box.setAttribute('data-ulex-theme', t);
          document.body.append(box);
          out[t] = read(box, names);
          box.remove();
        });
        return out;`));
      const at = `browser ${c.scheme}, theme ${c.theme}, mode ${c.mode}`;
      for (const [where, tokens] of Object.entries(got)) {
        const want = themes[where === 'page' ? c.want : where];
        for (const [t, v] of Object.entries(want)) {
          if (tokens[t] !== v) wrong.push(`${at}, ${where}: ${t} is ${tokens[t]}, not ${v}`);
        }
      }
    }
  }, { scheme })));
  assert.deepEqual(wrong.slice(0, 12), []);
});

/* ULX-23: a pressed button inverts to its tone's ink, whatever its fill. */
suite('a pressed button reads as pressed, and an unpressed one does not', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const [on, off] = document.querySelectorAll('[data-ulex-group="button"] > [aria-pressed]');
      const a = getComputedStyle(on), b = getComputedStyle(off);
      return { onBg: a.backgroundColor, onColor: a.color, offBg: b.backgroundColor, offColor: b.color };
    });
    assert.equal(r.onBg, r.offColor, 'pressed fills with the ink the unpressed label uses');
    assert.notEqual(r.onColor, r.offColor, 'and its label changes to read on it');
    assert.equal(r.offBg, 'rgba(0, 0, 0, 0)', 'an unpressed outline button stays unfilled');
  });
});

/* A pressed-down button nudges; one in a group must not, or its edges leave
   the line its neighbours share. */
suite('a button in a group holds still while held down', async () => {
  await withGallery(async page => {
    const held = async sel => {
      const { x, y } = await page.evaluate(new Function(`
        var el = document.querySelector(${JSON.stringify(sel)});
        el.scrollIntoView({ block: 'center' });
        var r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };`));
      const at = (type, buttons) => page.send('Input.dispatchMouseEvent',
        { type, x, y, button: 'left', buttons, clickCount: 1 }, page.sessionId);
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 }, page.sessionId);
      await at('mousePressed', 1);
      const t = await page.evaluate(new Function(
        `return getComputedStyle(document.querySelector(${JSON.stringify(sel)})).translate;`));
      await at('mouseReleased', 0);
      return t;
    };
    assert.equal(await held('[data-ulex-group="button"] > button:last-child'), 'none', 'grouped');
    assert.notEqual(await held('#c-button button'), 'none', 'a button alone still nudges');
  });
});

suite('the current page is a chip, not an underline', async () => {
  await withPage(async page => {
    const r = await page.evaluate(() => {
      const a = document.querySelector('[data-ulex-nav] a[aria-current]');
      if (!a) return null;
      const probe = document.createElement('i');
      probe.style.color = 'var(--ulex-current-fill)';
      document.body.append(probe);
      const want = getComputedStyle(probe).color;
      probe.remove();
      const cs = getComputedStyle(a);
      return { bg: cs.backgroundColor, want, shadow: cs.boxShadow, weight: cs.fontWeight };
    });
    assert.ok(r, 'the shell example has a nav with a current item');
    assert.equal(r.bg, r.want, 'filled with --ulex-current-fill');
    assert.equal(r.shadow, 'none', 'no rule beneath it');
    assert.ok(+r.weight >= 600, 'and semibold, so colour is not the only channel');
  });
});

suite('menu items read down their left edge', async () => {
  await withGallery(async page => {
    const j = await page.evaluate(() =>
      getComputedStyle(document.querySelector('[popover][role="menu"] > button')).justifyContent);
    assert.ok(['flex-start', 'flow-start', 'start', 'normal'].includes(j), `menu items are ${j}, not centred`);
  });
});

/* A theme is colour and character; sizes and spacing are the contract's. */
suite('changing theme changes no text size or spacing', async () => {
  await withGallery(async page => {
    const read = theme => page.evaluate(new Function(`
      document.documentElement.setAttribute('data-ulex-theme', '${theme}');
      var cs = getComputedStyle(document.documentElement), out = {};
      ['text-1','text-2','text-3','text-4','text-5','text-6','text-7','text-8','text-min',
       'space-1','space-2','space-3','space-4','space-6','space-8','row-h','measure','leading']
        .forEach(function (t) { out[t] = cs.getPropertyValue('--ulex-' + t).trim(); });
      return out;`));
    const lichen = await read('lichen');
    assert.ok(Object.values(lichen).every(Boolean), 'every token is set');
    for (const t of ['granite', 'chalk']) assert.deepEqual(await read(t), lichen, t);
  });
});

suite('no text renders below 12px', async () => {
  const small = [];
  for (const url of [GALLERY, PAGE, DOCS, ...['board', 'review', 'review-results', 'review-eval']
    .map(f => pathToFileURL(join(ROOT, `examples/${f}.html`)).href)]) {
    await browser.page(url, async page => {
      small.push(...await page.evaluate(() => {
        const out = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const el = walk.currentNode.parentElement;
          if (!walk.currentNode.data.trim() || el.closest('script, style, svg')) continue;
          const px = parseFloat(getComputedStyle(el).fontSize);
          if (px < 12) out.add(`${location.pathname.split('/').pop()}: ${el.outerHTML.slice(0, 90)} at ${px}px`);
        }
        return [...out];
      }));
    });
  }
  assert.deepEqual(small, []);
});

/* A table in main is a block, so it can scroll; its rows still reach the
   border, and a wide one still scrolls inside itself. */
suite('a table fills its box, and scrolls when it cannot fit', async () => {
  const text = pathToFileURL(join(ROOT, 'examples/review.html')).href;
  const wide = pathToFileURL(join(ROOT, 'examples/board.html')).href;
  const measure = page => page.evaluate(() => {
    const t = document.querySelector('main table'), row = t.querySelector('tbody tr');
    return { gap: t.getBoundingClientRect().right - row.getBoundingClientRect().right,
             scrolls: t.scrollWidth > t.clientWidth,
             page: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  await browser.page(text, async page => {
    const r = await measure(page);
    assert.ok(Math.abs(r.gap) <= 2, `rows stop ${r.gap}px short of the border`);
    assert.equal(r.scrolls, false);
  }, { viewport: { width: 1300, height: 900 } });
  await browser.page(wide, async page => {
    const r = await measure(page);
    assert.equal(r.scrolls, true, 'a narrow table scrolls itself');
    assert.ok(r.page <= 0, 'and not the page');
  }, { viewport: { width: 320, height: 800 } });
});

suite('a page with no theme, or an unknown one, is still sans', async () => {
  await withGallery(async page => {
    const f = await page.evaluate(() => {
      document.documentElement.setAttribute('data-ulex-theme', 'no-such-theme');
      return getComputedStyle(document.body).fontFamily;
    });
    assert.match(f, /sans-serif/, `body font is ${f}`);
  });
});

suite('the pagination items share one line', async () => {
  await browser.page(GALLERY, async page => {
    const tops = await page.evaluate(() => [...document.querySelectorAll('#c-pagination li > *')].map(e => e.getBoundingClientRect().top));
    assert.equal(new Set(tops).size, 1, `tops: ${tops}`);
  });
});

suite('native controls keep their size, and a select its arrow', async () => {
  await browser.page(GALLERY, async page => {
    const r = await page.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect();
      const field = document.querySelector('#c-field [data-ulex-field]');
      field.insertAdjacentHTML('beforeend', '<input type="checkbox" role="switch" id="t-switch" aria-label="t">');
      const bar = document.querySelector('#c-table [data-ulex-bar]').getBoundingClientRect();
      const cell = document.querySelector('#c-table td[data-ulex-cell="bar"]').getBoundingClientRect();
      return {
        check: box('#g-digitised').width,
        inField: box('#t-switch').width, alone: box('#c-switch input:not([data-ulex-size])').width,
        arrow: getComputedStyle(document.querySelector('#g-collection')).backgroundImage,
        barOff: Math.abs((bar.top + bar.bottom) - (cell.top + cell.bottom)) / 2,
      };
    });
    assert.equal(r.check, 16, 'a checkbox is not stretched to the target size');
    assert.equal(r.inField, r.alone, 'a switch in a field is still a switch');
    assert.match(r.arrow, /gradient/, 'a select shows that it opens');
    assert.ok(r.barOff <= 1, `a bar sits in the middle of its cell, off by ${r.barOff}px`);
  });
});

suite('the switcher applies a choice and remembers it', async () => {
  await withGallery(async page => {
    await page.evaluate(() => {
      const el = document.getElementById('g-sw-theme');
      el.value = 'granite';
      el.dispatchEvent(new Event('change'));
    });
    assert.equal(await page.evaluate(() =>
      document.documentElement.getAttribute('data-ulex-theme')), 'granite');

    await page.evaluate(() => { window.before = true; location.reload(); });
    assert.ok(await page.until(() => !window.before && document.readyState === 'complete'), 'reloads');
    assert.ok(await page.until(() =>
      document.documentElement.getAttribute('data-ulex-theme') === 'granite'), 'survives a reload');
    assert.ok(await page.until(() =>
      document.getElementById('g-sw-theme').value === 'granite'), 'and the control shows it');
  });
});

/* WCAG relative-luminance contrast of two computed rgb() colours. */
const CONTRAST = `function (a, b) {
  function lum(c) {
    var v = c.match(/[\\d.]+/g).slice(0, 3).map(function (x) {
      x = x / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  var l1 = lum(a), l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}`;

suite('highlighting marks tokens and leaves the copied text alone', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const code = document.querySelector('[data-ulex-code] code.language-python');
      const kinds = t => [...code.querySelectorAll(`[data-ulex-token="${t}"]`)].map(s => s.textContent);
      return { keyword: kinds('keyword'), string: kinds('string'), comment: kinds('comment'),
               fn: kinds('function'), text: code.textContent };
    });
    for (const k of ['def', 'import', 'return', 'None', 'if']) assert.ok(r.keyword.includes(k), `${k} is a keyword`);
    assert.ok(r.string.some(s => s.startsWith('f"https')), 'an f-string is one string');
    assert.ok(r.comment[0].startsWith('# Fetch'), 'the comment is a comment');
    assert.ok(r.fn.includes('shelfmark') && r.fn.includes('print'), 'calls are marked');
    assert.ok(!r.keyword.includes('shelfmark'), 'an identifier is not a keyword');
    assert.ok(r.text.startsWith('# Fetch one record') && r.text.includes('print(shelfmark(1400))'),
      'the text a copy would take is unchanged by highlighting');

    assert.equal(await page.evaluate(() =>
      document.querySelector('[data-ulex-code="numbered"] code').children.length), 4,
      'a numbered block keeps one span per line, so its counter still works');
  });
});

suite('every theme keeps raised elements readable', async () => {
  await withGallery(async page => {
    const bad = [];
    for (const theme of ['lichen', 'granite', 'chalk']) {
      await page.evaluate(new Function(`
        var root = document.documentElement;
        root.setAttribute('data-ulex-theme', '${theme}');`));
      /* The switch transitions its background, so reading it the moment the
         theme changes measures the fade from the previous theme. */
      await page.wait(50);
      await page.until(() => !document.getAnimations().some(a => a instanceof CSSTransition));
      const r = await page.evaluate(new Function(`
        var contrast = ${CONTRAST};
        var av = getComputedStyle(document.querySelector('[data-ulex-avatar]'));
        var sk = getComputedStyle(document.querySelector('[data-ulex-skeleton]'));
        var sw = getComputedStyle(document.querySelector('input[role=switch]:not(:checked)'));
        var bg = getComputedStyle(document.body).backgroundColor;
        return {
          avatar: contrast(av.color, av.backgroundColor),
          /* A placeholder should read as a faint shape, never a slab: it sits
             within a small step of the page, not at the far end of the scale. */
          skeleton: contrast(sk.backgroundColor, bg),
          switchOff: contrast(sw.backgroundColor, bg),
        };`));
      if (r.avatar < 7) bad.push(`${theme} avatar initials ${r.avatar.toFixed(2)}:1`);
      if (r.skeleton > 1.5) bad.push(`${theme} skeleton ${r.skeleton.toFixed(2)}:1 against the page`);
      if (r.switchOff > 1.5) bad.push(`${theme} an off switch is ${r.switchOff.toFixed(2)}:1 against the page, so it reads as on`);
    }
    assert.deepEqual(bad, []);
  });
});

suite('a dialog wrapped in a form is padded', async () => {
  await withGallery(async page => {
    await page.click('#g-dialog-open');
    await page.wait(150);
    const pad = await page.evaluate(() =>
      ['header', 'p', 'footer'].map(t =>
        parseFloat(getComputedStyle(document.querySelector('#g-dialog form > ' + t)).paddingInlineStart)));
    assert.ok(pad.every(p => p > 0), `header, body and footer are all padded: ${pad.join(', ')}`);
  });
});

suite('a sticky table header never covers the first row', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const t = document.querySelector('table[data-ulex-sticky-head]');
      t.scrollIntoView({ block: 'center' });
      return { head: t.querySelector('thead').getBoundingClientRect().bottom,
               row: t.querySelector('tbody tr').getBoundingClientRect().top };
    });
    assert.ok(r.row >= r.head - 1, `first row starts at ${r.row}, below the header at ${r.head}`);
  });
});

suite('a switch is as tall as its size, and its thumb fits its track', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const box = sel => {
        const el = document.querySelector('#c-switch ' + sel);
        const b = el.getBoundingClientRect(), t = getComputedStyle(el, '::before');
        return { h: b.height, thumb: parseFloat(t.height) };
      };
      return {
        sm: box('input[data-ulex-size="sm"]'),
        md: box('input[role=switch]:not([data-ulex-size])'),
        lg: box('input[data-ulex-size="lg"]'),
      };
    });
    assert.ok(r.sm.h < r.md.h && r.md.h < r.lg.h, `heights grow with size: ${r.sm.h}, ${r.md.h}, ${r.lg.h}`);
    for (const [k, v] of Object.entries(r)) {
      /* The thumb sits inside the track with a 2px gap and a 1px border each side. */
      assert.equal(v.h - v.thumb, 6, `${k}: thumb ${v.thumb}px in a ${v.h}px track`);
    }
  });
});

suite('a button group is rounded at its ends and square between', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('[data-ulex-group="button"] > button')];
      const rad = (b, c) => parseFloat(getComputedStyle(b)[c]);
      return { first: rad(bs[0], 'borderTopLeftRadius'), last: rad(bs.at(-1), 'borderBottomRightRadius'),
               inner: rad(bs[0], 'borderTopRightRadius') + rad(bs[1], 'borderTopLeftRadius') };
    });
    assert.ok(r.first > 0 && r.last > 0, `ends are rounded: ${r.first}, ${r.last}`);
    assert.equal(r.inner, 0, 'the joins between buttons are square');
  });
});

suite('a table caption is inset like its cells', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const t = document.querySelector('#c-table table');
      const cap = t.querySelector('caption').getBoundingClientRect();
      const text = document.createRange(); text.selectNodeContents(t.querySelector('caption'));
      const cell = t.querySelector('thead th');
      return { capInset: text.getBoundingClientRect().left - t.getBoundingClientRect().left,
               cellInset: parseFloat(getComputedStyle(cell).paddingLeft) };
    });
    assert.ok(r.capInset >= r.cellInset, `caption text is ${r.capInset}px in; cells are ${r.cellInset}px`);
  });
});

suite('inline code is a chip, and highlights when it names a language', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const plain = [...document.querySelectorAll('#c-prose p code')].find(c => !c.className);
      const lang = document.querySelector('#c-prose code.language-python');
      const cs = getComputedStyle(plain);
      return { bg: cs.backgroundColor, pad: parseFloat(cs.paddingLeft), mono: /mono|consol|menlo/i.test(cs.fontFamily),
               plainTokens: plain.querySelectorAll('[data-ulex-token]').length,
               langTokens: [...lang.querySelectorAll('[data-ulex-token]')].map(t => t.dataset.ulexToken) };
    });
    assert.ok(r.bg !== 'rgba(0, 0, 0, 0)' && r.pad > 0 && r.mono, 'plain inline code is a mono chip');
    assert.equal(r.plainTokens, 0, 'without a language nothing is guessed');
    assert.ok(r.langTokens.includes('function') && r.langTokens.includes('number'), 'a named language highlights inline');
  });
});

/* Found by the skill evaluation: danger + strong rendered as plain text. */
suite('strong emphasis adds weight and keeps the tone; quiet mutes it', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const t = document.createElement('table');
      t.innerHTML = `<tbody><tr>
        <td data-ulex-cell="numeric" data-ulex-tone="danger">1</td>
        <td data-ulex-cell="numeric" data-ulex-tone="danger" data-ulex-emphasis="strong">2</td>
        <td data-ulex-cell="numeric" data-ulex-tone="danger" data-ulex-emphasis="quiet">3</td>
      </tr></tbody>`;
      document.querySelector('main').append(t);
      const [plain, strong, quiet] = [...t.querySelectorAll('td')].map(getComputedStyle);
      return { plain: plain.color, strong: strong.color, strongWeight: strong.fontWeight,
               quiet: quiet.color };
    });
    assert.equal(r.strong, r.plain, 'danger + strong keeps the danger colour');
    assert.equal(r.strongWeight, '600', 'and gets louder in weight');
    assert.notEqual(r.quiet, r.plain, 'danger + quiet is muted');
  });
});

suite('callouts mark their tone with a symbol and an even border', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const tones = ['danger', 'success', 'warning', 'info'];
      const box = document.createElement('div');
      box.innerHTML = ['alert', 'toast', 'admonition', 'card'].map(c => [...tones, 'neutral', 'accent'].map(t =>
        `<div data-ulex-${c} data-ulex-tone="${t}"><p data-ulex-admonition-title>x</p></div>`).join('')).join('');
      document.querySelector('main').append(box);
      const out = {};
      for (const c of ['alert', 'toast', 'admonition', 'card']) {
        const els = [...box.querySelectorAll(`[data-ulex-${c}]`)];
        const mark = e => getComputedStyle(c === 'admonition' ? e.firstElementChild : e, '::before');
        out[c] = {
          uneven: els.filter(e => { const s = getComputedStyle(e); return s.borderLeftWidth !== s.borderRightWidth; }).length,
          shapes: new Set(els.slice(0, 4).map(e => mark(e).maskImage).filter(m => m.startsWith('url'))).size,
          none: els.slice(4).map(e => mark(e).content).join(),
        };
      }
      box.remove();
      return out;
    });
    for (const [c, v] of Object.entries(r)) {
      assert.equal(v.uneven, 0, `${c}: no bar down one side`);
      assert.equal(v.shapes, c === 'card' ? 0 : 4, `${c}: a different symbol for each tone`);
      assert.equal(v.none, 'none,none', `${c}: neutral and accent have no symbol`);
    }
  });
});

suite('alert symbols line up, whatever the fill', async () => {
  await withGallery(async page => {
    const xs = await page.evaluate(() => {
      const box = document.createElement('div');
      box.innerHTML = ['', 'soft', 'solid', 'outline', 'ghost'].map(f =>
        `<div data-ulex-alert data-ulex-tone="info" ${f && `data-ulex-fill="${f}"`}><span>x</span></div>`).join('') +
        '<div data-ulex-admonition data-ulex-tone="info"><p data-ulex-admonition-title><span>x</span></p></div>';
      document.querySelector('main').append(box);
      const at = [...box.querySelectorAll('span')].map(e => e.getBoundingClientRect().left);
      box.remove();
      return at;
    });
    assert.equal(new Set(xs).size, 1, `text starts at ${xs.join(', ')}`);
  });
});

suite('a callout\'s symbol sits on the first line of a title that wraps', async () => {
  const r = await probe(['details', 'div'].map(t => `<${t} data-ulex-admonition data-ulex-tone="warning" style="inline-size:14rem">
      <${t === 'details' ? 'summary' : 'p'} data-ulex-admonition-title><span>A title long enough to run to a second line or a third</span></${t === 'details' ? 'summary' : 'p'}><p>x</p></${t}>`).join(''),
    page => page.evaluate(() => [...document.querySelectorAll('[data-ulex-admonition-title]')].map(t => {
      const s = getComputedStyle(t, '::before'), line = parseFloat(getComputedStyle(t).lineHeight), text = t.querySelector('span').getBoundingClientRect();
      return { lines: Math.round(text.height / line), align: getComputedStyle(t).alignItems, shift: s.translate, top: text.top - t.getBoundingClientRect().top };
    })));
  for (const v of r) {
    assert.ok(v.lines > 1, 'the title wraps');
    assert.match(v.align, /baseline/);
    assert.ok(v.top < 4, `the text starts ${v.top}px down`);
  }
});

suite('hidden text does not widen a button', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const w = html => {
        const b = document.createElement('button');
        b.innerHTML = html;
        document.querySelector('main').append(b);
        const n = b.getBoundingClientRect().width;
        b.remove();
        return n;
      };
      const h = '<span data-ulex-visually-hidden> the Maps collection</span>';
      return { plain: w('Delete'), after: w(`Delete${h}\n  `), before: w(`\n${h}Delete`),
               icon: w('<i>x</i>Delete'), iconHidden: w(`<i>x</i>Delete${h}\n`) };
    });
    assert.equal(r.after, r.plain);
    assert.equal(r.before, r.plain);
    assert.equal(r.iconHidden, r.icon);
  });
});

/* What is painted, and takes the pointer, in the middle of an element. */
const onTop = (page, selector) => page.evaluate(new Function(`
  const el = document.querySelector(${JSON.stringify(selector)}), r = el.getBoundingClientRect();
  return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));`));

suite('a toast can be seen and dismissed while a modal dialog is open, and outlives it', async () => {
  await withGallery(async page => {
    await page.evaluate(() => { window.ulex.toast('Before', { duration: 0 }); });
    await page.click('#g-dialog-open');
    assert.ok(await page.until(() => document.querySelector('dialog [data-ulex-toast]')), 'an earlier toast joins the dialog');
    await page.evaluate(() => { window.ulex.toast('During', { duration: 0 }); });
    await page.wait(400);
    assert.ok(await onTop(page, '[data-ulex-toast-close]'), 'on top of the dialog');
    const r = await page.evaluate(() => {
      const b = document.querySelector('[data-ulex-toast]').getBoundingClientRect();
      return [innerWidth - b.right, innerHeight - b.bottom];
    });
    assert.ok(r.every(gap => gap >= 0 && gap < 40), `in the corner of the page, not of the dialog: ${r}`);
    await page.click('[data-ulex-toast-close]');
    assert.equal(await page.evaluate(() => document.querySelectorAll('[data-ulex-toast]').length), 1, 'dismissed');
    assert.ok(await page.evaluate(() => document.querySelector('#g-dialog').open), 'and the dialog stays');
    await page.press('Escape');
    assert.ok(await page.until(() => document.querySelector('body > [data-ulex-toast-placement] [data-ulex-toast]')), 'back on the page');
    await page.wait(400);
    assert.ok(await onTop(page, '[data-ulex-toast-close]'), 'and still showing');
  });
});

suite('closing a toast from the keyboard keeps focus: the next toast, then where it was', async () => {
  await withGallery(async page => {
    const steps = await page.evaluate(() => {
      const start = document.querySelector('#g-toast-ok'), out = [];
      start.focus();
      window.ulex.toast('One', { duration: 0 });
      window.ulex.toast('Two', { duration: 0 });
      document.querySelector('[data-ulex-toast-close]').focus();
      for (let i = 0; i < 2; i++) {
        document.activeElement.click();
        out.push(document.activeElement === start ? 'start' : document.activeElement.closest('[data-ulex-toast]') ? 'toast' : 'lost');
      }
      return out;
    });
    assert.deepEqual(steps, ['toast', 'start']);
  });
});

suite('a tooltip inside a modal dialog shows, keeps the author\'s description, and takes the first Escape', async () => {
  await withGallery(async page => {
    await page.evaluate(() => {
      const b = document.querySelector('#g-dialog footer button');
      b.id = 'tipped';
      b.setAttribute('data-ulex-tooltip', 'Keeps everything');
      b.setAttribute('aria-describedby', 'g-dialog-title');
    });
    await page.click('#g-dialog-open');
    await page.focus('#tipped');
    await page.wait(400);
    assert.ok(await onTop(page, '[data-ulex-tooltip-bubble]'), 'on top of the dialog');
    const described = () => page.evaluate(() => document.querySelector('#tipped').getAttribute('aria-describedby').split(' ').length);
    assert.equal(await described(), 2, 'added to the description');
    await page.press('Escape');
    assert.ok(await page.until(() => document.querySelector('[data-ulex-tooltip-bubble]').hidden), 'the tooltip goes');
    await page.wait(200);
    assert.ok(await page.evaluate(() => document.querySelector('#g-dialog').open), 'the dialog stays');
    assert.equal(await page.evaluate(() => document.querySelector('#tipped').getAttribute('aria-describedby')), 'g-dialog-title');
    await page.press('Escape');
    assert.ok(await page.until(() => !document.querySelector('#g-dialog').open), 'the second Escape closes it');
  });
});

suite('a tooltip is centred on its control right to left', async () => {
  await withGallery(async page => {
    const off = await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
      const b = document.createElement('button');
      b.textContent = 'A control';
      b.setAttribute('data-ulex-tooltip', 'Tip');
      b.style.cssText = 'position:fixed;left:300px;top:300px';
      document.body.append(b);
      window.ulex.tooltip.show(b);
      const mid = el => { const r = el.getBoundingClientRect(); return r.x + r.width / 2; };
      return Math.abs(mid(b) - mid(document.querySelector('[data-ulex-tooltip-bubble]')));
    });
    assert.ok(off <= 1, `${off}px off centre`);
  });
});

suite('an open menu stays beside its trigger as the page scrolls', async () => {
  await withGallery(async page => {
    await page.evaluate(() => {
      const menu = document.querySelector('[popover][role=menu]');
      const trigger = document.querySelector(`[popovertarget="${menu.id}"]`);
      window.gap = () => Math.round(menu.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom);
      trigger.scrollIntoView({ block: 'center', behavior: 'instant' });
      menu.showPopover();
    });
    await page.wait(100);
    await page.evaluate(() => {
      window.before = window.gap();
      scrollBy({ top: 80, behavior: 'instant' });
    });
    await page.wait(100);
    assert.ok(await page.until(() => window.gap() === window.before), 'the gap is what it was');
  });
});

suite('a long dialog scrolls with its title and actions in view, and the page behind stays put', async () => {
  await withGallery(async page => {
    await page.evaluate(() => {
      const p = document.querySelector('#g-dialog form > p');
      for (let i = 0; i < 100; i++) p.after(p.cloneNode(true));
      document.querySelector('#g-dialog-open').scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    await page.click('#g-dialog-open');
    await page.wait(400);
    const at = () => page.evaluate(() => {
      const d = document.querySelector('#g-dialog'), box = d.getBoundingClientRect();
      const inside = s => { const r = d.querySelector(s).getBoundingClientRect(); return r.top >= box.top && r.bottom <= box.bottom; };
      return { title: inside('h2'), actions: inside('footer'), scrolled: d.scrollTop, page: scrollY };
    });
    const wheel = (x, y, deltaY) => page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY }, page.sessionId);
    const first = await at();
    assert.ok(first.title && first.actions, 'both in view at first');
    assert.equal(first.scrolled, 0, 'opens at the top');
    const [x, y] = await page.evaluate(() => [innerWidth / 2, innerHeight / 2]);
    await wheel(x, y, 300);
    assert.ok(await page.until(() => document.querySelector('#g-dialog').scrollTop > 0), 'the body scrolls');
    await wheel(5, y, 300);
    await page.wait(400);
    const then = await at();
    assert.ok(then.title && then.actions, 'both still in view');
    /* Firefox does not let a backdrop hold the scroll: see 25-dialog.css. */
    if (ENGINE !== 'firefox') assert.equal(then.page, first.page, 'the page has not moved');
  });
});

suite('toast: polite and urgent share a corner without overlapping', async () => {
  await withPage(async page => {
    const boxes = await page.evaluate(() => {
      for (const tone of ['success', 'danger', 'success', 'warning']) window.ulex.toast(tone, { tone, duration: 0 });
      return [...document.querySelectorAll('[data-ulex-toast]')].map(t => {
        const { top, bottom, right } = t.getBoundingClientRect();
        return { top, bottom, right, h: innerHeight, w: document.documentElement.clientWidth };
      }).sort((a, b) => a.top - b.top);
    });
    boxes.slice(1).forEach((b, i) => assert.ok(b.top >= boxes[i].bottom, 'toasts are stacked'));
    const last = boxes.at(-1);
    assert.ok(last.h - last.bottom < 24 && last.w - last.right < 24, 'in the bottom right corner by default');
  });
});

/* ---------- rules held by the library's own CSS and scripts ---------- */

suite('controls are at least 24px each way [button/target-size] [tag/target-size] [switch/target-size]', async () => {
  await withGallery(async page => {
    assert.deepEqual(await page.evaluate(() =>
      [...document.querySelectorAll('button, a[data-ulex-button], a[data-ulex-tag], input[role=switch]')]
        .filter(e => e.checkVisibility())
        .map(e => {
          /* A switch is shorter than 24px and meets 2.5.8 by its spacing
             exception: its own margin keeps other targets out of the rest. */
          const r = e.getBoundingClientRect(), s = getComputedStyle(e);
          const kept = e.matches('[role=switch]') ? parseFloat(s.marginTop) + parseFloat(s.marginBottom) : 0;
          return { html: e.outerHTML.slice(0, 80), w: r.width, h: r.height + kept };
        })
        .filter(t => t.w < 24 || t.h < 24)
        .map(t => `${t.html} is ${t.w}x${t.h}`)), []);
  });
});

suite('a button grows with its text [button/no-fixed-height]', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const b = document.querySelector('#c-button button');
      const before = b.getBoundingClientRect().height;
      b.innerHTML = 'One<br>Two<br>Three';
      return { before, after: b.getBoundingClientRect().height, clipped: b.scrollHeight > b.clientHeight };
    });
    assert.ok(r.after > r.before, `still ${r.after}px`);
    assert.equal(r.clipped, false);
  });
});

suite('prose holds its measure and is never justified [prose/measure] [prose/never-justified]', async () => {
  await withGallery(async page => {
    const r = await page.evaluate(() => {
      const p = document.createElement('p');
      p.setAttribute('data-ulex-prose', '');
      p.textContent = 'word '.repeat(400);
      const box = document.createElement('div');
      box.style.width = '4000px';
      box.append(p);
      document.body.append(box);
      return { width: p.getBoundingClientRect().width, em: parseFloat(getComputedStyle(p).fontSize),
               align: getComputedStyle(p).textAlign };
    });
    assert.ok(r.width < 50 * r.em, `${r.width}px wide at ${r.em}px type`);
    assert.notEqual(r.align, 'justify');
  });
});

suite('a dialog closes on Escape and gives focus back [dialog/escape-closes] [dialog/focus-returns]', async () => {
  await withGallery(async page => {
    await page.click('#g-dialog-open');
    assert.ok(await page.until(() => document.querySelector('#g-dialog').open), 'open');
    await page.press('Escape');
    assert.ok(await page.until(() => !document.querySelector('#g-dialog').open), 'closed');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'g-dialog-open');
  });
});

suite('the skip link shows on focus, and focus is never under the nav [skipLink/visible-on-focus] [shell/focus-not-obscured]', async () => {
  await withPage(async page => {
    await page.press('Tab');
    const skip = await page.evaluate(() => {
      const r = document.activeElement.getBoundingClientRect();
      return { is: document.activeElement.hasAttribute('data-ulex-skip-link'),
               seen: r.width > 1 && r.height > 1 && r.top >= 0 && r.left >= 0 };
    });
    assert.deepEqual(skip, { is: true, seen: true });

    /* Backwards, because focus moving up the page is what lands under a sticky
       nav. */
    const hidden = await page.evaluate(() => {
      const nav = document.querySelector('[data-ulex-nav]');
      const out = [];
      for (const el of [...document.querySelectorAll('main :is(a[href], button, input, select, textarea, summary)')].reverse()) {
        if (!el.checkVisibility() || el.disabled) continue;
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' });
        el.focus();
        el.scrollIntoView({ block: 'start', behavior: 'instant' });
        const r = el.getBoundingClientRect(), n = nav.getBoundingClientRect();
        if (r.bottom <= n.bottom && r.top >= n.top) out.push(el.outerHTML.slice(0, 80));
      }
      return out;
    });
    assert.deepEqual(hidden, []);
  });
});

suite('the pointer can move onto a tooltip, and [title] is left alone [tooltip/hoverable] [tooltip/no-global-title]', async () => {
  await withPage(async page => {
    await page.hover('[data-ulex-tooltip]');
    await page.wait(60);
    await page.hover('[data-ulex-tooltip-bubble]');
    await page.wait(400);
    assert.equal(await page.evaluate(() =>
      document.querySelector('[data-ulex-tooltip-bubble]').hidden), false, 'still open');
  });
  for (const dir of ['src/css', 'src/css/docs']) {
    for (const f of readdirSync(join(ROOT, dir)).filter(f => f.endsWith('.css'))) {
      const css = readFileSync(join(ROOT, dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      assert.doesNotMatch(css, /\[title/, f);
    }
  }
});

/* ---------- random use ---------- */

/* The tests above each follow one path. These bugs live in the paths nobody
   thought to write down, so take a few hundred random steps and check what must
   hold after every one. A failure prints the steps that led to it, and
   ULEX_SEED replays them.

   Each seed plays with two components, not all of them. Spread over every
   action at once, the steps never reach a bug that needs three in a row. */
const press = k => [k, p => p.press(k)];
const ACTIONS = {
  toast: {
    'hover toast': p => p.hover('[data-ulex-toast]'),
    'focus toast': p => p.focus('[data-ulex-toast-close]'),
    'close toast': p => p.click('[data-ulex-toast-close]'),
  },
  tooltip: {
    'hover tip': p => p.hover('[data-ulex-tooltip]'),
    'focus tip': p => p.focus('[data-ulex-tooltip]'),
  },
  tabs: {
    'click tab': p => p.click('#i-rs'),
    'focus tab': p => p.focus('#u-py'),
    ...Object.fromEntries(['ArrowRight', 'ArrowLeft', 'End'].map(press)),
  },
  menu: {
    'open menu': p => p.click('[popovertarget="actions-menu"]'),
    ...Object.fromEntries(['ArrowDown', 'ArrowUp', 'Home', 'Enter'].map(press)),
  },
};
const ALWAYS = {
  'hover away': p => p.hover('h1'),
  wait: p => p.wait(200),
  ...Object.fromEntries(['Tab', 'Escape'].map(press)),
};

/* Runs in the page. Returns what is broken, in words. */
const INVARIANTS = () => {
  const bad = window.lost ??= [], state = [], $ = s => [...document.querySelectorAll(s)];
  for (const list of $('[role=tablist]')) {
    const tabs = [...list.querySelectorAll('[role=tab]')];
    const on = tabs.filter(t => t.getAttribute('aria-selected') === 'true');
    if (on.length !== 1) state.push(`${on.length} selected tabs`);
    if (tabs.filter(t => t.tabIndex === 0).length !== 1) state.push('not one tab stop');
    for (const t of tabs) {
      if (document.getElementById(t.getAttribute('aria-controls')).hidden === on.includes(t)) state.push('panel and tab disagree');
    }
  }
  for (const menu of $('[popover][role=menu]')) {
    const open = menu.matches(':popover-open');
    const said = document.querySelector(`[popovertarget="${menu.id}"]`).getAttribute('aria-expanded');
    if (said !== String(open)) state.push(`menu open is ${open}, aria-expanded says ${said}`);
  }
  const tip = document.querySelector('[data-ulex-tooltip-bubble]');
  const described = tip?.id ? $(`[aria-describedby="${tip.id}"]`).length : 0;
  if (tip && described !== (tip.hidden ? 0 : 1)) state.push(`tooltip hidden is ${tip.hidden}, described by ${described}`);
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) state.push('the page scrolls sideways');
  return [...bad, ...state];
};

/* Every pair of components, so each is tried with each. */
const PAIRS = Object.keys(ACTIONS).flatMap((a, i, all) => all.slice(i + 1).map(b => [a, b]));
for (const seed of process.env.ULEX_SEED ? [Number(process.env.ULEX_SEED)] : PAIRS.map((_, i) => i)) {
  const pair = PAIRS[seed % PAIRS.length];
  suite(`random use of ${pair.join(' and ')} breaks nothing (seed ${seed})`, async () => {
    const pick = random(seed);
    const actions = { ...ACTIONS[pair[0]], ...ACTIONS[pair[1]], ...ALWAYS };
    await withPage(async (page, errors) => {
      await page.evaluate(() => {
        /* Judge each toast as it goes, by the page's own clock: on a slow
           machine one can be let go and time out within a single step. */
        const on = (type, fn) => document.addEventListener(type, e => {
          const toast = e.target.closest?.('[data-ulex-toast]');
          if (toast) fn(toast, e);
        }, true);
        const hold = t => { t.held = true; };
        const free = t => { t.held = false; t.freed = performance.now(); };
        on('click', (t, e) => { if (e.target.closest('[data-ulex-toast-close]')) t.closed = true; });
        on('mouseenter', hold);
        on('focusin', hold);
        on('mouseleave', (t, e) => { if (e.target === t && !t.contains(document.activeElement)) free(t); });
        on('focusout', (t, e) => { if (!t.contains(e.relatedTarget) && !t.matches(':hover')) free(t); });
        new MutationObserver(records => {
          for (const t of records.flatMap(r => [...r.removedNodes])) {
            if (!t.matches?.('[data-ulex-toast]') || t.isConnected || t.closed) continue;
            if (t.held || performance.now() - t.freed < 140) (window.lost ??= []).push('a toast went while it was being read');
          }
        }).observe(document.body, { childList: true, subtree: true });
      });
      const steps = [];
      for (let i = 0; i < 60; i++) {
        /* Always one toast to act on, short-lived so its timer matters. */
        await page.evaluate(() => {
          if (!document.querySelector('[data-ulex-toast]')) window.ulex.toast('Saved', { duration: 150 });
        });
        const name = pick(Object.keys(actions));
        steps.push(name);
        /* Its target may have gone since: a toast expires by design. */
        await actions[name](page).catch(e => { if (!/no element matches|null/.test(e.message)) throw e; });
        await page.wait(30);
        /* The browser may report a change, such as a menu opening, a moment
           after making it, so allow the page to catch up. A toast lost while
           it was being read is remembered, and never forgiven. */
        let bad = await page.evaluate(INVARIANTS);
        for (let n = 0; bad.length && n < 20; n++) { await page.wait(50); bad = await page.evaluate(INVARIANTS); }
        bad = [...bad, ...errors];
        assert.deepEqual(bad, [], `after: ${steps.slice(-8).join(' > ')} (ULEX_SEED=${seed}, step ${i})`);
      }
    });
  });
}

/* Found by rebuilding a real app: each of these passed on pages written for ulex. */
const probe = (html, fn, width = 1000) => browser.page(GALLERY, async page => {
  await page.evaluate(new Function(`document.querySelector('main').innerHTML = ${JSON.stringify(html)};`));
  return fn(page);
}, { viewport: { width, height: 800 } });

suite('hidden hides, whatever the component sets', async () => {
  await browser.page(GALLERY, async page => {
    const shown = await page.evaluate(() => {
      document.querySelector('[data-ulex-nav]').insertAdjacentHTML('beforeend', '<a href="#x" hidden id="t-a">x</a>');
      document.querySelector('main').insertAdjacentHTML('beforeend',
        '<button hidden id="t-b">x</button><div data-ulex-stack hidden id="t-c">x</div>');
      return ['t-a', 't-b', 't-c'].filter(id => document.getElementById(id).getClientRects().length);
    });
    assert.deepEqual(shown, []);
  });
});

suite('a control in a table cell is styled, legible and level with its row', async () => {
  const r = await probe(`<table data-ulex-size="sm" aria-label="t"><thead><tr><th scope="col">Field</th><th scope="col">Tag</th><th scope="col">Type</th></tr></thead>
    <tbody><tr><th scope="row" id="name"><code>title</code></th><td><input id="i" aria-label="Tag"></td>
    <td><select id="s" aria-label="Type"><option>auto</option></select></td></tr></tbody></table>`, page => page.evaluate(() => {
      const ref = document.createElement('div');
      ref.innerHTML = '<div data-ulex-field><label for="r">x</label><input id="r"></div>';
      document.querySelector('main').append(ref);
      const look = id => { const s = getComputedStyle(document.getElementById(id)); return [s.backgroundColor, s.borderColor, s.borderRadius].join(); };
      const mid = e => { const b = e.getBoundingClientRect(); return (b.top + b.bottom) / 2; };
      return { same: look('i') === look('r') && look('s') === look('r'), width: document.getElementById('i').offsetWidth,
               off: Math.abs(mid(document.querySelector('#name code')) - mid(document.getElementById('i'))) };
    }));
  assert.ok(r.same, 'it looks as it does in a field');
  assert.ok(r.width >= 112, `${r.width}px wide`);
  assert.ok(r.off <= 2, `the label is ${r.off}px off the control's middle`);
});

suite('a table with no header row fills its box too', async () => {
  const gap = await probe('<table aria-label="t"><tbody><tr><th scope="row">Heading</th><td>Albani</td></tr></tbody></table>', page => page.evaluate(() => {
    const t = document.querySelector('main table');
    return t.getBoundingClientRect().right - t.querySelector('tr').getBoundingClientRect().right;
  }));
  assert.ok(Math.abs(gap) <= 2, `rows stop ${gap}px short`);
});

suite('hovering the selected tab does not fill it like a button', async () => {
  await probe('<div role="tablist" aria-label="t"><button role="tab" aria-selected="true" id="t1">One</button></div>', async page => {
    for (const theme of ['lichen', 'granite', 'chalk']) {
      await page.evaluate(new Function(`document.documentElement.setAttribute('data-ulex-theme', '${theme}')`));
      await page.hover('#t1');
      await page.wait(300);
      const [got, want] = await page.evaluate(() => {
        const d = document.createElement('div'); d.style.background = 'var(--ulex-surface-hi)'; document.body.append(d);
        const w = getComputedStyle(d).backgroundColor; d.remove();
        return [getComputedStyle(document.getElementById('t1')).backgroundColor, w];
      });
      assert.equal(got, want, theme);
    }
  });
});

suite('an alert lays its content out as a page would', async () => {
  const r = await probe(`<div data-ulex-alert data-ulex-tone="warning" role="alert"><strong id="a">Title</strong><p id="b">Text with a <a href="#x" id="l">link</a> in it.</p><button id="c">Fix</button></div>`,
    page => page.evaluate(() => ['a', 'b', 'c'].map(i => { const b = document.getElementById(i).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top)]; })));
  assert.equal(new Set(r.map(x => x[0])).size, 1, 'one left edge');
  assert.ok(r[0][1] < r[1][1] && r[1][1] < r[2][1], 'one under another');
});

suite('at 320px a dialog scrolls its table, and long buttons wrap, not the dialog', async () => {
  const r = await probe(`<dialog id="d" closedby="any" aria-label="t"><div><div data-ulex-group="button" role="group" aria-label="g"><button>Good enough and needs tweaks as well</button><button>All</button></div>
    <table aria-label="t"><thead><tr><th scope="col">Field</th><th scope="col">Tag</th><th scope="col">Skip</th></tr></thead><tbody><tr><td><code id="k">continued_from_previous</code></td><td><input aria-label="Tag"></td><td>no</td></tr></tbody></table></div></dialog>`,
    page => page.evaluate(() => {
      const d = document.getElementById('d'); d.showModal();
      return { over: d.scrollWidth - d.clientWidth, lines: document.getElementById('k').getClientRects().length };
    }), 320);
  assert.ok(r.over <= 0, `the dialog is ${r.over}px too wide`);
  assert.equal(r.lines, 1, 'an identifier is not split');
});

suite('a click outside closes a dialog that allows it, with or without closedby', async () => {
  const html = `<dialog id="any" closedby="any" aria-label="a" data-ulex-size="sm"><div><input aria-label="i" id="in"></div></dialog>
    <dialog id="form" closedby="closerequest" aria-label="b" data-ulex-size="sm"><div>Form</div></dialog>`;
  const script = readFileSync(join(ROOT, 'src/js/05-dialog.js'), 'utf8');
  const mouse = (page, type, x, y) => page.send('Input.dispatchMouseEvent',
    { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }, page.sessionId);
  for (const native of [true, false]) {
    await probe(html, async page => {
      if (!native) {
        await page.evaluate(new Function(`delete HTMLDialogElement.prototype.closedBy;
          document.querySelectorAll('dialog').forEach(d => { const was = d.getAttribute('closedby'); d.setAttribute('closedby', 'closerequest');
            d.getAttribute = n => n === 'closedby' ? was : Element.prototype.getAttribute.call(d, n); });
          ${script}`));
      }
      const open = id => page.evaluate(new Function(`return document.getElementById('${id}').open`));
      const show = id => page.evaluate(new Function(`document.getElementById('${id}').showModal()`));
      await show('any');
      const at = await page.evaluate(() => { const b = document.getElementById('in').getBoundingClientRect(); return [b.x + 5, b.y + 5]; });
      await mouse(page, 'mousePressed', ...at); await mouse(page, 'mouseReleased', 5, 5);
      assert.equal(await open('any'), true, 'a drag out of a field leaves it open');
      await mouse(page, 'mousePressed', ...at); await mouse(page, 'mouseReleased', ...at);
      assert.equal(await open('any'), true, 'a click inside leaves it open');
      await mouse(page, 'mousePressed', 5, 5); await mouse(page, 'mouseReleased', 5, 5);
      assert.ok(await page.until(() => !document.getElementById('any').open), `closed, native ${native}`);
      await show('form');
      await mouse(page, 'mousePressed', 5, 5); await mouse(page, 'mouseReleased', 5, 5);
      assert.equal(await open('form'), true, 'closerequest stays open');
    });
  }
});

suite('a control in a stack keeps its own width, and a dialog keeps its width when its content changes', async () => {
  const r = await probe('<div data-ulex-stack><button id="b">Edit</button><span data-ulex-tag id="t">now</span><div data-ulex-card id="c">x</div></div><dialog id="d" closedby="any" aria-label="d"><div id="in">x</div></dialog>',
    page => page.evaluate(() => {
      const w = id => document.getElementById(id).offsetWidth;
      const one = [w('b'), w('t'), w('c')];
      document.getElementById('d').showModal();
      const before = w('d'); document.getElementById('in').textContent = 'word '.repeat(200);
      return { one, before, after: w('d') };
    }));
  assert.ok(r.one[0] < 120 && r.one[1] < 120 && r.one[2] > 400, `widths ${r.one}`);
  assert.equal(r.before, r.after);
});

suite('fields fill a dialog, and a long word wraps in it', async () => {
  const r = await probe(`<dialog id="d" closedby="any" aria-label="d"><div><div data-ulex-field><label for="a">A</label><input id="a"></div>
    <div data-ulex-field><label for="b">B</label><textarea id="b"></textarea></div><p>${'pneumono'.repeat(12)}</p></div></dialog>`,
    page => page.evaluate(() => { const d = document.getElementById('d'); d.showModal();
      return [document.getElementById('a').offsetWidth, document.getElementById('b').offsetWidth, d.scrollWidth - d.clientWidth]; }));
  assert.equal(r[0], r[1]);
  assert.equal(r[2], 0, `${r[2]}px of sideways scroll`);
});

suite('the heading of a numeric column is set like the others', async () => {
  const f = await probe('<table aria-label="t"><thead><tr><th scope="col">A</th><th scope="col" data-ulex-cell="numeric">B</th></tr></thead><tbody><tr><td>x</td><td data-ulex-cell="numeric">1</td></tr></tbody></table>',
    page => page.evaluate(() => { document.documentElement.setAttribute('data-ulex-theme', 'lichen'); return [...document.querySelectorAll('main th')].map(e => getComputedStyle(e).fontFamily); }));
  assert.equal(f[0], f[1]);
});

suite('the copy button fits inside a block of one line', async () => {
  const gap = await withDocs(page => page.evaluate(() => {
    const block = document.querySelector('[data-ulex-code]:has([data-ulex-code-copy])');
    block.querySelector('code').textContent = 'uv tool install ulex';
    return block.getBoundingClientRect().bottom - block.querySelector('[data-ulex-code-copy]').getBoundingClientRect().bottom;
  }));
  assert.ok(gap >= 4, `${gap}px under the button`);
});

suite('a long title in the nav does not widen the page [1.4.10]', async () => {
  const over = await withPage(page => page.evaluate(() => {
    document.querySelector('[data-ulex-nav]').insertAdjacentHTML('beforeend',
      '<span style="flex:1 1 0;min-inline-size:0;overflow:hidden;white-space:nowrap">' + 'A long page title '.repeat(12) + '</span>');
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  }), { viewport: { width: 360, height: 800 } });
  assert.ok(over <= 0, `${over}px of sideways scroll`);
});

suite('a reading page: one centred column, text that steps with size, and headings nearer what they introduce', async () => {
  const r = await probe(`<div data-ulex-prose data-ulex-align="center" id="col"><p id="p">Text</p><h2 id="h">Part</h2><p id="q">Text</p>
      <pre id="pre"><code id="code">x</code></pre><nav data-ulex-pager aria-label="More" id="pager"><a href="/a">Older</a></nav></div>
      <p data-ulex-prose data-ulex-size="sm" id="sm">s</p><p data-ulex-prose data-ulex-size="lg" id="lg">l</p>`,
    page => page.evaluate(() => {
      const $ = id => document.getElementById(id), box = id => $(id).getBoundingClientRect(), size = id => parseFloat(getComputedStyle($(id)).fontSize);
      const main = document.querySelector('main').getBoundingClientRect();
      return { left: box('col').left - main.left, right: main.right - box('col').right, pager: box('pager').width - box('col').width,
        above: box('h').top - box('p').bottom, below: box('q').top - box('h').bottom, sizes: ['sm', 'p', 'lg'].map(size),
        fonts: [getComputedStyle($('pre')).fontFamily, getComputedStyle($('code')).fontFamily], codeSize: size('code') - size('pre') };
    }), 1280);
  assert.ok(r.left > 50 && Math.abs(r.left - r.right) < 2, `centred: ${r.left} ${r.right}`);
  assert.equal(r.pager, 0, 'the pager is as wide as the text');
  assert.ok(r.above > 1.5 * r.below, `above ${r.above}, below ${r.below}`);
  assert.ok(r.sizes[0] < r.sizes[1] && r.sizes[1] < r.sizes[2], `sizes ${r.sizes}`);
  assert.equal(r.fonts[0], r.fonts[1], 'code in a block takes the block\'s font');
  assert.equal(r.codeSize, 0);
});

/* Contrast of an element's text against whatever is painted behind it. */
const MEASURE = `window.contrast = el => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const px = v => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
  let b = el; while (px(getComputedStyle(b).backgroundColor)[3] < 255 && b.parentElement) b = b.parentElement;
  const l = v => px(v).slice(0, 3).map(x => x / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [l(getComputedStyle(el).color), l(getComputedStyle(b).backgroundColor)].sort((p, q) => q - p);
  return +((x + 0.05) / (y + 0.05)).toFixed(2);
}`;

suite('everything inside a solid alert, and in a region with its own theme, is readable [1.4.6]', async () => {
  const inside = '<p>Text <a href="#x">link</a> <code>code</code></p><button data-ulex-fill="outline">Retry</button><button data-ulex-fill="ghost">Hide</button><button>Go</button>';
  const regions = ['lichen', 'granite', 'chalk'].map(t => `<section data-ulex-theme="${t}">${inside}` +
    ['neutral', 'accent', 'danger', 'success', 'warning', 'info'].map(n => `<div data-ulex-alert role="status" data-ulex-tone="${n}" data-ulex-fill="solid">${inside}</div>`).join('') +
    `<div data-ulex-card>${inside}</div></section>`).join('');
  const low = await probe(regions + `<section data-ulex-theme="lichen" data-ulex-card>${inside}</section>`, async page => {
    await page.evaluate(new Function(MEASURE));
    return page.evaluate(() => ['granite', 'chalk'].flatMap(outer => {
      document.documentElement.setAttribute('data-ulex-theme', outer);
      return [...document.querySelectorAll('main :is(p, a, code, button)')].map(e => [contrast(e), outer,
        e.closest('section').getAttribute('data-ulex-theme'), e.closest('[data-ulex-alert]')?.getAttribute('data-ulex-tone'), e.outerHTML.slice(0, 40)]).filter(r => r[0] < 7);
    }));
  });
  assert.deepEqual(low, []);
});

const TABS = '<div role="tablist" aria-label="t" id="tl">' + ['a', 'b', 'c'].map(k =>
  `<button role="tab" id="t-${k}" aria-controls="p-${k}" aria-selected="${k === 'a'}"${k === 'b' ? ' disabled' : ''}>${k}</button>`).join('') + '</div>' +
  ['a', 'b', 'c'].map(k => `<div role="tabpanel" id="p-${k}">${k}</div>`).join('');

suite('tabs step over a disabled tab, leave modified arrows alone, and follow the writing direction', async () => {
  await probe(TABS, async page => {
    const on = () => page.evaluate(() => document.activeElement.id + ' ' + document.querySelector('main [aria-selected="true"]').id);
    const arrow = (key, mods = {}) => page.evaluate(new Function(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', ${JSON.stringify({ key, bubbles: true, cancelable: true, ...mods })}))`));
    await page.evaluate(() => { const l = document.getElementById('tl'); ulex.tabs.init(l); ulex.tabs.init(l); document.getElementById('t-a').focus(); });
    await arrow('ArrowRight', { altKey: true });
    assert.equal(await on(), 't-a t-a');
    await arrow('ArrowRight');
    assert.equal(await on(), 't-c t-c');
    await page.evaluate(() => { document.getElementById('tl').dir = 'rtl'; });
    await arrow('ArrowRight');
    assert.equal(await on(), 't-a t-a');
  });
});

suite('a tooltip goes when its control does', async () => {
  const left = await probe('<button data-ulex-tooltip="Tip" id="b">x</button><p id="p">y</p>', page => page.evaluate(() => {
    const over = id => document.getElementById(id).dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    over('b');
    const shown = !document.querySelector('[role="tooltip"]').hidden;
    document.getElementById('b').remove(); over('p');
    return [shown, !document.querySelector('[role="tooltip"]').hidden];
  }));
  assert.deepEqual(left, [true, false]);
});

suite('a menu shared by two buttons opens at the one pressed, and scrolls when it is taller than the window', async () => {
  const menu = id => `<div popover role="menu" id="${id}">${'<button role="menuitem">Item</button>'.repeat(40)}</div>`;
  const r = await probe(`<div data-ulex-stack><button popovertarget="m" id="one">One</button><button popovertarget="m" id="two">Two</button></div>${menu('m')}`, async page => {
    await page.evaluate(() => document.getElementById('two').click());
    await page.wait(100);
    /* WebKit scrolls to the focused item a moment later. */
    await page.evaluate(() => document.getElementById('m').lastElementChild.focus());
    await page.wait(100);
    return page.evaluate(() => {
      const m = document.getElementById('m'), b = m.getBoundingClientRect();
      return { expanded: ['one', 'two'].map(i => document.getElementById(i).getAttribute('aria-expanded')), top: b.top, bottom: b.bottom,
        last: m.lastElementChild.getBoundingClientRect().bottom, h: innerHeight };
    });
  });
  assert.deepEqual(r.expanded, ['false', 'true']);
  assert.ok(r.top >= 0 && r.bottom <= r.h && r.last <= r.h, JSON.stringify(r));
});

suite('toasts outlive a dialog taken off the page, and are read one at a time', async () => {
  const r = await probe('<dialog id="d" closedby="any" aria-label="d"><p>x</p></dialog>', async page => {
    await page.evaluate(() => { const d = document.getElementById('d'); d.showModal(); ulex.toast('Saved', { duration: 0 }); });
    await page.wait(50);
    await page.evaluate(() => { document.getElementById('d').remove(); });
    await page.wait(50);
    return page.evaluate(() => { const t = document.querySelector('[data-ulex-toast]');
      return [!!t && t.getClientRects().length > 0, t && t.parentNode.getAttribute('aria-atomic')]; });
  });
  assert.deepEqual(r, [true, 'false']);
});

suite('copying a numbered block keeps its lines, and the button says it copied', async () => {
  const r = await withDocs(async page => {
    await page.evaluate(() => {
      const src = document.querySelector('[data-ulex-code]:has([data-ulex-code-copy])');
      src.setAttribute('data-ulex-code', 'numbered');
      src.querySelector('pre').innerHTML = '<code><span>one</span><span>two</span></code>';
      navigator.clipboard.writeText = t => { window.copied = t; return Promise.resolve(); };
      window.b = src.querySelector('[data-ulex-code-copy]'); b.click();
    });
    await page.wait(50);
    return page.evaluate(() => [window.copied, b.getAttribute('aria-label')]);
  });
  assert.deepEqual(r, ['one\ntwo', 'Copied']);
});

suite('a meter is round at both ends', async () => {
  if (ENGINE === 'webkit') return;   /* it does not report the style of a meter's parts */
  const r = await probe('<meter id="m" value="0.5" aria-label="m"></meter>', page => page.evaluate(() => {
    const part = CSS.supports('selector(::-moz-meter-bar)') ? '::-moz-meter-bar' : '::-webkit-meter-optimum-value';
    return getComputedStyle(document.getElementById('m'), part).borderTopRightRadius;
  }));
  assert.ok(parseFloat(r) > 0, `the fill's corner is ${r}`);
});

suite('in forced colours a bar is still drawn, and one tab is marked', async () => {
  if (ENGINE === 'webkit') return;   /* it has no forced colours */
  const r = await probe(TABS + '<progress id="pr" value="1" max="2" aria-label="p"></progress>', async page => {
    await page.media([{ name: 'forced-colors', value: 'active' }]);
    /* The colours fade in. */
    await page.until(() => new Set(['t-a', 't-c'].map(i => getComputedStyle(document.getElementById(i)).borderBlockEndColor)).size === 2);
    return page.evaluate(() => ({ adjust: getComputedStyle(document.getElementById('pr')).forcedColorAdjust,
      rules: ['t-a', 't-c'].map(i => getComputedStyle(document.getElementById(i)).borderBlockEndColor) }));
  });
  assert.equal(r.adjust, 'none');
  assert.notEqual(r.rules[0], r.rules[1]);
});

test('the bundles load without a page, and only start once', async () => {
  for (const f of ['ulex', 'ulex-docs']) {
    const src = readFileSync(join(ROOT, `dist/${f}.js`), 'utf8');
    assert.doesNotThrow(() => new Function('document', 'window', src)(undefined, undefined), f);
    const untouched = new Proxy({}, { get() { throw new Error(`${f} started twice`); } });
    new Function('document', 'window', src)(untouched, { ulex: { started: true, docsStarted: true } });
  }
});

/* ---------- ulex.check ---------- */

const CHECK = readFileSync(join(ROOT, 'dist/ulex-check.js'), 'utf8');
const withCheck = async page => { await page.evaluate(new Function(CHECK)); return page; };
const said = f => `${f.severity} ${f.rule} ${f.message}`;

suite('ulex.check says what the linter says of the same markup', async () => {
  /* Parsed by the browser and never rendered, so no script changes it first. */
  const pages = [...Object.values(BROKEN),
    '<button data-ulex-varient="danger">Delete</button>', '<button data-ulex-tone="primary">Save</button>',
    '<button class="outline">Save</button>', '<div data-ulex-skeleton="line" aria-hidden="true" style="--ulex-skeleton-w: wide"></div>', '<p style="color: red">Red</p>', '<p id="a">A</p><p id="a">B</p>',
    '<label for="gone">Name</label>', '<a href="/" title="Home page">Home</a>', '<input>', '<p>R&amp;copy; D</p>',
    '<main data-ulex-main><div>A</div><div>B</div></main>', '<div><style>p { color: red }</style></div>',
    '<svg viewBox="0 0 1 1"><linearGradient id="g"/></svg><noscript><p class="x">No</p></noscript>',
  ].map(b => `<!doctype html><html lang="en"><head><title>T</title></head><body>${b}</body></html>`);
  for (const f of ['gallery', 'shell', 'review', 'matrix']) pages.push(readFileSync(join(ROOT, `examples/${f}.html`), 'utf8'));
  await withPage(async page => {
    await withCheck(page);
    const live = await page.evaluate(new Function(`return ${JSON.stringify(pages)}.map(p =>
      ulex.check(new DOMParser().parseFromString(p, 'text/html')).map(({ element, where, ...f }) => f));`));
    pages.forEach((p, i) => assert.deepEqual(live[i].map(said).sort(), lintSource(p).map(said).sort(), p.slice(0, 300)));
  });
});

suite('ulex.check finds nothing wrong in what ulex\'s own scripts do to a page', async () => {
  for (const url of [PAGE, DOCS, GALLERY]) {
    await browser.page(url, async page => {
      await withCheck(page);
      await page.evaluate(() => {
        window.ulex.toast?.('Saved', { duration: 0 });
        window.ulex.toast?.('Failed', { duration: 0, tone: 'danger' });
        document.querySelector('[popovertarget]')?.click();
      });
      if (await page.evaluate(() => !!document.querySelector('[data-ulex-tooltip]'))) {
        await page.focus('[data-ulex-tooltip]');
        await page.until(() => !!document.querySelector('[data-ulex-tooltip-bubble]:not([hidden])'));
      }
      assert.deepEqual(await page.evaluate(() => ulex.check().map(f => `${f.where}: ${f.rule} ${f.message}`)), [], url);
    });
  }
});

suite('ulex.check reports on one element, or one not on the page, and knows an extension', async () => {
  const extension = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/extension/ulex.extend.json'), 'utf8'));
  await probe('<div data-ulex-stack><label for="n">Name</label><div id="part"><input id="n"><p>One</p><p data-ulex-tone="danger">Two</p></div>' +
      '<button data-ulex-tone="loud">Out</button></div>', async page => {
    await withCheck(page);
    const r = await page.evaluate(new Function(`
      const part = ulex.check(document.getElementById('part'));
      const loose = document.createElement('div');
      loose.innerHTML = '<label for="elsewhere">Name</label>';
      const own = document.createElement('div');
      own.setAttribute('data-${extension.prefix}-nonsense', '');
      return { part: part.map(f => [f.rule, f.where, document.querySelector(f.where) === f.element]),
        loose: ulex.check(loose).map(f => [f.rule, f.severity]),
        without: ulex.check(own).length,
        own: ulex.check(own, { extensions: [${JSON.stringify(extension)}] }).map(f => f.message) };`));
    assert.deepEqual(r.part, [['axis-on-unknown-component', '#part > p:nth-of-type(2)', true]], 'its label is outside, and counts');
    assert.deepEqual(r.loose, [['missing-reference', 'warn']], 'the target may be where it will be put');
    assert.equal(r.without, 0, 'an undeclared prefix is not ulex\'s to judge');
    assert.match(r.own[0], /is not declared in the ".+" extension/);
  });
});

/* ---------- run ---------- */

describe('in a browser', { concurrency: Math.max(1, Math.floor(availableParallelism() * 0.75)), skip: !EXE }, () => {
  before(async () => { browser = await launch(EXE); });
  after(async () => { await browser?.close(); });
  for (const [name, fn] of cases) test(name, fn);
});
