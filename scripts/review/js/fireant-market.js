// Runs INSIDE FireAnt's public market page (https://fireant.vn/thi-truong) through scripts/shoot.mjs --js — the
// headless shell, dark scheme, no sign-in, never the user's Chrome. Arguments arrive as window.__SHOOT_ARGS:
//   {aspect: 1.42, width: 640}
// FireAnt removed "Thống kê sàn" (its pie of stocks up/down and bars of where the money went, read by
// js/fireant-flow.js) around 2026-11-02; /thi-truong/thong-ke-san now opens this page. User 2026-11-13: "Why not have
// the scene for fireant page: bien dong thi truong and dong tien?" → "add it to today's video for me". This page has
// no charts with an option object: its cards are plain DOM text, so the numbers are read from the cards' own text.
//
// The photo keeps the old flow scene's shape — TWO cards stacked in one wrapper (#fireant-flow-card), each at the reel
// panel's ratio, so the scene holds zoom 2 and tilts from the top card to the bottom one:
//   top    = the page's own "Độ rộng" and "Thanh khoản" cards side by side, "Khối ngoại" across the row under them
//            (clones, the page's own classes and styles — nothing redrawn)
//   bottom = its "Tác động lên VN-Index" card (points each stock added to / took from the index, four each way)
// Every box in the returned `js` is a fraction of that wrapper. It fails loudly when the page no longer looks the
// way it was measured (2026-11-13 17:11 ICT).
const A = window.__SHOOT_ARGS ?? {};
const ASPECT = A.aspect ?? 1.42;
const WIDTH = A.width ?? 640;
const GAP = 12;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const until = async (cond, ms = 25000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(250)) if (cond()) return true;
  return false;
};
const fail = (msg) => { throw new Error(`fireant-market.js: ${msg}`); };
const leaves = (re) => [...document.querySelectorAll('h1,h2,h3,h4,h5,div,span,p,a,button')]
  .filter((e) => e.childElementCount === 0 && re.test(norm(e.textContent)));
/** Vietnamese number: "1.734,93" → 1734.93, "−0,40" → -0.4, "+310,8" → 310.8. */
const num = (s) => {
  const t = String(s).replace(/\s/g, '').replace(/[−–]/g, '-').replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  if (!Number.isFinite(n)) fail(`not a number: "${s}"`);
  return n;
};
/** A card: the nearest ancestor drawn as a bordered rounded panel (not the absolute link overlay inside it). */
const cardOf = (el) => {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    const c = String(e.className ?? '');
    if (c.includes('rounded-[14px]') && c.includes('border') && !/\babsolute\b/.test(c) && e.getBoundingClientRect().height > 120) return e;
  }
  return null;
};

// 1. Wait for the page: the impact card is the last of the cards it fills in.
if (!(await until(() => leaves(/^Tác động lên VN-Index$/i).length && leaves(/^Độ rộng$/i).length))) {
  fail('no "Tác động lên VN-Index" / "Độ rộng" cards — the page did not load or changed');
}
await sleep(600);

// 2. The session the page shows ("Thứ Sáu, 13/11/2026 · cập nhật 17:11") — it always shows its LATEST session.
const stampText = leaves(/\d{2}\/\d{2}\/\d{4}\s*·\s*cập nhật/i).map((e) => norm(e.textContent))[0] ?? fail('no "… · cập nhật HH:MM" stamp');
const sm = stampText.match(/(\d{2})\/(\d{2})\/(\d{4})\s*·\s*cập nhật\s*(\d{1,2}):(\d{2})/i) ?? fail(`unreadable stamp "${stampText}"`);
const sessionDate = `${sm[3]}-${sm[2]}-${sm[1]}`;
const updated = `${sm[4].padStart(2, '0')}:${sm[5]}`;

// 3. The VN-Index tile of the overview row: "VN-Index 1.734,93 +0,18 (+0,01%) KL … · GT …".
const tile = (() => {
  for (const l of leaves(/^VN-Index$/)) {
    for (let e = l.parentElement; e && e !== document.body; e = e.parentElement) {
      const m = norm(e.innerText).match(/^VN-Index\s+([\d.]+,\d+)\s+([+−–-][\d.]*,?\d+)\s+\(([+−–-][\d.]*,?\d+)%\)/);
      if (m) return {index: num(m[1]), change: num(m[2]), changePercent: num(m[3]), text: norm(e.innerText).slice(0, 80)};
    }
  }
  return fail('no VN-Index tile ("VN-Index 1.734,93 +0,18 (+0,01%)")');
})();

// 4. The four small cards share one row: find "Độ rộng"'s card, then its siblings by their own label.
const breadthCard = cardOf(leaves(/^Độ rộng$/i)[0]) ?? fail('the "Độ rộng" label is not inside a card');
const row = [...breadthCard.parentElement.children].filter((c) => c.getBoundingClientRect().height > 120);
const byLabel = (re) => row.find((c) => re.test(norm(c.textContent))) ?? fail(`no card ${re} in the "Độ rộng" row (${row.length} cards)`);
const liqCard = byLabel(/Thanh khoản/i);
const foreignCard = byLabel(/Khối ngoại/i);
const sectorCard = row.find((c) => /Ngành dẫn dắt/i.test(norm(c.textContent))) ?? null;
const impactCard = cardOf(leaves(/^Tác động lên VN-Index$/i)[0]) ?? fail('the "Tác động lên VN-Index" heading is not inside a card');

// 5. Their numbers, from their own text.
const bt = norm(breadthCard.innerText);
const head = bt.match(/(\d+)\s*tăng\s*·\s*(\d+)\s*giảm/i) ?? fail(`unreadable breadth "${bt}"`);
const exRow = (ex) => {
  const m = bt.match(new RegExp(`${ex}\\s+(\\d+)\\s+(\\d+)\\s+(\\d+)`));
  return m ? {up: +m[1], flat: +m[2], down: +m[3]} : null;
};
const hose = exRow('HOSE') ?? fail(`no HOSE row in "${bt}"`);
if (hose.up !== +head[1] || hose.down !== +head[2]) fail(`the breadth header "${head[0]}" is not the HOSE row ${hose.up}/${hose.flat}/${hose.down}`);
const breadthTag = (bt.match(/Độ rộng\s+(.+?)\s+\d+\s*tăng/i)?.[1] ?? '').trim() || null;

const lt = norm(liqCard.innerText);
const liquidity = {
  value: num((lt.match(/([\d.]+(?:,\d+)?)\s*tỷ/) ?? fail(`unreadable liquidity "${lt}"`))[1]),
  vsAvg20Percent: (() => { const m = lt.match(/([+−–-]\d+(?:,\d+)?)%\s*so với TB20/i); return m ? num(m[1]) : null; })(),
  matchedVolumeVsAvg20Percent: (() => { const m = lt.match(/KL khớp bằng\s*(\d+(?:,\d+)?)%\s*TB20/i); return m ? num(m[1]) : null; })(),
  avg20MatchedVolumeM: (() => { const m = lt.match(/KL khớp TB20:\s*([\d.,]+)\s*triệu/i); return m ? num(m[1]) : null; })(),
  exchange: /HOSE/.test(lt) ? 'HOSE' : null,
  text: lt,
};

const ft = norm(foreignCard.innerText);
const fNet = ft.match(/([+−–-][\d.]+(?:,\d+)?)\s*tỷ/) ?? fail(`unreadable foreign card "${ft}"`);
const foreign = {
  net: num(fNet[1]),
  side: (ft.match(/Mua ròng|Bán ròng/i)?.[0]) ?? null,
  buy: (() => { const m = ft.match(/Mua\s+([\d.]+(?:,\d+)?)\s+Bán/); return m ? num(m[1]) : null; })(),
  sell: (() => { const m = ft.match(/Bán\s+([\d.]+(?:,\d+)?)\s*$/) ?? ft.match(/Bán\s+([\d.]+(?:,\d+)?)/); return m ? num(m[1]) : null; })(),
  exchange: /HOSE/.test(ft) ? 'HOSE' : null,
  text: ft,
};

const st = sectorCard ? norm(sectorCard.innerText) : '';
const sector = sectorCard ? (() => {
  const tag = st.match(/(\d+)\s*tăng\s*·\s*(\d+)\s*giảm/i);
  const items = [...st.matchAll(/([A-ZÀ-Ỹa-zà-ỹ][A-ZÀ-Ỹa-zà-ỹ ]+?)\s+([+−–-]\d+,\d+)%/g)].map((m) => ({name: m[1].replace(/^.*\bgiảm\s+/i, '').trim(), percent: num(m[2])}));
  return {up: tag ? +tag[1] : null, down: tag ? +tag[2] : null, items, lead: items[0] ?? null, text: st};
})() : null;

const it = norm(impactCard.innerText);
const split = it.split(/GHÌ GIẢM/i);
if (split.length !== 2) fail(`unreadable impact card "${it}"`);
const pairs = (s) => [...s.matchAll(/\b([A-Z][A-Z0-9]{2})\s+([+−–-]\d+,\d+)/g)].map((m) => ({symbol: m[1], points: num(m[2])}));
const ups = pairs(split[0]);
const downs = pairs(split[1]);
if (!ups.length || !downs.length) fail(`no names in the impact card "${it}"`);

// 6. The wrapper: two halves, each WIDTH × WIDTH/ASPECT — clones of the page's own cards, its classes and styles.
for (const e of document.querySelectorAll('body *')) {
  const p = getComputedStyle(e).position;
  if (p === 'fixed' || p === 'sticky') e.style.setProperty('display', 'none', 'important');
}
const half = Math.round(WIDTH / ASPECT);
const bg = getComputedStyle(document.body).backgroundColor;
const wrap = document.createElement('div');
wrap.id = 'fireant-flow-card';
wrap.setAttribute('style', `position:absolute;left:0;top:0;z-index:2147483647;width:${WIDTH}px;height:${half * 2}px;background:${bg};box-sizing:border-box;`);
const top = document.createElement('div');
top.setAttribute('style', `position:absolute;left:0;top:0;width:${WIDTH}px;height:${half}px;box-sizing:border-box;padding:${GAP}px;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:${GAP}px;`);
const bottom = document.createElement('div');
bottom.setAttribute('style', `position:absolute;left:0;top:${half}px;width:${WIDTH}px;height:${half}px;box-sizing:border-box;padding:${GAP}px;display:flex;`);
const clone = (card) => {
  const c = card.cloneNode(true);
  c.style.setProperty('width', '100%');
  c.style.setProperty('height', '100%');
  c.style.setProperty('min-height', '0');
  c.style.setProperty('margin', '0');
  c.style.setProperty('box-sizing', 'border-box');
  // The cards' absolute overlay links are transparent and stay (removing them took the sector card's lead line with
  // them, 2026-11-13 test); nothing in a photo is clicked.
  return c;
};
const cBreadth = clone(breadthCard), cLiq = clone(liqCard), cForeign = clone(foreignCard);
// "Ngành dẫn dắt" stays out of the photo: its lead line ("Viễn thông +0,99%") does not paint in a clone (only the tilde
// of "ễ" showed, with or without animations, 2026-11-13) — its numbers are still read into `sector`. Khối ngoại takes
// the whole second row.
cForeign.style.setProperty('grid-column', '1 / span 2');
top.append(cBreadth, cLiq, cForeign);
const cImpact = clone(impactCard);
bottom.append(cImpact);
wrap.append(top, bottom);
// Cloned nodes restart the page's entry animations (the sector card's lead line slid in from below and stayed clipped,
// 2026-11-13 test): the photo shows every card in its final state.
const still = document.createElement('style');
still.textContent = '#fireant-flow-card *{animation:none!important;transition:none!important}';
document.head.append(still);
document.body.append(wrap);
window.scrollTo(0, 0);
await sleep(800);

const rc = wrap.getBoundingClientRect();
const frac = (el) => {
  const r = el.getBoundingClientRect();
  return {x: (r.x - rc.x) / rc.width, y: (r.y - rc.y) / rc.height, w: r.width / rc.width, h: r.height / rc.height};
};
// The breadth card's own "108 tăng · 192 giảm" line, and the foreign card's net figure, for a box each.
const lineOf = (card, re) => {
  const l = [...card.querySelectorAll('*')].filter((e) => re.test(norm(e.textContent)) && e.getBoundingClientRect().height > 0);
  return l.sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)[0] ?? null;
};
/** The extent of an element's TEXT (a block line is as wide as its card; a box should hug "+310,8 tỷ"). */
const textFrac = (el) => {
  if (!el) return null;
  const rg = document.createRange();
  rg.selectNodeContents(el);
  const r = rg.getBoundingClientRect();
  return r.width ? {x: (r.x - rc.x) / rc.width, y: (r.y - rc.y) / rc.height, w: r.width / rc.width, h: r.height / rc.height} : frac(el);
};
const bHead = lineOf(cBreadth, /^\d+\s*tăng\s*·\s*\d+\s*giảm$/i);
const fHead = lineOf(cForeign, /^[+−–-][\d.]+(?:,\d+)?\s*tỷ$/);
const lHead = lineOf(cLiq, /^[\d.]+(?:,\d+)?\s*tỷ$/);
// One row per name of the impact card: the smallest element holding both the ticker and its value.
const rowBox = (x) => {
  const v = String(x.points.toFixed(2)).replace('.', ',').replace('-', '−');
  const cands = [...cImpact.querySelectorAll('*')].filter((e) => {
    const t = norm(e.textContent);
    return t.includes(x.symbol) && (t.includes(v) || t.includes(v.replace('−', '-'))) && e.getBoundingClientRect().height > 0;
  });
  const el = cands.sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)[0];
  return el ? frac(el) : null;
};

return {
  v: 2,
  layout: 'thi-truong',
  url: location.href,
  exchange: 'HSX',
  sessionDate,
  updated,
  stamp: stampText,
  tile,
  counts: {up: hose.up, down: hose.down, flat: hose.flat, total: hose.up + hose.down + hose.flat},
  byExchange: {HOSE: hose, HNX: exRow('HNX'), UPCOM: exRow('UPCOM')},
  breadthTag,
  liquidity,
  foreign,
  sector,
  impact: {
    title: 'Tác động lên VN-Index',
    unit: 'điểm',
    up: ups,
    down: downs,
    rows: [...ups, ...downs].map((x) => ({symbol: x.symbol, points: x.points, box: rowBox(x)})),
    text: it,
    source: 'the page\'s "Tác động lên VN-Index" card text (KÉO TĂNG / GHÌ GIẢM, four names each way)',
  },
  card: {
    w: rc.width, h: rc.height, aspect: rc.width / rc.height,
    money: frac(top), impact: frac(bottom),
    breadth: frac(cBreadth), liquidity: frac(cLiq), foreign: frac(cForeign), impactCard: frac(cImpact),
  },
  boxes: {
    breadthHead: textFrac(bHead),
    foreignNet: textFrac(fHead),
    liquidityValue: textFrac(lHead),
  },
  source: {
    counts: 'the "Độ rộng" card: header "N tăng · M giảm" = its HOSE row (up · flat · down)',
    liquidity: 'the "Thanh khoản" card (HOSE)',
    foreign: 'the "Khối ngoại" card (HOSE)',
    index: 'the VN-Index tile of the overview row',
    session: `the page stamp "${stampText}"`,
  },
};
