// Assemble une pose coupée au bord avec sa version élargie par ChatGPT (caméra reculée).
// La version élargie est calée sur l'origine (échelle + décalage, silhouettes de la même pose),
// puis : l'origine à l'intérieur de son cadre, la version élargie au-dehors, fondu de 24 px au bord.
// usage : node prolonger.mjs origine.png elargie.png sortie.png   (images détourées)
import sharp from "sharp";
sharp.cache(false);

const [, , fo, fn, out] = process.argv;
const lire = async f => { const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, W: info.width, H: info.height }; };
const O = await lire(fo), N = await lire(fn);
const plein = (I, x, y) => { const i = (y * I.W + x) * 4; return I.d[i + 3] > 128 && I.d[i] + I.d[i + 1] + I.d[i + 2] > 0 ? 1 : 0; };
function masque(I, k) { const w = Math.floor(I.W / k), h = Math.floor(I.H / k), m = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = plein(I, x * k + (k >> 1), y * k + (k >> 1)); return { m, w, h }; }
const centre = M => { let x = 0, y = 0, n = 0; for (let k = 0; k < M.m.length; k++) if (M.m[k]) { x += k % M.w; y += (k / M.w) | 0; n++; } return [x / n, y / n, n]; };

// côtés où l'origine touche le bord (le personnage ou l'appareil y est coupé)
const cote = { g: false, d: false, h: false, b: false };
for (let y = 0; y < O.H; y++) { if (plein(O, 0, y)) cote.g = true; if (plein(O, O.W - 1, y)) cote.d = true; }
for (let x = 0; x < O.W; x++) { if (plein(O, x, 0)) cote.h = true; if (plein(O, x, O.H - 1)) cote.b = true; }
// bande de calage : près des bords coupés, là où l'appareil se raccorde (30 % de la dimension)
const bande = (x, y, w, h) => { const q = 0.3; return (cote.g && x < w * q) || (cote.d && x > w * (1 - q)) || (cote.h && y < h * q) || (cote.b && y > h * (1 - q)) || !(cote.g || cote.d || cote.h || cote.b); };
// recherche : un pixel N(x,y) va en O(s*x+tx, s*y+ty) ; IoU dans l'intérieur de l'origine (bord exclu)
function chercher(k, s0, s1, ps, T0, plage) {
  const A = masque(O, k), B = masque(N, k), bord = Math.ceil(30 / k);
  const [ax, ay] = centre(A), [bx, by] = centre(B);
  let best = { v: -1 };
  for (let s = s0; s <= s1 + 1e-9; s += ps) {
    const t0 = T0 ? [T0.tx / k + (T0.s - s) * 0, T0.ty / k] : [ax - s * bx, ay - s * by];
    for (let dy = -plage; dy <= plage; dy++) for (let dx = -plage; dx <= plage; dx++) {
      const tx = (T0 ? T0.tx / k : ax - s * bx) + dx, ty = (T0 ? T0.ty / k : ay - s * by) + dy;
      let inter = 0, uni = 0;
      for (let y = bord; y < A.h - bord; y++) for (let x = bord; x < A.w - bord; x++) {
        const xb = Math.round((x - tx) / s), yb = Math.round((y - ty) / s);
        if (!bande(x, y, A.w, A.h)) continue;
        const b = xb >= 0 && yb >= 0 && xb < B.w && yb < B.h ? B.m[yb * B.w + xb] : 0, a = A.m[y * A.w + x];
        if (a & b) inter++; if (a | b) uni++;
      }
      const v = uni ? inter / uni : 0;
      if (v > best.v) best = { v, s, tx: tx * k, ty: ty * k };
    }
  }
  return best;
}
let T = chercher(8, 0.9, 2.2, 0.02, null, 6);
T = chercher(4, T.s - 0.03, T.s + 0.03, 0.005, T, 4);
T = chercher(2, T.s - 0.006, T.s + 0.006, 0.002, T, 3);

// toile : l'origine plus ce que la version élargie apporte autour
const nx0 = T.tx, ny0 = T.ty, nx1 = T.tx + N.W * T.s, ny1 = T.ty + N.H * T.s;
const gauche = Math.max(0, Math.ceil(-nx0)), haut = Math.max(0, Math.ceil(-ny0));
const W = Math.ceil(Math.max(O.W, nx1)) + gauche, H = Math.ceil(Math.max(O.H, ny1)) + haut;
const nb = await sharp(fn).resize(Math.round(N.W * T.s), Math.round(N.H * T.s)).png().toBuffer();
const fondN = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: nb, left: Math.round(nx0) + gauche, top: Math.round(ny0) + haut }]).raw().toBuffer();
const res = Buffer.alloc(W * H * 4);
const F = 24;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4, ox = x - gauche, oy = y - haut;
  let w = 0;
  if (ox >= 0 && oy >= 0 && ox < O.W && oy < O.H) w = Math.min(1, Math.min(ox, oy, O.W - 1 - ox, O.H - 1 - oy) / F);
  // on ne fond qu'aux bords où l'origine touchait : ailleurs l'origine garde tout son cadre
  if (w < 1 && ox >= 0 && oy >= 0 && ox < O.W && oy < O.H) {
    const coupe = (ox < F && cote.g) || (ox > O.W - 1 - F && cote.d) || (oy < F && cote.h) || (oy > O.H - 1 - F && cote.b);
    if (!coupe) w = 1;
  }
  const j = (oy * O.W + ox) * 4;
  // dans la bande de fondu, là où l'origine est vide, on garde le vide : sinon des restes de l'image élargie y apparaissent en fantôme
  if (w < 1 && ox >= 0 && oy >= 0 && ox < O.W && oy < O.H) w = fondN[i + 3] > 40 && O.d[j + 3] > 40 ? Math.min(w, 0.15) : (O.d[j + 3] < 40 ? 0 : w);
  for (let c = 0; c < 4; c++) {
    const vo = w > 0 ? O.d[j + c] : 0, vn = fondN[i + c];
    res[i + c] = Math.round(vo * w + vn * (1 - w));
  }
}
await sharp(res, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out);
console.log(JSON.stringify({ s: +T.s.toFixed(3), tx: Math.round(T.tx), ty: Math.round(T.ty), iou: +T.v.toFixed(3), W, H, gauche, haut }));
