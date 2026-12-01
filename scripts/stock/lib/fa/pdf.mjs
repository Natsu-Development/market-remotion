/**
 * HTML → PDF (and page PNGs for checking) with the chrome-headless-shell Remotion already downloaded — the same
 * browser scripts/shoot.mjs drives for headless shots, spoken to over the DevTools protocol (no Playwright package
 * in this repo). Local file only: nothing leaves the machine.
 */
import {spawn} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT} from '../store.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const findHeadlessShell = () => {
  const base = resolve(ROOT, 'node_modules/.remotion/chrome-headless-shell');
  if (!existsSync(base)) return null;
  const walk = (dir, depth) => {
    for (const e of readdirSync(dir, {withFileTypes: true})) {
      const p = resolve(dir, e.name);
      if (e.isFile() && e.name === 'chrome-headless-shell') return p;
      if (e.isDirectory() && depth > 0) { const hit = walk(p, depth - 1); if (hit) return hit; }
    }
    return null;
  };
  return walk(base, 4);
};

class CDP {
  static async open(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, {once: true});
      ws.addEventListener('error', () => rej(new Error(`cannot connect to ${url}`)), {once: true});
    });
    return new CDP(ws);
  }
  constructor(ws) {
    this.ws = ws; this.seq = 0; this.pending = new Map(); this.listeners = new Set();
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.pending.has(m.id)) {
        const {res, rej} = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? rej(new Error(m.error.message)) : res(m.result);
      } else if (m.method) for (const l of this.listeners) l(m);
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.seq;
    this.ws.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));
    return new Promise((res, rej) => this.pending.set(id, {res, rej}));
  }
  once(method, timeout = 30_000) {
    return new Promise((res, rej) => {
      const l = (m) => { if (m.method === method) { this.listeners.delete(l); clearTimeout(t); res(m.params); } };
      const t = setTimeout(() => { this.listeners.delete(l); rej(new Error(`timed out waiting for ${method}`)); }, timeout);
      this.listeners.add(l);
    });
  }
  close() { this.ws.close(); }
}

const launch = async () => {
  const bin = findHeadlessShell();
  if (!bin) throw new Error('chrome-headless-shell not found under node_modules/.remotion — run any remotion render once');
  const dir = resolve(ROOT, '.chrome', '_fa-pdf');
  mkdirSync(dir, {recursive: true});
  rmSync(resolve(dir, 'DevToolsActivePort'), {force: true});
  const child = spawn(bin, ['--headless', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run',
    '--no-default-browser-check', '--lang=vi-VN', '--font-render-hinting=none', 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
  let err = '';
  child.stderr.on('data', (d) => { err += d; });
  const portFile = resolve(dir, 'DevToolsActivePort');
  for (let i = 0; i < 300; i++) {
    if (child.exitCode != null) throw new Error(`browser exited (${child.exitCode}): ${err.slice(-300)}`);
    if (existsSync(portFile)) {
      const [port, path] = readFileSync(portFile, 'utf8').trim().split('\n');
      if (port && path) return {child, ws: `ws://127.0.0.1:${port}${path}`};
    }
    await sleep(100);
  }
  child.kill();
  throw new Error('browser opened no DevTools port in 30 s');
};

/**
 * Print `htmlPath` to `pdfPath` (A4, CSS page size, backgrounds on, footer with page numbers). Returns {pdf, bytes}.
 * To look at the pages, fa-report.mjs --pages rasterizes the PDF itself (lib/fa/pdf_pages.py).
 */
export const printPdf = async (htmlPath, pdfPath, {footer = ''} = {}) => {
  const {child, ws} = await launch();
  const cdp = await CDP.open(ws);
  try {
    const {targetId} = await cdp.send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await cdp.send('Target.attachToTarget', {targetId, flatten: true});
    await cdp.send('Page.enable', {}, sessionId);
    const loaded = cdp.once('Page.loadEventFired', 60_000);
    await cdp.send('Page.navigate', {url: pathToFileURL(htmlPath).href}, sessionId);
    await loaded;
    await sleep(400);
    const footerTemplate = `<div style="font-family:-apple-system,'Helvetica Neue',Arial,sans-serif;font-size:7.5px;color:#7a8190;width:100%;padding:0 14mm;display:flex;justify-content:space-between;"><span>${footer}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
    const {data} = await cdp.send('Page.printToPDF', {
      printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
      headerTemplate: '<span></span>', footerTemplate, marginBottom: 0.5,
    }, sessionId);
    const buf = Buffer.from(data, 'base64');
    writeFileSync(pdfPath, buf);
    return {pdf: pdfPath, bytes: buf.length};
  } finally {
    cdp.close();
    child.kill();
  }
};
