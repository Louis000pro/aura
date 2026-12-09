// Bouche les trous du détourage dans une zone : fermeture du masque (dilatation puis érosion),
// les pixels ajoutés reprennent leur couleur dans l'image d'origine (non détourée).
// usage : node boucher-trous.mjs det.png origine.webp x0,y0,x1,y1 rayon sortie.png
import sharp from "sharp";
sharp.cache(false);
const [, , fd, fo, zone, r0, out, f0] = process.argv;
const F = f0 ? +f0 : 1; // facteur d'assombrissement des pixels bouchés (dessus du chapeau dessiné presque couleur du fond)
const [x0, y0, x1, y1] = zone.split(",").map(Number), R = +r0;
const D = await sharp(fd).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = D.info.width, H = D.info.height;
const O = await sharp(fo).resize(W, H).ensureAlpha().raw().toBuffer();
const m = new Uint8Array(W * H); for (let k = 0; k < W * H; k++) m[k] = D.data[k * 4 + 3] > 128 ? 1 : 0;
const pas = (src, op) => { const t = new Uint8Array(W * H), u = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = op ? 0 : 1; for (let d = -R; d <= R; d++) { const xx = x + d; if (xx < 0 || xx >= W) continue; const s = src[y * W + xx]; v = op ? v | s : v & s; } t[y * W + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = op ? 0 : 1; for (let d = -R; d <= R; d++) { const yy = y + d; if (yy < 0 || yy >= H) continue; const s = t[yy * W + x]; v = op ? v | s : v & s; } u[y * W + x] = v; }
  return u; };
const ferme = pas(pas(m, 1), 0);
let n = 0;
for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
  const k = y * W + x; if (!ferme[k]) continue;
  if (D.data[k * 4 + 3] > 200) { // pixel gardé mais couleur du fond (dessus du chapeau) : on l'assombrit aussi
    const r = D.data[k * 4], g = D.data[k * 4 + 1], bb = D.data[k * 4 + 2];
    if (F < 1 && Math.abs(r - 125) < 22 && Math.abs(g - 125) < 22 && Math.abs(bb - 125) < 22) for (let c = 0; c < 3; c++) D.data[k * 4 + c] = Math.round(D.data[k * 4 + c] * F);
    continue;
  }
  for (let c = 0; c < 3; c++) D.data[k * 4 + c] = Math.round(O[k * 4 + c] * F); D.data[k * 4 + 3] = 255; n++;
}
await sharp(D.data, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out);
console.log(out, n, "pixels bouchés");
