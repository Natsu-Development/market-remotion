/**
 * What each view adds to the board elements: the series label and the handwritten title of every scene, and the
 * like / share ending (user 2026-10-22: the last screen is NOT a zoom-out over the whole wall like the reference films,
 * it stays the like-and-share card as before, redesigned for the new template).
 */
import {flattenPath, rbox, type Pt} from './geom.ts';
import {INKS, LABEL, LINE_HEIGHT, SPEED, TITLE, measureText, mkStroke, tr, writeText, type Drawable, type GlyphSet, type SceneIn, type Stroke} from './plan.ts';

const blank = (key: string, scene: number, beat = 0): Drawable => ({key, scene, beat, kind: 'extra', strokes: [], glyphs: [], fills: [], t0: 0, t1: 0, fillAt: 0});

const iconStrokes = (icons: Record<string, string[]>, name: string, x: number, y: number, size: number, color: string, stroke = 1.8): Stroke[] => {
  const out: Stroke[] = [];
  const k = size / 24;
  for (const d of icons[name] ?? []) {
    for (const poly of flattenPath(d)) {
      const s = mkStroke(tr(poly, x, y, k), stroke * k, color, 'ink', SPEED.shape);
      if (s) out.push(s);
    }
  }
  return out;
};

export type ViewMeta = {label: string; heading?: string; disclaimer?: string; brand?: string; logo?: string; outroLine?: string};

/** The title and label of a scene's view, or the whole ending card. */
export const viewExtras = (icons: Record<string, string[]>) => (i: number, scene: SceneIn, origin: Pt, G: GlyphSet | null, meta: ViewMeta): {pre: Drawable[]; post: Drawable[]} => {
  const [vx, vy] = origin;
  const pre: Drawable[] = [];
  if (scene.visual.type !== 'outro') {
    const label = blank(`${scene.id}#label`, i);
    label.staticText = {x: vx + LABEL.x, y: vy + LABEL.y, text: meta.label, size: 28, color: INKS.grey, font: 'mono'};
    pre.push(label);
    if (meta.heading) {
      const title = blank(`${scene.id}#title`, i);
      const box = writeText(G, meta.heading, vx + TITLE.x, vy + TITLE.y, TITLE.size, INKS.ink, 'left', title.glyphs, title.strokes, undefined, SPEED.title);
      // a yellow marker swipe under the lower half of the words, put on after the writing and shown beneath it; one per
      // line, as a long title is written on two (user 2026-10-23, scene 01)
      meta.heading.normalize('NFC').split('\n').forEach((ln, li) => {
        const y = box.y0 + li * TITLE.size * LINE_HEIGHT + TITLE.size * 0.78;
        const m = mkStroke([[box.x0 - 10, y + 3], [box.x0 + measureText(G, ln, TITLE.size) + 14, y - 3]], TITLE.size * 0.42, INKS.yellow, 'marker', SPEED.shape * 1.5, 0.9);
        if (m) title.strokes.push(m);
      });
      pre.push(title);
    }
    return {pre, post: []};
  }

  // ---- the ending: logo card, the channel's name written, three actions drawn with their words, the closing line
  const cx = vx + 540;
  const logo = blank(`${scene.id}#logo`, i);
  logo.image = {src: meta.logo ?? 'logo/chung-vit.png', x: cx - 150, y: vy + 300, w: 300, h: 300, rot: -3};
  pre.push(logo);

  const name = blank(`${scene.id}#name`, i);
  const nb = writeText(G, meta.brand ?? 'Chứng Vịt', cx, vy + 650, 120, INKS.ink, 'center', name.glyphs, name.strokes);
  const um = mkStroke([[nb.x0 - 12, nb.y0 + 120 * 0.86], [nb.x1 + 12, nb.y0 + 120 * 0.8]], 120 * 0.36, INKS.yellow, 'marker', SPEED.shape * 1.5, 0.9);
  if (um) name.strokes.push(um);
  pre.push(name);

  const acts: {icon: string; word: string; color: string; x: number}[] = [
    {icon: 'heart', word: 'Thả tim', color: INKS.red, x: cx - 300},
    {icon: 'share', word: 'Chia sẻ', color: INKS.blue, x: cx},
    {icon: 'bell-ringing', word: 'Theo dõi', color: INKS.green, x: cx + 300},
  ];
  for (const a of acts) {
    const d = blank(`${scene.id}#${a.icon}`, i);
    d.strokes.push(...iconStrokes(icons, a.icon, a.x - 60, vy + 850, 120, a.color, 1.9));
    writeText(G, a.word, a.x, vy + 985, 54, a.color, 'center', d.glyphs, d.strokes);
    pre.push(d);
  }

  if (meta.outroLine) {
    const d = blank(`${scene.id}#line`, i);
    const w = measureText(G, meta.outroLine, 50);
    const size = w > 920 ? Math.floor((50 * 920) / w) : 50;
    writeText(G, meta.outroLine, cx, vy + 1090, size, INKS.ink, 'center', d.glyphs, d.strokes);
    pre.push(d);
  }

  if (meta.disclaimer) {
    const d = blank(`${scene.id}#disclaimer`, i);
    d.staticText = {x: cx, y: vy + 1180, text: meta.disclaimer, size: 26, color: INKS.grey, font: 'hand', align: 'center', maxWidth: 900};
    pre.push(d);
  }
  return {pre, post: []};
};

/** A paper card with tape for the logo (no hand: it is pinned, like a photo). */
export const logoCard = (x: number, y: number, w: number, h: number): Pt[] => rbox(x, y, w, h, 18);
