/**
 * The same page interface as test/cdp.mjs, for Firefox and for WebKit, which
 * is Safari's engine. Used when ULEX_ENGINE names one of them.
 *
 * Neither speaks CDP, so this needs Playwright and its own builds of both. It
 * is not a dependency: CI installs it for this job alone, and `make browser`
 * uses Chrome and needs nothing.
 */
import { createRequire } from 'node:module';
import { Session } from './cdp.mjs';

const ENGINE = process.env.ULEX_ENGINE;

/* require, so that NODE_PATH can point at a copy outside the repository. */
const playwright = createRequire(import.meta.url)('playwright');
if (!['firefox', 'webkit'].includes(ENGINE)) {
  throw new Error(`ULEX_ENGINE is "${ENGINE}": use firefox or webkit, or leave it unset for Chrome`);
}

export const findBrowser = () => ENGINE;

class PlaywrightSession extends Session {
  constructor(page) {
    super(null, null, null);
    this.page = page;
    this.send = this.dispatch;
  }

  evaluate(fn) { return this.page.evaluate(`(${fn.toString()})()`); }

  press(key) { return this.page.keyboard.press(key); }

  media(features) {
    const camel = s => s.replace('prefers-', '').replace(/-(.)/g, (_, c) => c.toUpperCase());
    return this.page.emulateMedia(Object.fromEntries(features.map(f => [camel(f.name), f.value])));
  }

  /** The one CDP message the tests send themselves. */
  async dispatch(method, { type, x, y, deltaX, deltaY }) {
    if (method !== 'Input.dispatchMouseEvent') throw new Error(`${method} is not translated for Playwright`);
    const { mouse } = this.page;
    await mouse.move(x, y);
    if (type === 'mousePressed') await mouse.down();
    if (type === 'mouseReleased') await mouse.up();
    if (type === 'mouseWheel') await mouse.wheel(deltaX, deltaY);
  }
}

export async function launch() {
  /* One page at a time in each browser, because these engines have one focused
     page between them and the tests run several at once. */
  const all = [], idle = [];
  async function page(url, fn, { viewport = { width: 1200, height: 900 }, scripts = true, scheme = 'dark' } = {}) {
    let browser = idle.pop();
    if (!browser) all.push(browser = await playwright[ENGINE].launch());
    const context = await browser.newContext({ viewport, colorScheme: scheme, javaScriptEnabled: scripts });
    try {
      const p = await context.newPage();
      const session = new PlaywrightSession(p);
      p.on('pageerror', e => session.errors.push(e.stack || String(e)));
      p.on('console', m => {
        if (['error', 'warning'].includes(m.type())) session.console.push(`${m.type()}: ${m.text()}`);
      });
      await p.goto(url);
      await session.wait(250);
      return await fn(session, session.errors);
    } finally {
      await context.close();
      idle.push(browser);
    }
  }
  return { page, close: () => Promise.all(all.map(b => b.close())) };
}
