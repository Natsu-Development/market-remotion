/**
 * The pixels of a PNG photo, for marks measured off the picture itself (place.mjs `vol`: a session's volume bar on
 * FireAnt). 8-bit, non-interlaced greyscale / RGB / RGBA — what screencapture and the shot scripts write.
 *
 *   const img = readPng(abs('public/shots/…png'));   img.W, img.H, img.at(x, y) → [r, g, b]
 */
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';

export const readPng = (file) => {
  const buf = readFileSync(file);
  let pos = 8, W = 0, H = 0, depth = 0, type = 0, interlace = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), tag = buf.toString('latin1', pos + 4, pos + 8), body = buf.subarray(pos + 8, pos + 8 + len);
    if (tag === 'IHDR') [W, H, depth, type, interlace] = [body.readUInt32BE(0), body.readUInt32BE(4), body[8], body[9], body[12]];
    else if (tag === 'IDAT') idat.push(body);
    else if (tag === 'IEND') break;
    pos += 12 + len;
  }
  const ch = {0: 1, 2: 3, 4: 2, 6: 4}[type];
  if (depth !== 8 || !ch || interlace) throw new Error(`${file}: only 8-bit non-interlaced grey/RGB(A) PNGs (depth ${depth}, type ${type})`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = W * ch, px = Buffer.alloc(stride * H);
  for (let y = 0; y < H; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, row = y * stride, up = row - stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? px[row + i - ch] : 0, b = y ? px[up + i] : 0, c = i >= ch && y ? px[up + i - ch] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
      px[row + i] = (raw[src + i] + pred) & 255;
    }
  }
  const at = (x, y) => {
    const o = y * stride + x * ch;
    return ch < 3 ? [px[o], px[o], px[o]] : [px[o], px[o + 1], px[o + 2]];
  };
  return {W, H, at};
};
