/**
 * Text widths for the drawn stock-video panels (wyckoff, football, waterfall — 2026-12-02), so a label can wrap or a plate
 * can be sized without measuring in the browser (a measure taken before the web font lands is cached wrong).
 * Be Vietnam Pro advances were measured off the Google Fonts files the reel loads (latin + vietnamese subsets, weights
 * 600/700/800, PIL at 1000 px), in thousandths of an em; JetBrains Mono advances 0.6 em per glyph.
 */
type Weight = 600 | 700 | 800;

const TABLE: Record<Weight, [string, number[]]> = {
  600: ["0123456789 !\"#$%&'()*+,-./:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúý·—–×…−ĂăĐđĨĩŨũƠơƯưẠạẢảẤấẦầẨẩẪẫẬậẮắẰằẲẳẴẵẶặẸẹẺẻẼẽẾếỀềỂểỄễỆệỈỉỊịỌọỎỏỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỤụỦủỨứỪừỬửỮữỰựỲỳỴỵỶỷỸỹ", [692,415,660,674,716,674,693,596,656,693,230,320,367,833,648,863,755,208,449,449,508,637,332,607,319,528,319,332,568,744,568,605,1014,758,698,778,743,634,640,788,725,280,482,703,637,877,743,828,667,825,697,656,674,733,732,1039,753,701,664,489,515,489,594,724,260,652,662,624,662,611,401,654,600,285,292,584,277,895,590,652,662,662,416,527,434,581,588,879,591,592,514,462,426,462,483,758,758,758,758,640,640,640,292,292,828,828,828,828,745,745,701,660,660,660,660,615,615,615,294,294,656,656,656,656,598,598,592,288,868,696,612,817,653,758,660,786,677,292,294,745,598,828,660,745,587,758,660,758,660,758,660,758,660,758,660,758,660,758,660,758,660,758,660,758,660,758,660,758,660,640,615,640,615,640,615,640,615,640,615,640,615,640,615,640,615,292,294,292,294,828,656,828,656,828,656,828,656,828,656,828,656,828,656,828,656,828,656,828,656,828,651,828,656,745,598,745,598,745,598,745,598,745,598,745,598,745,598,701,592,701,592,701,592,701,592]],
  700: ["0123456789 !\"#$%&'()*+,-./:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúý·—–×…−ĂăĐđĨĩŨũƠơƯưẠạẢảẤấẦầẨẩẪẫẬậẮắẰằẲẳẴẵẶặẸẹẺẻẼẽẾếỀềỂểỄễỆệỈỉỊịỌọỎỏỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỤụỦủỨứỪừỬửỮữỰựỲỳỴỵỶỷỸỹ", [700,431,664,680,720,682,700,598,668,700,230,341,391,845,649,871,763,222,453,453,513,652,346,607,335,541,335,346,573,752,573,621,1018,769,709,780,751,642,644,790,732,290,491,716,643,888,749,828,679,826,712,666,686,738,745,1057,769,718,667,504,531,504,612,736,288,658,668,629,668,618,409,659,608,296,301,599,288,896,598,658,668,668,429,537,438,588,594,884,608,597,521,480,434,480,490,769,769,769,769,646,646,646,298,298,828,828,828,828,746,746,718,663,663,663,663,618,618,618,302,302,658,658,658,658,601,601,597,305,869,704,628,863,661,769,663,784,684,298,302,746,601,828,669,746,592,769,663,769,663,769,663,769,663,769,663,769,663,769,663,769,663,769,663,769,663,769,663,769,663,646,618,646,618,646,618,646,618,646,618,646,618,646,618,646,618,298,302,298,302,828,658,828,658,828,658,828,658,828,658,828,658,828,658,828,658,828,658,828,658,828,651,828,658,746,601,746,601,746,601,746,601,746,601,746,601,746,601,718,597,718,597,718,597,718,597]],
  800: ["0123456789 !\"#$%&'()*+,-./:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚÝàáâãèéêìíòóôõùúý·—–×…−ĂăĐđĨĩŨũƠơƯưẠạẢảẤấẦầẨẩẪẫẬậẮắẰằẲẳẴẵẶặẸẹẺẻẼẽẾếỀềỂểỄễỆệỈỉỊịỌọỎỏỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỤụỦủỨứỪừỬửỮữỰựỲỳỴỵỶỷỸỹ", [708,446,669,687,723,689,706,599,679,706,230,361,416,858,651,878,770,237,458,458,519,666,361,606,352,553,352,361,579,761,579,637,1023,780,721,781,758,649,647,793,740,301,499,728,650,900,754,829,690,828,726,677,698,742,758,1074,786,736,669,519,546,519,629,747,317,663,673,635,673,624,416,665,617,306,310,613,299,897,607,663,673,673,441,546,441,596,600,888,624,601,527,498,443,498,498,780,780,780,780,651,651,651,305,305,829,829,829,829,746,746,736,667,667,667,667,621,621,621,311,311,660,660,660,660,605,605,601,321,869,711,645,908,670,780,667,783,692,305,311,746,605,829,678,746,598,780,667,780,667,780,667,780,667,780,667,780,667,780,667,780,667,780,667,780,667,780,667,780,667,651,621,651,621,651,621,651,621,651,621,651,621,651,621,651,621,305,311,305,311,829,660,829,660,829,660,829,660,829,660,829,660,829,660,829,660,829,660,829,660,829,650,829,660,746,605,746,605,746,605,746,605,746,605,746,605,746,605,736,601,736,601,736,601,736,601]],
};

const MAPS = new Map<Weight, Map<string, number>>();
const mapOf = (w: Weight) => {
  let m = MAPS.get(w);
  if (!m) {
    const [chars, ws] = TABLE[w];
    m = new Map([...chars].map((c, k) => [c, ws[k] / 1000]));
    MAPS.set(w, m);
  }
  return m;
};

/** Width in px of `text` in Be Vietnam Pro at `size` px (weights under 600 read as 600, over 800 as 800). */
export const sansWidth = (text: string, size: number, weight = 700, letterSpacing = 0): number => {
  const w: Weight = weight >= 800 ? 800 : weight >= 700 ? 700 : 600;
  const m = mapOf(w);
  let em = 0;
  const chars = [...text.normalize('NFC')];
  for (const c of chars) em += m.get(c) ?? m.get(c.normalize('NFD')[0]) ?? 0.66;
  return em * size + letterSpacing * Math.max(0, chars.length - 1);
};

/** Width in px of `text` in JetBrains Mono at `size` px. */
export const monoWidth = (text: string, size: number, letterSpacing = 0): number => {
  const n = [...text].length;
  return n * size * 0.6 + letterSpacing * Math.max(0, n - 1);
};

/**
 * Splits `text` at spaces into at most `maxLines` lines no wider than `maxWidth` (Be Vietnam Pro): the balanced split
 * when two lines are needed (the longer line as short as it can be). Returns null when it does not fit.
 */
export const wrapSans = (text: string, size: number, maxWidth: number, maxLines = 2, weight = 700): string[] | null => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (sansWidth(words.join(' '), size, weight) <= maxWidth) return [words.join(' ')];
  if (maxLines < 2 || words.length < 2) return null;
  let best: string[] | null = null;
  let bestW = Infinity;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' ');
    const restWords = words.slice(k);
    const rest = maxLines > 2 ? wrapSans(restWords.join(' '), size, maxWidth, maxLines - 1, weight) : [restWords.join(' ')];
    if (!rest) continue;
    const lines = [a, ...rest];
    const widest = Math.max(...lines.map((l) => sansWidth(l, size, weight)));
    if (widest <= maxWidth && widest < bestW) { best = lines; bestW = widest; }
  }
  return best;
};
