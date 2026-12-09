// Étend une pose avec l'appareil prolongé de la pose de départ.
// La pose (détourée, non recalée) est posée par sa transformation de recalage (s, left, top,
// en coordonnées de la pose de départ) sur la toile prolongée du départ (décalée de gauche, haut).
// Dans son cadre : la pose elle-même (fondu de 24 px sur les côtés où elle touchait le bord) ;
// au-dehors : la toile prolongée du départ.
// usage : node etendre-pose.mjs depart-prolonge.png gauche haut pose.png s left top sortie.png
import sharp from "sharp";
sharp.cache(false);

const [, , fe, g0, h0, fb, ss, ll, tt, out, zone] = process.argv;
// zone (facultative, en coordonnées du cadre du départ) : x0,y0,x1,y1 où les trous de la pose sont comblés par le départ (appareil fixe mal détouré)
const Z = zone ? zone.split(",").map(Number) : null;
const gauche = +g0, haut = +h0, s = +ss, left = +ll, top = +tt;
const E = await sharp(fe).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = E.info.width, H = E.info.height;
const Bm = await sharp(fb).metadata();
const wb = Math.round(Bm.width * s), hb = Math.round(Bm.height * s);
const bx = Math.round(left + gauche), by = Math.round(top + haut);
const Bs = await sharp(fb).ensureAlpha().resize(wb, hb).raw().toBuffer();
const Bo = await sharp(fb).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const plein = (x, y) => { const i = (y * Bo.info.width + x) * 4; return Bo.data[i + 3] > 128 && Bo.data[i] + Bo.data[i + 1] + Bo.data[i + 2] > 0; };
const cote = { g: false, d: false, h: false, b: false };
for (let y = 0; y < Bo.info.height; y++) { if (plein(0, y)) cote.g = true; if (plein(Bo.info.width - 1, y)) cote.d = true; }
for (let x = 0; x < Bo.info.width; x++) { if (plein(x, 0)) cote.h = true; if (plein(x, Bo.info.height - 1)) cote.b = true; }
if (process.env.BANDE_E) Object.assign(cote, { g: true, d: true, h: true, b: true }); // la pose peut ne pas toucher le bord là où le départ le touchait
const F = 24, res = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4, ox = x - bx, oy = y - by;
  let w = 0;
  if (ox >= 0 && oy >= 0 && ox < wb && oy < hb) {
    w = 1;
    if (cote.g && ox < F) w = Math.min(w, ox / F);
    if (cote.d && ox > wb - 1 - F) w = Math.min(w, (wb - 1 - ox) / F);
    if (cote.h && oy < F) w = Math.min(w, oy / F);
    if (cote.b && oy > hb - 1 - F) w = Math.min(w, (hb - 1 - oy) / F);
  }
  const j = (oy * wb + ox) * 4;
  // bande du bord coupé : vide dans la pose → vide (pas de fantôme) ; la pose et l'appareil prolongé se recouvrent → l'appareil prolongé
  if (w > 0 && w < 1) w = Bs[j + 3] < 40 ? (process.env.BANDE_E ? 0 : 1) : (E.data[i + 3] > 40 ? 0 : 1); // BANDE_E : appareil fixe qui ne croise pas le personnage (barre)
  if (Z && w > 0) { const zx = x - gauche, zy = y - haut; if (zx >= Z[0] && zy >= Z[1] && zx < Z[2] && zy < Z[3] && Bs[j + 3] < 200 && E.data[i + 3] > 200) w = 0; }
  for (let c = 0; c < 4; c++) res[i + c] = Math.round((w > 0 ? Bs[j + c] : 0) * w + E.data[i + c] * (1 - w));
}
await sharp(res, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out);
console.log(out, JSON.stringify(cote));
