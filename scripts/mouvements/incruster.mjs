// Pose détourée (PNG avec alpha, ombre de contact comprise) → posée sur un décor.
// usage : node incruster.mjs pose.png decor.webp sortie.png [--ombre=aucune|contact|douce] [--sol=0.86] [--largeur=0.86] [--teinte=0.06] [--cote=1024]

import sharp from "sharp";

const [, , poseF, decorF, sortie, ...opts] = process.argv;
const opt = Object.fromEntries(opts.map(o => o.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? true]));
const MODE = opt.ombre || "douce";
const SOL = +(opt.sol || 0.86), LARG = +(opt.largeur || 0.86), TEINTE = +(opt.teinte ?? 0.06), COTE = +(opt.cote || 1024);

// 1. décor au format carré
const decor = await sharp(decorF).resize(COTE, COTE, { fit: "cover" }).removeAlpha().raw().toBuffer();

// 2. pose : on sépare le personnage (alpha > 0.6 à peu près opaque ou coloré) de l'ombre extraite (pixels noirs)
const { data: P, info } = await sharp(poseF).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const w0 = info.width, h0 = info.height;
let minX = w0, maxX = 0, minY = h0, maxY = 0;
for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) {
  const i = (y * w0 + x) * 4; const noir = P[i] === 0 && P[i + 1] === 0 && P[i + 2] === 0;
  if (P[i + 3] > 128 && !noir) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
}
// boîte imposée (union de toutes les poses d'un mouvement) : sinon chaque pose aurait sa propre échelle
if (opt.boite) [minX, minY, maxX, maxY] = opt.boite.split(",").map(Number);
// on recadre sur le personnage (marge pour l'ombre) avant de mettre à l'échelle
const mg = Math.round((maxX - minX) * 0.06);
const cx0 = Math.max(0, minX - mg), cy0 = Math.max(0, minY - mg), cx1 = Math.min(w0, maxX + mg), cy1 = Math.min(h0, maxY + mg);
const ech = (COTE * LARG) / (maxX - minX);
const pw = Math.round((cx1 - cx0) * ech), ph = Math.round((cy1 - cy0) * ech);
const ox = Math.round(COTE / 2 - ((minX + maxX) / 2 - cx0) * ech);
const oy = Math.round(COTE * SOL - (maxY - cy0) * ech);
minX -= cx0; maxX -= cx0; minY -= cy0; maxY -= cy0;

let pose = await sharp(poseF).extract({ left: cx0, top: cy0, width: cx1 - cx0, height: cy1 - cy0 }).resize(pw, ph).ensureAlpha().raw().toBuffer();
// séparer personnage et ombre extraite
const perso = Buffer.from(pose), ombreX = Buffer.alloc(pw * ph * 4);
for (let k = 0; k < pw * ph; k++) {
  const i = k * 4;
  if (pose[i] < 6 && pose[i + 1] < 6 && pose[i + 2] < 6 && pose[i + 3] < 230) { ombreX[i + 3] = pose[i + 3]; perso[i + 3] = 0; }
}

// teinte d'ambiance : moyenne du sol sous le personnage
let r = 0, g = 0, b = 0, n = 0;
for (let y = Math.round(COTE * SOL); y < COTE; y++) for (let x = 0; x < COTE; x += 3) { const i = (y * COTE + x) * 3; r += decor[i]; g += decor[i + 1]; b += decor[i + 2]; n++; }
r /= n; g /= n; b /= n;
for (let k = 0; k < pw * ph; k++) { const i = k * 4; if (!perso[i + 3]) continue;
  perso[i] = Math.min(255, Math.round(perso[i] * (1 - TEINTE) + r * TEINTE * (perso[i] / 255) * 1.6));
  perso[i + 1] = Math.min(255, Math.round(perso[i + 1] * (1 - TEINTE) + g * TEINTE * (perso[i + 1] / 255) * 1.6));
  perso[i + 2] = Math.min(255, Math.round(perso[i + 2] * (1 - TEINTE) + b * TEINTE * (perso[i + 2] / 255) * 1.6));
}

const couches = [];
// ombre douce projetée : silhouette écrasée verticalement sur le sol, floutée
if (MODE === "douce") {
  const sil = Buffer.alloc(pw * ph); for (let k = 0; k < pw * ph; k++) sil[k] = perso[k * 4 + 3];
  const haut = Math.max(8, Math.round(ph * 0.07));
  const pad = Math.round(haut * 2);
  const ecrase = await sharp(sil, { raw: { width: pw, height: ph, channels: 1 } }).resize(pw, haut, { fit: "fill" })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: "#000000" }).blur(Math.max(6, haut * 0.6)).raw().toBuffer();
  const W2 = pw + 2 * pad, H2 = haut + 2 * pad;
  const om = Buffer.alloc(W2 * H2 * 4); for (let k = 0; k < W2 * H2; k++) { om[k * 4 + 3] = Math.round(ecrase[k] * 0.6); }
  const L = ox - pad, T = Math.round(oy + maxY * ech - haut * 0.62) - pad;
  const cl = Math.max(0, -L), ct = Math.max(0, -T);
  const ew = Math.min(W2 - cl, COTE - Math.max(0, L)), eh = Math.min(H2 - ct, COTE - Math.max(0, T));
  couches.push({ input: await sharp(om, { raw: { width: W2, height: H2, channels: 4 } }).extract({ left: cl, top: ct, width: ew, height: eh }).png().toBuffer(), left: Math.max(0, L), top: Math.max(0, T) });
}
if (MODE !== "aucune" && !opt.sansextrait) couches.push({ input: await sharp(ombreX, { raw: { width: pw, height: ph, channels: 4 } }).blur(1.2).png().toBuffer(), left: ox, top: oy });
couches.push({ input: await sharp(perso, { raw: { width: pw, height: ph, channels: 4 } }).png().toBuffer(), left: ox, top: oy });

await sharp(decor, { raw: { width: COTE, height: COTE, channels: 3 } }).composite(couches).png().toFile(sortie);
console.log(sortie, MODE);
