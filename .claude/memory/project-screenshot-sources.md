---
name: project-screenshot-sources
description: Reel panels may quote screenshots from zionle.io.vn and fireant.vn; FireAnt must go through the user's REAL Chrome (profile catl@firegroup.io), driven like video-factory, not headless or a profile copy
metadata:
  type: project
---

On 2026-09-22 the user approved photographing live pages for reel panels instead of only drawing
charts in Remotion: their VN Trading Terminal (https://zionle.io.vn, public, `configId` in the URL)
and FireAnt (https://fireant.vn/charts). For FireAnt they were explicit, twice: use their real
Chrome profile **catl@firegroup.io** (Chrome dir `Default`, display name "firegroup.io") "via
computer use like the video-factory", so their saved layouts and account data show.

**Why:** A copied profile is not the same login. Measured 2026-09-22: copied cookies decrypted and
FireAnt's session endpoint returned a user, yet the UI showed "Đăng nhập". video-factory found the
same with Facebook. Only the real window shows the account (header shows "Cát Lê").

**How to apply:** `node scripts/shoot.mjs --site=fireant --symbol=X --out=public/shots/…` defaults
to `--real` → `scripts/shoot_real.py` (video-factory venv, reuses its `steps/screen.py`): opens a
Chrome APP window in the running Chrome for profile Default, sizes it 1080×640 on the portrait
1080×1920 display, clicks the chart once for focus and once on the symbol box, PASTES the ticker
(Telex IME), captures with `screencapture`, closes only that app window. Do not touch the mouse
during a run. Never sign the user in yourself. Related: [[feedback-one-line-brief]].

Update 2026-09-22 (later): the user said "draw on it and do anything to fit with the context".
Marking up is done in Remotion via `visual.annotations` on the image panel (fractions of the
image, per-beat reveal), never by driving FireAnt's drawing tools with the mouse.

Update 2026-09-23: the chart series is now REAL (SSI iBoard, `fetch-market.mjs --source=ssi
--replace-series`, meta sidecar names the source; Entrade is the alternate). The reconstruction
placed the 1933 peak in 2026-08; the real all-time high is 1933.11 in 2026-05. Every reel written
from the old series (rsi, macd, liquidity, vnindex) carries false numbers and must be rewritten
from regenerated fact packs. FireAnt capture gained `--interval=D|W|2W|M` (user pinned those
favourites) and `--zoom-out=N`.

Update 2026-09-23 (later): `shoot_real.py --indicator=MACD` adds an indicator through FireAnt's
"fx Các chỉ báo" dialog (paste name, Down, Return, X). FireAnt SAVES that into the user's
layout: their VNINDEX 1W tab now carries MACD (12,26,9) because the Channel reel's scene 4
asked for it. Use `--indicator` only when the user asks for that indicator; never remove one.

Update 2026-09-23 (evening): monthly capture recipe, measured on the user's layout. TradingView
range presets reset the resolution (5y → 1W), so `--range` must run BEFORE `--interval`; switching
interval keeps the bar count anchored left, so the latest years slide off the right edge; wheel
zoom anchors on the pointer and pans as much as it zooms; ⌥R only resets zoom. What works:
`--range=5y --interval=M --pan=-330` (mouse-drag pan, ~4.1pt/month in that state). The price axis is
hidden under FireAnt's right panel, so price levels are mapped from known wick pixels, not axis
labels. MACD added to the layout persists across intervals (no second `--indicator`).

Update 2026-10-03: the user's MA 50 / MA 200 live on the **VNINDEX (1D) tab** ("MA Cross 50 200" + MACD; the user said "open with same VNINDEX symbol to have MA50/MA200 configed indicator"). Leader charts: paste the ticker into the VNINDEX tab, shoot, paste VNINDEX back (OCR read-back, one retry — ~40 s per run); rules.shots.fireantStock. The other tabs (AAA, VNM — the 2nd one was left reading "MSR (1D)") have no MAs; never add or remove indicators. The index photo now carries the MA lines too; masks follow vnindex-daily.ma.json legend rows.
