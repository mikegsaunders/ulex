/**
 * A minimal Chrome DevTools Protocol driver, so the behavioural tests need
 * nothing installed but a browser the machine already has.
 *
 * The alternative was playwright-core, which is a hundred megabytes and a
 * second copy of Chromium to keep current, for six tests that want four
 * verbs: navigate, evaluate, move the mouse, press a key. Node 22 has a
 * WebSocket client in the standard library, and CDP is a JSON protocol over
 * it, so the whole driver is this file and it has no dependencies.
 *
 * A DOM shim was never an option: half of what these tests assert is layout
 * — where a tooltip lands, whether the page overflows — and a shim has no
 * layout engine to ask.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Where a browser we can drive is likely to be, most specific first. */
const CANDIDATES = [
  process.env.ULEX_CHROME,
  '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

export function findBrowser() {
  return CANDIDATES.find(p => p && existsSync(p)) ?? null;
}

/** Keys these tests press. windowsVirtualKeyCode is what Chrome dispatches on. */
const KEYS = {
  ArrowLeft:  { code: 'ArrowLeft',  vk: 37 },
  ArrowRight: { code: 'ArrowRight', vk: 39 },
  ArrowUp:    { code: 'ArrowUp',    vk: 38 },
  ArrowDown:  { code: 'ArrowDown',  vk: 40 },
  Home:       { code: 'Home',       vk: 36 },
  End:        { code: 'End',        vk: 35 },
  Escape:     { code: 'Escape',     vk: 27 },
  Tab:        { code: 'Tab',        vk: 9 },
  Enter:      { code: 'Enter',      vk: 13 },
};

export class Session {
  constructor(ws, sessionId, send) {
    this.ws = ws;
    this.sessionId = sessionId;
    this.send = send;
    this.errors = [];
    this.console = [];
  }

  /**
   * Run a function in the page and return its value. Mirrors the shape the
   * tests already used: a zero-argument arrow, serialised and evaluated.
   */
  async evaluate(fn) {
    const r = await this.send('Runtime.evaluate', {
      expression: `(${fn.toString()})()`,
      returnByValue: true,
      awaitPromise: true,
    }, this.sessionId);
    if (r.exceptionDetails) {
      throw new Error(`evaluate threw: ${r.exceptionDetails.exception?.description ??
        r.exceptionDetails.text}`);
    }
    return r.result.value;
  }

  getAttribute(selector, name) {
    return this.evaluate(new Function(
      `return document.querySelector(${JSON.stringify(selector)})` +
      `?.getAttribute(${JSON.stringify(name)}) ?? null;`));
  }

  focus(selector) {
    return this.evaluate(new Function(
      `document.querySelector(${JSON.stringify(selector)}).focus();`));
  }

  /** Viewport centre of an element, scrolled into view first. */
  async #centre(selector) {
    const box = await this.evaluate(new Function(
      `const el = document.querySelector(${JSON.stringify(selector)});
       if (!el) return null;
       el.scrollIntoView({ block: 'center', behavior: 'instant' });
       const r = el.getBoundingClientRect();
       return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`));
    if (!box) throw new Error(`no element matches ${selector}`);
    return box;
  }

  /** A real mouse move, so mouseenter and :hover both fire. */
  async hover(selector) {
    const { x, y } = await this.#centre(selector);
    await this.send('Input.dispatchMouseEvent',
      { type: 'mouseMoved', x, y, buttons: 0 }, this.sessionId);
  }

  async click(selector) {
    const { x, y } = await this.#centre(selector);
    const at = t => this.send('Input.dispatchMouseEvent',
      { type: t, x, y, button: 'left', buttons: t === 'mouseReleased' ? 0 : 1, clickCount: 1 },
      this.sessionId);
    await this.send('Input.dispatchMouseEvent',
      { type: 'mouseMoved', x, y, buttons: 0 }, this.sessionId);
    await at('mousePressed');
    await at('mouseReleased');
  }

  async press(key) {
    const k = KEYS[key];
    if (!k) throw new Error(`unmapped key: ${key}`);
    const base = { key, code: k.code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk };
    await this.send('Input.dispatchKeyEvent', { ...base, type: 'rawKeyDown' }, this.sessionId);
    await this.send('Input.dispatchKeyEvent', { ...base, type: 'keyUp' }, this.sessionId);
  }

  /** A PNG of the viewport, or of one element's box. */
  media(features) { return this.send('Emulation.setEmulatedMedia', { features }, this.sessionId); }

  async screenshot(path, selector) {
    let clip;
    if (selector) {
      const r = await this.evaluate(new Function(
        `const el = document.querySelector(${JSON.stringify(selector)});
         el.scrollIntoView({ block: 'start', behavior: 'instant' });
         const b = el.getBoundingClientRect();
         return { x: b.left + scrollX, y: b.top + scrollY, width: b.width, height: b.height };`));
      clip = { ...r, scale: 1 };
    }
    const { data } = await this.send('Page.captureScreenshot',
      { format: 'png', ...(clip ? { clip, captureBeyondViewport: true } : {}) }, this.sessionId);
    (await import('node:fs')).writeFileSync(path, Buffer.from(data, 'base64'));
  }

  /**
   * Wait for something to become true in the page. Prefer it to wait(): a fixed
   * delay that is enough here is too short on a busier machine. Returns whether
   * it did, for the caller to assert.
   */
  async until(fn, ms = 5000) {
    for (const end = Date.now() + ms; ;) {
      /* A page part-way through loading may not have what fn looks for. */
      if (await this.evaluate(fn).catch(() => false)) return true;
      if (Date.now() > end) return false;
      await this.wait(20);
    }
  }

  wait(ms) {
    return new Promise(r => setTimeout(r, ms));
  }
}

/**
 * Launch Chrome, open one page at `url`, hand it to `fn`, and always clean up.
 *
 * `scripts: false` loads the page with script execution disabled — the
 * no-JavaScript case — and re-enables it once the page has settled, so the
 * assertions can still be evaluated. Scripts that never ran are not run
 * retroactively, which is exactly the state under test.
 */
export async function launch(exe) {
  const profile = mkdtempSync(join(tmpdir(), 'ulex-chrome-'));
  const child = spawn(exe, [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    // Several pages run at once, and only one can be in front.
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--allow-file-access-from-files',
    'about:blank',
  // Detached, so the whole process group goes at teardown: Chrome's renderer
  // and zygote children outlive the parent and keep writing to the profile.
  ], { stdio: ['ignore', 'ignore', 'pipe'], detached: true });

  let ws = null;
  const close = async () => {
    try { ws?.close(); } catch { /* already gone */ }
    try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
    await new Promise(r => child.on('exit', r).on('error', r));
    // Best effort: a temp profile left behind is not worth failing a test over,
    // and the retries cover the children still flushing as they die.
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    } catch { /* the OS will reap it from tmp */ }
  };

  try {
    const endpoint = await new Promise((resolve, reject) => {
      let buf = '';
      const timer = setTimeout(() => reject(new Error(
        `Chrome did not report a DevTools endpoint in 20s:\n${buf}`)), 20_000);
      child.stderr.on('data', d => {
        buf += d;
        const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
        if (m) { clearTimeout(timer); resolve(m[1]); }
      });
      child.on('exit', c => { clearTimeout(timer); reject(new Error(
        `Chrome exited with ${c} before listening:\n${buf}`)); });
    });

    // One WebSocket to the browser; each page is a session multiplexed over it.
    ws = new WebSocket(endpoint);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('CDP socket failed')), { once: true });
    });
  } catch (e) { await close(); throw e; }

  let nextId = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id !== undefined) {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      msg.error ? p.reject(new Error(`${p.method}: ${msg.error.message}`))
                : p.resolve(msg.result ?? {});
    } else {
      for (const l of [...listeners]) l(msg);
    }
  });

  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject, method });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  /**
   * Open `url` in a fresh browser context -- its own storage, cookies and
   * cache, so nothing one test does can leak into the next -- hand the page
   * to `fn`, and close the context afterwards.
   */
  async function page(url, fn, { viewport = { width: 1200, height: 900 }, scripts = true, scheme = 'dark' } = {}) {
    const { browserContextId } = await send('Target.createBrowserContext', {});
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = new Session(ws, sessionId, send);

    const listen = msg => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
        page.console.push(msg.params.type + ': ' + msg.params.args.map(a => a.value ?? a.description).join(' '));
      }
      if (msg.method === 'Log.entryAdded') {
        page.console.push(msg.params.entry.level + ' [' + msg.params.entry.source + ']: ' + msg.params.entry.text);
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        page.errors.push(d.exception?.description ?? d.text);
      }
    };
    listeners.push(listen);

    try {
      await send('Page.enable', {}, sessionId);
      await send('Runtime.enable', {}, sessionId);
      await send('Log.enable', {}, sessionId);
      await send('Emulation.setDeviceMetricsOverride',
        { ...viewport, deviceScaleFactor: 1, mobile: false }, sessionId);
      await send('Emulation.setEmulatedMedia',
        { features: [{ name: 'prefers-color-scheme', value: scheme }] }, sessionId);
      /* Each page behaves as the focused one, so several can run at once. */
      await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId);
      if (!scripts) await send('Emulation.setScriptExecutionDisabled', { value: true }, sessionId);

      const loaded = new Promise(resolve => {
        const off = msg => {
          if (msg.sessionId === sessionId && msg.method === 'Page.loadEventFired') {
            listeners.splice(listeners.indexOf(off), 1);
            resolve();
          }
        };
        listeners.push(off);
      });
      await send('Page.navigate', { url }, sessionId);
      await loaded;
      await page.wait(250);
      // Re-enabled only now: the page's own scripts have already been skipped.
      if (!scripts) await send('Emulation.setScriptExecutionDisabled', { value: false }, sessionId);

      return await fn(page, page.errors);
    } finally {
      listeners.splice(listeners.indexOf(listen), 1);
      await send('Target.closeTarget', { targetId }).catch(() => {});
      await send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
    }
  }

  return { page, close };
}

/** One page in a browser of its own: launch, use, tear down. */
export async function withPage(exe, url, fn, opts) {
  const browser = await launch(exe);
  try { return await browser.page(url, fn, opts); } finally { await browser.close(); }
}
