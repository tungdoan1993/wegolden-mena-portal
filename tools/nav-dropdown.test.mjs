import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';

const ROOT = join(import.meta.dirname, '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function serve(root) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    let path = join(root, decodeURIComponent(url.pathname));
    if (url.pathname.endsWith('/')) path = join(path, 'index.html');
    try {
      const body = readFileSync(path);
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('missing');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function launchChrome() {
  const dir = mkdtempSync(join(tmpdir(), 'wg-chrome-'));
  const proc = spawn(
    'google-chrome',
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--user-data-dir=${dir}`,
      '--remote-debugging-port=0',
      '--window-size=1440,900',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const port = new Promise((resolve, reject) => {
    let buf = '';
    const onData = (chunk) => {
      buf += chunk.toString();
      const match = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (match) resolve(Number(match[1]));
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    proc.once('exit', (code) => reject(new Error(`chrome exited ${code}: ${buf.slice(-500)}`)));
  });
  return { proc, dir, port };
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.next = 0;
    this.pending = new Map();
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (!msg.id || !this.pending.has(msg.id)) return;
      const { resolve, reject } = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    });
  }

  send(method, params = {}) {
    const id = ++this.next;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'evaluate failed');
    return result.result.value;
  }
}

async function openPage(port, url) {
  const created = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  const target = await created.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });
  const cdp = new Cdp(ws);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send('Page.navigate', { url });
  for (let i = 0; i < 50; i++) {
    const state = await cdp.evaluate('document.readyState');
    if (state === 'complete') break;
    await delay(100);
  }
  await cdp.evaluate(`document.querySelector('[data-promo-popup]')?.remove()`);
  return { cdp, ws, id: target.id };
}

async function box(cdp, expression) {
  const value = await cdp.evaluate(expression);
  assert.ok(value, expression);
  return value;
}

function panelOpenExpr() {
  return `(() => {
    const panel = document.querySelector('[data-nav-drop-panel]');
    const style = getComputedStyle(panel);
    const rect = panel.getBoundingClientRect();
    return style.display !== 'none' && rect.width > 40 && rect.height > 40;
  })()`;
}

test('promotions dropdown stays open across the gap and closes after the pointer leaves', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-nav-'));
  const chrome = launchChrome();
  let server;
  try {
    await build({ out, root: ROOT, now: new Date('2026-12-15T12:00:00+04:00') });
    server = await serve(out);
    const port = await chrome.port;
    const { port: httpPort } = server.address();
    const css = readFileSync(join(ROOT, 'public/assets/css/components.css'), 'utf8');
    const layout = readFileSync(join(ROOT, 'public/assets/css/layout.css'), 'utf8');
    assert.equal(layout.includes('.live-pill'), false);
    assert.equal((css.match(/@keyframes live-pill-ping/g) || []).length, 1);
    assert.match(css, /\.live-pill--sm/);
    assert.match(css, /\.live-pill--lg[\s\S]*padding: 8px 16px/);
    assert.match(css, /background: #e5372b/);
    assert.match(css, /live-pill-ping 1\.2s/);
    assert.match(css, /prefers-reduced-motion: reduce[\s\S]*\.live-pill__dot::after \{ animation: none/);

    for (const lang of ['en', 'ar']) {
      const page = await openPage(port, `http://127.0.0.1:${httpPort}/${lang}/promotions.html`);
      const trigger = await box(
        page.cdp,
        `(() => { const r = document.querySelector('.nav-drop__link').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`,
      );
      assert.equal(await page.cdp.evaluate(panelOpenExpr()), false);
      await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: trigger.x, y: trigger.y });
      await delay(40);
      assert.equal(await page.cdp.evaluate(panelOpenExpr()), false, `${lang} opened before the delay`);
      await delay(80);
      assert.equal(await page.cdp.evaluate(panelOpenExpr()), true, `${lang} panel did not open`);

      const target = await box(
        page.cdp,
        `(() => {
          const link = [...document.querySelectorAll('a')].find((a) => a.textContent.includes('IB Power Rewards'));
          const r = link.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        })()`,
      );
      const steps = 16;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const x = trigger.x + (target.x - trigger.x) * t;
        const y = trigger.y + (target.y - trigger.y) * t;
        await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
        await delay(15);
        assert.equal(await page.cdp.evaluate(panelOpenExpr()), true, `${lang} panel closed at step ${i}`);
      }

      await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 8, y: 8 });
      assert.equal(await page.cdp.evaluate(panelOpenExpr()), true, `${lang} panel closed before the leave delay`);
      await delay(360);
      assert.equal(await page.cdp.evaluate(panelOpenExpr()), false, `${lang} panel stayed open after leaving`);

      await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: trigger.x, y: trigger.y });
      await delay(120);
      assert.equal(await page.cdp.evaluate(panelOpenExpr()), true, `${lang} panel did not reopen`);
      const chevron = await box(
        page.cdp,
        `(() => { const r = document.querySelector('[data-nav-drop-btn]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`,
      );
      await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: chevron.x, y: chevron.y });
      await page.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: chevron.x, y: chevron.y, button: 'left', clickCount: 1 });
      await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: chevron.x, y: chevron.y, button: 'left', clickCount: 1 });
      await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 8, y: 8 });
      await delay(400);
      assert.equal(await page.cdp.evaluate(panelOpenExpr()), true, `${lang} click on an open menu closed it instead of pinning`);
      page.ws.close();
      await fetch(`http://127.0.0.1:${port}/json/close/${page.id}`);
    }
  } finally {
    server?.close();
    chrome.proc.kill('SIGKILL');
    await new Promise((resolve) => {
      if (chrome.proc.exitCode != null || chrome.proc.signalCode) resolve();
      else chrome.proc.once('exit', resolve);
    });
    await chrome.port.catch(() => {});
    rmSync(out, { recursive: true, force: true });
    rmSync(chrome.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
