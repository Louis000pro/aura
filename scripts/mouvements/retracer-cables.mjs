// Retrace les câbles d'un mouvement prolongé : une droite de la poulie (repérée sur l'image élargie du
// départ) jusqu'à la poignée de chaque pose (repérée sur la pose d'origine). Les morceaux faux
// (câble du départ élargi, câble d'origine coupé au bord) sont effacés avant.
// usage : node retracer-cables.mjs guide cle depart,milieu,fin
import sharp from "sharp";
import fs from "fs";
import { cables, lirePix } from "./cables.mjs";
sharp.cache(false);

const [, , g, k, liste] = process.argv;
const poses = liste.split(",");
const info = JSON.parse(fs.readFileSync(`pro/${g}-${k}.json`, "utf8"));
const rec = JSON.parse(fs.readFileSync("recalage-tout.json", "utf8")).find(x => x.k === k && x.g === g);
const ext = await cables(`det/pro-${g}_${k}-${poses[0]}.png`);
const mapE = p => [p[0] * info.s + info.tx + info.gauche, p[1] * info.s + info.ty + info.haut];
const dist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2; t = Math.max(0, Math.min(1, t)); return [Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), t * Math.sqrt(L2)]; };

for (let i = 0; i < poses.length; i++) {
  const p = poses[i], t = i === 0 ? [1, 0, 0] : rec.echelles[i - 1];
  const mapO = q => [q[0] * t[0] + t[1] + info.gauche, q[1] * t[0] + t[2] + info.haut];
  const ori = await cables(`det/${g}-${k}-${p}.png`, 0, 0.5, 25);
  const I = await lirePix(`pro/${g}-${k}-${p}.png`);
  const coul = [38, 38, 42];
  const traits = [];
  for (const cote of ["g", "d"]) {
    const e = ext[cote], o = ori[cote];
    if (!e) { console.log(p, cote, "pas de câble sur l'image élargie"); continue; }
    const A = mapE(e.haut), He = mapE(e.bas);
    const efface = [[A, He, 0, 7, false, true]]; // le câble de l'image élargie n'existe qu'hors du cadre d'origine
    let H = He;
    if (o) { const Q = mapO(o.haut), Ho = mapO(o.bas); efface.push([Q, Ho, 30]); if (Ho[0] - info.gauche > 15 && Ho[0] - info.gauche < 1009) H = Ho; }
    traits.push([A, H]);
    efface.push([A, H, 35, 20, true]);
    // efface : pixels sombres à moins de 7 px du segment, en épargnant la fin côté poignée
    for (const [a, b, garde, larg = 7, fin = false, dehors = false] of efface) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - larg - 1)), x1 = Math.min(I.W - 1, Math.ceil(Math.max(a[0], b[0]) + larg + 1));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - larg - 1)), y1 = Math.min(I.H - 1, Math.ceil(Math.max(a[1], b[1]) + larg + 1));
      const sombreXY = (x, y) => { const j = (y * I.W + x) * 4, r = I.d[j], gg = I.d[j + 1], bb = I.d[j + 2]; return I.d[j + 3] > 150 && r + gg + bb < 360 && Math.max(r, gg, bb) - Math.min(r, gg, bb) < 45; };
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const [dd, tt] = dist([x, y], a, b); if (dd > larg || tt > L - garde) continue;
        if (dehors) { const ox = x - info.gauche, oy = y - info.haut; if (ox > 24 && oy > 24 && ox < 1000 && oy < 1512) continue; }
        if (fin) { let n = 0; for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < I.W && yy < I.H && sombreXY(xx, yy)) n++; } if (n > 21) continue; }
        const j = (y * I.W + x) * 4, r = I.d[j], gg = I.d[j + 1], bb = I.d[j + 2];
        if (r + gg + bb < 360 && Math.max(r, gg, bb) - Math.min(r, gg, bb) < 45) I.d[j + 3] = 0;
      }
    }
    console.log(p, cote, "poulie", A.map(Math.round), "poignée", H.map(Math.round));
  }
  // trace : trait de 4,5 px antialiasé, avec un léger reflet au centre
  for (const [a, b] of traits) {
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - 5)), x1 = Math.min(I.W - 1, Math.ceil(Math.max(a[0], b[0]) + 5));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - 5)), y1 = Math.min(I.H - 1, Math.ceil(Math.max(a[1], b[1]) + 5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const [dd] = dist([x, y], a, b); const al = Math.max(0, Math.min(1, 2.75 - dd)); if (!al) continue;
      const j = (y * I.W + x) * 4, ao = I.d[j + 3] / 255, reflet = dd < 0.6 ? 30 : 0;
      for (let c = 0; c < 3; c++) I.d[j + c] = Math.round((coul[c] + reflet) * al + I.d[j + c] * ao * (1 - al)) / Math.max(1e-6, al + ao * (1 - al)) | 0;
      I.d[j + 3] = Math.round(255 * (al + ao * (1 - al)));
    }
  }
  await sharp(I.d, { raw: { width: I.W, height: I.H, channels: 4 } }).png().toFile(`pro/${g}-${k}-${p}-c.png`);
  fs.renameSync(`pro/${g}-${k}-${p}-c.png`, `pro/${g}-${k}-${p}.png`);
}
