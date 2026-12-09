// Prolonge un mur coupé en haut et en bas en répétant la rangée de bord du mur d'origine,
// jusqu'au haut et au bas du mur dessiné sur l'image élargie (qui ne sert qu'à donner ces hauteurs).
// Le mur de l'image élargie hors du cadre est effacé. Le mur garde sa largeur et sa face d'origine.
// usage : node mur.mjs guide cle pose
import sharp from "sharp";
import fs from "fs";
sharp.cache(false);
const [, , g, k, p] = process.argv;
const info = JSON.parse(fs.readFileSync(`pro/${g}-${k}.json`, "utf8"));
const lire = async f => { const { data, info: i } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, W: i.width, H: i.height }; };
const P = await lire(`pro/${g}-${k}-${p}.png`), O = await lire(`det/${g}-${k}-${p}.png`);
const op = (I, x, y) => I.d[(y * I.W + x) * 4 + 3] > 128;
const clair = (I, x, y) => { const i = (y * I.W + x) * 4; return I.d[i + 3] > 128 && I.d[i] + I.d[i + 1] + I.d[i + 2] > 540; };
// largeur du mur : colonnes claires sur la rangée du haut et du bas de l'origine, à partir du bord gauche
const largeur = y => { let x = 0; while (x < O.W && clair(O, x, y)) x++; return x; };
const RH = 24, RB = O.H - 25; // rangées de référence, un peu à l'intérieur (la rangée du bord est souvent abîmée)
const wh = largeur(RH), wb = largeur(RB);
// bas des pieds : la plus basse rangée claire hors de la bande du mur
let pieds = O.H - 1; for (let y = O.H - 1; y > 0; y--) { let n = 0; for (let x = wb + 40; x < O.W; x++) if (clair(O, x, y)) n++; if (n > 10) { pieds = y; break; } }
const G = info.gauche, Ht = info.haut;
// hauteurs du mur sur l'image composée : le plus haut et le plus bas pixel clair, à gauche du cadre ou dans la bande du mur
let yTop = Ht, yBas = Ht + O.H - 1;
for (let y = 0; y < Ht; y++) { let n = 0; for (let x = Math.max(0, G - 60); x < G + wh; x++) if (clair(P, x, y)) n++; if (n > 6) { yTop = y; break; } }
for (let y = P.H - 1; y >= Ht + O.H; y--) { let n = 0; for (let x = Math.max(0, G - 60); x < G + wb; x++) if (clair(P, x, y)) n++; if (n > 6) { yBas = y; break; } }
// efface tout ce qui est hors du cadre d'origine, dans la bande du mur (gauche du cadre comprise)
const xMax = G + Math.max(wh, wb) + 30;
for (let y = 0; y < P.H; y++) for (let x = 0; x < Math.min(P.W, xMax); x++) {
  const dans = x >= G && y >= Ht && x < G + O.W && y < Ht + O.H; if (dans) continue;
  const i = (y * P.W + x) * 4; if (y > Ht + O.H - 1 && !clair(P, x, y)) continue; // garde l'ombre au sol
  P.d[i + 3] = 0;
}
// répète la rangée du bord
const copie = (ySrc, y0, y1, w) => { for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) { const s = (ySrc * O.W + x) * 4, t = (y * P.W + G + x) * 4; for (let c = 0; c < 4; c++) P.d[t + c] = O.d[s + c]; } };
yBas = Math.min(yBas, Ht + pieds - 8);
// efface le mur d'origine sous le bas retenu (dans sa bande)
for (let y = yBas + 1; y < P.H; y++) for (let x = Math.max(0, G - 4); x < G + wb + 8 && x < P.W; x++) if (P.d[(y * P.W + x) * 4 + 3] > 12) P.d[(y * P.W + x) * 4 + 3] = 0;
// dans le cadre, la bande du mur reprend exactement l'origine (sans le fondu du bord gauche)
for (let y = 0; y < Math.min(O.H, yBas - Ht + 1); y++) for (let x = 0; x < Math.max(wh, wb) + 6; x++) { const s = (y * O.W + x) * 4, t = ((Ht + y) * P.W + G + x) * 4; for (let c = 0; c < 4; c++) P.d[t + c] = O.d[s + c]; }
copie(RH, yTop, Ht + RH - 1, wh);
if (yBas > Ht + RB) copie(RB, Ht + RB + 1, yBas, wb);
// tranche du haut et du bas : un filet plus sombre de 3 px
const filet = (y, w) => { for (let x = 0; x < w; x++) { const t = (y * P.W + G + x) * 4; for (let c = 0; c < 3; c++) P.d[t + c] = Math.round(P.d[t + c] * 0.86); } };
for (let d = 0; d < 3; d++) { filet(yTop + d, wh); filet(yBas - d, wb); }
await sharp(P.d, { raw: { width: P.W, height: P.H, channels: 4 } }).png().toFile(`pro/${g}-${k}-${p}-m.png`);
fs.renameSync(`pro/${g}-${k}-${p}-m.png`, `pro/${g}-${k}-${p}.png`);
console.log(g, k, p, { wh, wb, yTop, yBas });
