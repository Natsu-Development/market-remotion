#!/usr/bin/env python3
"""
The listening page for scripts/voice-checks/design.py (user 2026-10-24: "Design for me a voice suitable for the trading
domain"): every candidate voice next to ThanhBinh, each with its anchor clip (what would become the reference voice) and
the same three narration sentences, what the repo's listening check heard (scripts/tts_takes.py --listen-only, report
out/voice-design/heard.json), and three measures read off the audio: median pitch, pitch spread (the liveliness the take
picker prefers, 10th–90th percentile in semitones) and pace (syllables per second). «Chọn giọng này» saves the pick in the
page's db (choice/current: {pick, note, updatedAt}) for Claude to read.

    ../video-factory/.venv/bin/python scripts/voice-checks/design_page.py   → out/voice-design/page/{index.html, files.json, audio/}
"""
import html
import json
import subprocess
from pathlib import Path

import librosa
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'out' / 'voice-design'
OUT = SRC / 'page'
(OUT / 'audio').mkdir(parents=True, exist_ok=True)
esc = html.escape

cands = json.load(open(SRC / 'candidates.json', encoding='utf-8'))
heard = json.load(open(SRC / 'heard.json', encoding='utf-8'))
by = {}
for r in heard:
    by.setdefault(r['scene'], {})[r['n']] = r['verdict']
import importlib.util
spec = importlib.util.spec_from_file_location('design', ROOT / 'scripts' / 'voice-checks' / 'design.py')
D = importlib.util.module_from_spec(spec)
spec.loader.exec_module(D)
written = [w for w, _ in D.SENTENCES]


def f0_median(paths):
    fs = []
    for p in paths:
        y, sr = librosa.load(p, sr=16000)
        f0, voiced, _ = librosa.pyin(y, fmin=60, fmax=400, sr=sr, frame_length=1024)
        fs.append(f0[voiced & ~np.isnan(f0)])
    f = np.concatenate(fs)
    return float(np.median(f)) if len(f) else 0.0


rows = []
for c in cands:
    d = SRC / c['id']
    files = {}
    for name in ('anchor', 's1', 's2', 's3'):
        rel = f"audio/{c['id']}-{name}.mp3"
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(d / f'{name}.wav'), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', str(OUT / rel)], check=True)
        files[name] = rel
    v = by.get(c['id'], {})
    clear = sum(1 for k in (1, 2, 3) if v.get(k, {}).get('clear'))
    spread = float(np.mean([v[k]['pitch'] for k in (1, 2, 3) if k in v])) if v else 0.0
    words = sum(len(s.split()) for _, s in D.SENTENCES)
    dur = sum(v[k]['dur'] for k in (1, 2, 3) if k in v)
    pace = words / dur if dur else 0.0
    missing = [m for k in (1, 2, 3) for m in v.get(k, {}).get('missing', [])]
    rows.append({**c, 'files': files, 'clear': clear, 'spread': round(spread, 1), 'pace': round(pace, 2),
                 'f0': round(f0_median([d / f's{k}.wav' for k in (1, 2, 3)])), 'missing': missing})
    print(f"{c['id']:4} clear {clear}/3  f0 {rows[-1]['f0']:4} Hz  spread {rows[-1]['spread']:4} st  pace {rows[-1]['pace']:.2f} syl/s  {c['tags']}")
json.dump(rows, open(OUT / 'rows.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

tb = next(r for r in rows if r['id'] == 'TB')
designs = [r for r in rows if r['id'] != 'TB']


def card(r):
    is_tb = r['id'] == 'TB'
    name = 'ThanhBinh · giọng hiện tại' if is_tb else f"{r['label']} · giọng {1 if r['seed'] == 11 else 2}"
    ok = r['clear'] == 3
    players = ''.join(
        f'<figure><figcaption>{lab}</figcaption><audio controls preload="none" src="{esc(r["files"][k])}"></audio></figure>'
        for k, lab in (('anchor', 'Câu mẫu (clip tham chiếu)' if not is_tb else 'Clip tham chiếu hiện tại'), ('s1', 'Câu 1 · giá'),
                       ('s2', 'Câu 2 · MA50, FTD'), ('s3', 'Câu 3 · mã cổ phiếu')))
    return f'''<article class="card{' tb' if is_tb else ''}" id="{esc(r['id'])}" data-id="{esc(r['id'])}">
  <header><h3>{esc(name)}</h3><code>{esc(r['tags'])}</code></header>
  <dl class="m">
    <div><dt>Nghe rõ</dt><dd class="{'ok' if ok else 'bad'}">{r['clear']}/3 câu{'' if ok else ' · thiếu ' + esc(', '.join(r['missing']))}</dd></div>
    <div><dt>Cao độ</dt><dd>{r['f0']} Hz</dd></div>
    <div><dt>Độ biểu cảm</dt><dd>{str(r['spread']).replace('.', ',')} cung</dd></div>
    <div><dt>Tốc độ</dt><dd>{str(r['pace']).replace('.', ',')} âm tiết/s</dd></div>
  </dl>
  <div class="players">{players}</div>
  {'' if is_tb else f'<button type="button" class="pick" data-id="{esc(r["id"])}" aria-pressed="false">Chọn giọng này</button>'}
</article>'''


ok = [r for r in designs if r['clear'] == 3]
lively = max(ok, key=lambda r: r['spread'])
calm = min([r for r in ok if 'middle-aged' in r['tags']], key=lambda r: r['f0'])
nm = lambda r: f"{r['label']} · giọng {1 if r['seed'] == 11 else 2}"
hint = (f"{len(ok)}/{len(designs)} giọng nghe rõ đủ cả ba câu. Giọng thấp hợp với bản tin tài chính, đọc điềm tĩnh và có sức nặng. "
        f"Trong số đó, «{esc(nm(lively))}» biểu cảm nhất ({str(lively['spread']).replace('.', ',')} cung, {lively['f0']} Hz); "
        f"«{esc(nm(calm))}» là giọng trung niên trầm nhất ({calm['f0']} Hz), hợp vai chuyên gia phân tích.")
page = f'''<title>Giọng Đọc Chứng Vịt</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap">
<style>
  /* Layout: a listening sheet. The three test sentences on top, then one card per voice — the current voice first —
     each with the same four clips and four measures in the same places, so the ear and the eye compare across cards. */
  :root {{ --bg:#F3F1EC; --surface:#FFFFFF; --fg:#1B1A18; --muted:#605B52; --rule:#DCD6CB; --accent:#1F5D8C; --on-accent:#FFFFFF;
    --ok:#1C7643; --bad:#B3261E; --pick:#F2C230; --pick-ink:#1B1A18;
    --body:"Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", sans-serif; --mono:"JetBrains Mono", ui-monospace, Menlo, monospace; }}
  @media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {{ --bg:#141412; --surface:#1D1C1A; --fg:#EDEAE4; --muted:#ABA497; --rule:#33302B;
    --accent:#8DBBE3; --on-accent:#141412; --ok:#6ED39A; --bad:#FF8A80; --pick:#E2BF45; --pick-ink:#141412; color-scheme:dark; }} }}
  :root[data-theme="dark"] {{ --bg:#141412; --surface:#1D1C1A; --fg:#EDEAE4; --muted:#ABA497; --rule:#33302B;
    --accent:#8DBBE3; --on-accent:#141412; --ok:#6ED39A; --bad:#FF8A80; --pick:#E2BF45; --pick-ink:#141412; color-scheme:dark; }}
  * {{ box-sizing:border-box; }}
  body {{ background:var(--bg); color:var(--fg); font:16px/1.6 var(--body); }}
  .wrap {{ max-width:1100px; margin:0 auto; padding-block:32px 72px; padding-left:max(16px, env(safe-area-inset-left, 0px)); padding-right:max(16px, env(safe-area-inset-right, 0px)); display:grid; gap:28px; }}
  .eyebrow {{ font:500 12px/1.4 var(--mono); letter-spacing:.08em; text-transform:uppercase; color:var(--muted); }}
  h1 {{ margin:0; font:700 clamp(32px, 5vw, 46px)/1.1 var(--body); letter-spacing:-.01em; text-wrap:balance; }}
  h2 {{ margin:0; font:600 20px/1.3 var(--body); }}
  p {{ margin:0; max-width:70ch; }}
  header.top {{ display:grid; gap:10px; }}
  .lede {{ font-size:17px; }}
  ol.sent {{ margin:0; padding-left:22px; display:grid; gap:6px; max-width:80ch; }}
  .note {{ color:var(--muted); font-size:14px; }}
  .decision {{ background:var(--surface); border:1px solid var(--accent); border-radius:14px; padding:16px 18px; display:grid; gap:10px; }}
  .decision .row {{ display:flex; flex-wrap:wrap; gap:6px 12px; align-items:baseline; }}
  #d-name {{ font-weight:700; }}
  #d-name.has {{ background:var(--pick); color:var(--pick-ink); padding:0 .3em; border-radius:6px; }}
  textarea {{ width:100%; font:400 15px/1.5 var(--body); color:var(--fg); background:var(--bg); border:1px solid var(--rule); border-radius:10px; padding:10px 12px; resize:vertical; }}
  .status {{ font-size:13px; color:var(--muted); }}
  .grid {{ display:grid; grid-template-columns:repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap:16px; }}
  .card {{ background:var(--surface); border:1px solid var(--rule); border-radius:14px; padding:16px; display:grid; gap:12px; align-content:start; min-width:0; }}
  .card.tb {{ border-style:dashed; }}
  .card.picked {{ border-color:var(--pick); box-shadow:0 0 0 2px var(--pick); }}
  .card header {{ display:grid; gap:4px; }}
  .card h3 {{ margin:0; font:600 17px/1.35 var(--body); }}
  code {{ font:500 12px/1.3 var(--mono); color:var(--muted); }}
  dl.m {{ margin:0; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:6px 12px; }}
  dl.m div {{ display:grid; gap:0; }}
  dt {{ font:500 11px/1.3 var(--mono); letter-spacing:.05em; text-transform:uppercase; color:var(--muted); }}
  dd {{ margin:0; font-weight:600; font-variant-numeric:tabular-nums; }}
  dd.ok {{ color:var(--ok); }} dd.bad {{ color:var(--bad); }}
  .players {{ display:grid; gap:8px; }}
  .players figure {{ margin:0; display:grid; gap:2px; }}
  .players figcaption {{ font-size:13px; color:var(--muted); }}
  audio {{ width:100%; height:36px; }}
  button.pick {{ font:600 15px/1 var(--body); padding:11px 16px; border-radius:10px; border:1px solid var(--accent); background:var(--accent); color:var(--on-accent); cursor:pointer; }}
  button.pick[aria-pressed="true"] {{ background:var(--pick); border-color:var(--pick); color:var(--pick-ink); }}
  button.pick:disabled {{ opacity:.55; cursor:not-allowed; }}
  button:focus-visible {{ outline:3px solid var(--accent); outline-offset:2px; }}
  .hint {{ display:grid; gap:8px; }}
  .method {{ border-top:1px solid var(--rule); padding-top:16px; display:grid; gap:8px; font-size:14px; color:var(--muted); }}
  .method ul {{ margin:0; padding-left:18px; display:grid; gap:4px; }}
</style>
<div class="wrap">
  <header class="top">
    <div class="eyebrow">Chứng Vịt · giọng đọc · OmniVoice (thiết kế giọng)</div>
    <h1>Chọn giọng đọc cho kênh</h1>
    <p class="lede">{len(designs)} giọng nam do OmniVoice tạo từ mô tả (giới tính, độ tuổi, cao độ), mỗi mô tả hai người đọc. Mỗi giọng đọc một câu mẫu, chính là clip sẽ thành giọng tham chiếu mới, rồi đọc lại ba câu thật của kênh theo đúng cách quy trình đang làm với giọng ThanhBinh.</p>
    <ol class="sent">{''.join(f'<li>{esc(w)}</li>' for w in written)}</ol>
  </header>
  <section class="decision" id="decision" aria-labelledby="dec-h">
    <h2 id="dec-h">Giọng bạn chọn</h2>
    <div class="row"><span class="eyebrow">Đã chọn</span><span id="d-name">chưa chọn</span></div>
    <label for="note">Ghi chú cho Claude (không bắt buộc)</label>
    <textarea id="note" rows="2" placeholder="ví dụ: giọng này nhưng đọc chậm hơn một chút"></textarea>
    <p class="status" id="status" role="status">Đang tải lựa chọn đã lưu…</p>
  </section>
  <section class="hint" aria-labelledby="h-h">
    <h2 id="h-h">Gợi ý từ số đo</h2>
    <p>{hint}</p>
    <p class="note">Số đo không thay được tai nghe: hãy nghe ít nhất câu 1 và câu 3 của mỗi giọng trước khi chọn.</p>
  </section>
  <section class="grid" aria-label="Các giọng">
    {card(tb)}
    {''.join(card(r) for r in designs)}
  </section>
  <section class="method" aria-labelledby="m-h">
    <h2 id="m-h">Cách chấm</h2>
    <ul>
      <li>Nghe rõ: bước nghe lại của kênh (scripts/tts_takes.py) với Whisper, chặn chữ số: mọi con số, mã cổ phiếu và thuật ngữ phải nghe đủ.</li>
      <li>Cao độ: cao độ trung vị của ba câu. Độ biểu cảm: khoảng cao độ từ phân vị 10 đến 90, tính bằng cung; bộ chọn lượt thu của kênh ưu tiên giọng có khoảng rộng hơn.</li>
      <li>Tốc độ: số âm tiết mỗi giây; ba câu đều đọc ở tốc độ 0,92 của câu có số, như trong reel.</li>
      <li>Một mô tả cho ra người đọc khác nhau ở mỗi lần tạo, nên giọng được chọn sẽ dùng chính câu mẫu của nó làm clip tham chiếu cố định.</li>
      <li>So sánh chưa hoàn toàn ngang nhau: câu của ThanhBinh là lượt thu tốt nhất trong nhiều lượt (bộ chọn giữ lượt rõ và biểu cảm nhất), còn mỗi giọng mới chỉ có một lượt. Khi dùng thật, giọng được chọn cũng được thu nhiều lượt và chọn như vậy, nên độ biểu cảm sẽ cao hơn số ở đây.</li>
      <li>Các giọng mới đọc chậm hơn ThanhBinh khoảng 17% ở cùng mức tốc độ; tốc độ chỉnh được khi đưa giọng vào dùng.</li>
    </ul>
  </section>
</div>
<script>
  const nameOf = {json.dumps({r['id']: ('ThanhBinh' if r['id'] == 'TB' else r['label'] + ' · giọng ' + ('1' if r['seed'] == 11 else '2')) for r in rows}, ensure_ascii=False)};
  const statusEl = document.getElementById('status'), dname = document.getElementById('d-name'), note = document.getElementById('note');
  const buttons = [...document.querySelectorAll('button.pick')];
  let current = null, db = null, ref = null, version = null;
  const show = (pick) => {{
    current = pick;
    dname.textContent = pick ? (nameOf[pick] || pick) : 'chưa chọn';
    dname.classList.toggle('has', !!pick);
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === pick)));
    document.querySelectorAll('.card').forEach((c) => c.classList.toggle('picked', c.dataset.id === pick));
  }};
  // one clip at a time: starting a clip pauses the others
  document.addEventListener('play', (e) => document.querySelectorAll('audio').forEach((a) => {{ if (a !== e.target) a.pause(); }}), true);
  const save = async (pick) => {{
    if (!ref) return;
    statusEl.textContent = 'Đang lưu…';
    try {{
      await ref.set({{pick, note: note.value.slice(0, 1000), updatedAt: new Date().toISOString()}});
      statusEl.textContent = 'Đã lưu. Claude sẽ đọc lựa chọn này.';
    }} catch (e) {{
      statusEl.textContent = e && e.code === 'permission_denied' ? 'Bạn chỉ có quyền xem trang này, nên không lưu được lựa chọn.' : 'Chưa lưu được. Thử lại sau.';
    }}
  }};
  buttons.forEach((b) => b.addEventListener('click', () => {{ show(b.dataset.id); save(b.dataset.id); }}));
  let t = null;
  note.addEventListener('input', () => {{ clearTimeout(t); t = setTimeout(() => {{ if (current) save(current); }}, 900); }});
  buttons.forEach((b) => (b.disabled = true));
  (async () => {{
    db = await window.claude?.use?.('db');
    if (!db) {{ statusEl.textContent = 'Không lưu được lựa chọn ở chế độ xem này. Hãy nhắn Claude giọng bạn chọn.'; return; }}
    ref = db.doc('choice/current');
    buttons.forEach((b) => (b.disabled = false));
    ref.onSnapshot((snap) => {{
      const d = snap.exists ? snap.data() : null;
      show(d?.pick ?? null);
      if (d?.note != null && document.activeElement !== note) note.value = d.note;
      statusEl.textContent = d?.pick ? 'Lựa chọn đã lưu.' : 'Bấm «Chọn giọng này» trên giọng bạn thích.';
    }}, () => {{ statusEl.textContent = 'Mất kết nối với dữ liệu trang.'; }});
  }})();
</script>
'''
(OUT / 'index.html').write_text(page, encoding='utf-8')
files = {f'audio/{p.name}': f'audio/{p.name}' for p in sorted((OUT / 'audio').iterdir())}
json.dump(files, open(OUT / 'files.json', 'w'), indent=1)
print(f'wrote {OUT.relative_to(ROOT)}/index.html · {len(files)} audio files')
