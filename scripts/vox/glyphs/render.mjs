#!/usr/bin/env node
/**
 * Step 1 of the vox handwriting set: render every character with Patrick Hand in headless Chrome (a canvas at font
 * size 1000, the same web font files the reels load through @remotion/google-fonts) and save each glyph's ink.
 *
 *   node scripts/vox/glyphs/render.mjs [--out=out/vox-glyphs]
 *
 * Writes <out>/metrics.json ({font, size, ascent, descent, glyphs: {ch: {cp, adv, x0, y0, w, h, png}}}) and
 * <out>/png/<codepoint>.png (alpha = ink, cropped to the ink box; x0/y0 = the box's top-left relative to the pen
 * position on the baseline, y down). build.py turns these into src/vox/glyphs.json.
 *
 * Fonts: the three Google Fonts subsets (latin, latin-ext, vietnamese) with their unicode-range, read from
 * node_modules/@remotion/google-fonts/dist/esm/PatrickHand.mjs; ≥ and ≤ are in Patrick Hand but in none of those
 * subsets, so the full TTF from github.com/google/fonts is the second family of the stack. → ← ✓ are not in Patrick
 * Hand at all and are skipped (listed in metrics.skipped).
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const OUT = resolve(ROOT, arg('out', 'out/vox-glyphs'));
const CACHE = resolve(OUT, 'fonts');
mkdirSync(resolve(OUT, 'png'), {recursive: true});
mkdirSync(CACHE, {recursive: true});

// ---------------------------------------------------------------- the character set
const VOWELS = 'aăâeêioôơuưy';
const TONES = ['', '́', '̀', '̉', '̃', '̣'];
const chars = [];
for (let c = 0x20; c <= 0x7e; c++) chars.push(String.fromCodePoint(c));
for (const v of VOWELS + VOWELS.toUpperCase()) for (const t of TONES) chars.push((v + t).normalize('NFC'));
chars.push('đ', 'Đ');
const SYMBOLS = ['·', '–', '—', '…', '‘', '’', '“', '”', '%', '≥', '≤', '→', '←', '×', '°', '₫', '✓'];
chars.push(...SYMBOLS);
// helpers for build.py (bases of composed letters), not part of the output set
const HELPERS = ['ı'];
const ALL = [...new Set([...chars, ...HELPERS])];
for (const c of ALL) if ([...c].length !== 1) throw new Error(`not one code point: ${JSON.stringify(c)}`);
// Patrick Hand has no glyph for these (cmap of PatrickHand-Regular.ttf v1.003, checked 2026-10-22)
const NOT_IN_FONT = new Set(['→', '←', '✓']);

// ---------------------------------------------------------------- fonts
const mjs = readFileSync(resolve(ROOT, 'node_modules/@remotion/google-fonts/dist/esm/PatrickHand.mjs'), 'utf8');
const ranges = {};
for (const m of mjs.matchAll(/^\s*"?([a-z-]+)"?: "(U\+[^"]+)"/gm)) ranges[m[1]] = m[2];
const urls = {};
for (const m of mjs.matchAll(/^\s*"?([a-z-]+)"?: "(https:\/\/fonts\.gstatic\.com[^"]+\.woff2)"/gm)) urls[m[1]] = m[2];
if (!urls.latin || !urls.vietnamese || !urls['latin-ext']) throw new Error('could not read the font URLs from PatrickHand.mjs');
const FULL = 'https://github.com/google/fonts/raw/main/ofl/patrickhand/PatrickHand-Regular.ttf';
const fetchCached = async (url, name) => {
  const p = resolve(CACHE, name);
  if (!existsSync(p)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    writeFileSync(p, Buffer.from(await r.arrayBuffer()));
  }
  return readFileSync(p).toString('base64');
};
const faces = [];
for (const [subset, url] of Object.entries(urls)) {
  faces.push({family: 'PH', b64: await fetchCached(url, `${subset}.woff2`), mime: 'font/woff2', range: ranges[subset]});
}
faces.push({family: 'PHfull', b64: await fetchCached(FULL, 'PatrickHand-Regular.ttf'), mime: 'font/ttf', range: null});

// ---------------------------------------------------------------- the page
const SIZE = 1000, CW = 2600, CH = 2600, OX = 700, OY = 1700;
const html = `<!doctype html><meta charset="utf-8"><body><pre id="out"></pre><script>
const FACES = ${JSON.stringify(faces.map((f) => ({family: f.family, src: `url(data:${f.mime};base64,${f.b64})`, range: f.range})))};
const CHARS = ${JSON.stringify(ALL.filter((c) => !NOT_IN_FONT.has(c)))};
(async () => {
  const res = {glyphs: {}, errors: []};
  try {
    for (const f of FACES) {
      const ff = new FontFace(f.family, f.src, f.range ? {unicodeRange: f.range} : {});
      await ff.load();
      document.fonts.add(ff);
    }
    await document.fonts.ready;
    const cv = document.createElement('canvas'); cv.width = ${CW}; cv.height = ${CH};
    const ctx = cv.getContext('2d', {willReadFrequently: true});
    const FONT = '${SIZE}px PH, PHfull';
    ctx.font = FONT; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const m0 = ctx.measureText('Hxg');
    res.ascent = m0.fontBoundingBoxAscent; res.descent = m0.fontBoundingBoxDescent;
    for (const ch of CHARS) {
      ctx.clearRect(0, 0, ${CW}, ${CH});
      ctx.font = FONT; ctx.fillStyle = '#000';
      ctx.fillText(ch, ${OX}, ${OY});
      const m = ctx.measureText(ch);
      const d = ctx.getImageData(0, 0, ${CW}, ${CH}).data;
      let x0 = ${CW}, y0 = ${CH}, x1 = -1, y1 = -1;
      for (let y = 0; y < ${CH}; y++) {
        const row = y * ${CW} * 4;
        for (let x = 0; x < ${CW}; x++) {
          if (d[row + x * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
      }
      const g = {cp: ch.codePointAt(0), adv: m.width, fbAsc: m.fontBoundingBoxAscent, fbDesc: m.fontBoundingBoxDescent};
      if (x1 >= 0) {
        x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(${CW} - 1, x1 + 4); y1 = Math.min(${CH} - 1, y1 + 4);
        if (x0 === 0 || y0 === 0 || x1 === ${CW} - 1 || y1 === ${CH} - 1) res.errors.push('clipped ' + ch);
        const w = x1 - x0 + 1, h = y1 - y0 + 1;
        const c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
        c2.getContext('2d').drawImage(cv, x0, y0, w, h, 0, 0, w, h);
        Object.assign(g, {x0: x0 - ${OX}, y0: y0 - ${OY}, w, h, png: c2.toDataURL('image/png')});
      }
      res.glyphs[ch] = g;
    }
  } catch (e) { res.errors.push(String(e && e.stack || e)); }
  const json = JSON.stringify(res);
  document.getElementById('out').textContent = btoa(unescape(encodeURIComponent(json)));
})();
</script>`;
const page = resolve(OUT, 'page.html');
writeFileSync(page, html);

// ---------------------------------------------------------------- headless Chrome (Remotion's chrome-headless-shell)
const findShell = (dir, depth) => {
  if (!existsSync(dir)) return null;
  for (const e of readdirSync(dir, {withFileTypes: true})) {
    const p = resolve(dir, e.name);
    if (e.isFile() && e.name === 'chrome-headless-shell') return p;
    if (e.isDirectory() && depth > 0) { const hit = findShell(p, depth - 1); if (hit) return hit; }
  }
  return null;
};
const bin = findShell(resolve(ROOT, 'node_modules/.remotion/chrome-headless-shell'), 4);
if (!bin) throw new Error("Remotion's chrome-headless-shell is not downloaded (run any remotion render once)");
const r = spawnSync(bin, ['--headless', '--disable-gpu', '--no-first-run', `--user-data-dir=${resolve(OUT, 'chrome')}`,
  '--dump-dom', '--virtual-time-budget=600000', `file://${page}`], {maxBuffer: 1 << 30, encoding: 'utf8', timeout: 600000});
const m = /<pre id="out">([A-Za-z0-9+/=]+)<\/pre>/.exec(r.stdout ?? '');
if (!m) throw new Error(`no output from Chrome (exit ${r.status}): ${(r.stderr ?? '').slice(-600)}`);
const res = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));
if (res.errors.length) console.error('page errors:', res.errors);
const metrics = {font: 'Patrick Hand', size: SIZE, ascent: res.ascent, descent: res.descent, glyphs: {},
  skipped: [...NOT_IN_FONT], helpers: HELPERS, set: chars.filter((c) => !NOT_IN_FONT.has(c))};
for (const [ch, g] of Object.entries(res.glyphs)) {
  const out = {cp: g.cp, adv: g.adv};
  if (g.png) {
    const file = `png/${g.cp.toString(16).padStart(4, '0')}.png`;
    writeFileSync(resolve(OUT, file), Buffer.from(g.png.split(',')[1], 'base64'));
    Object.assign(out, {x0: g.x0, y0: g.y0, w: g.w, h: g.h, png: file});
  }
  metrics.glyphs[ch] = out;
}
writeFileSync(resolve(OUT, 'metrics.json'), JSON.stringify(metrics, null, 1));
console.log(`${Object.keys(metrics.glyphs).length} glyphs -> ${OUT} (ascent ${res.ascent}, descent ${res.descent}); skipped ${[...NOT_IN_FONT].join(' ')}`);
