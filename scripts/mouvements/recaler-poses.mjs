// Recale les poses d'un mouvement sur la première : même échelle, appuis fixes.
// Échelle : mains = écart de deux appuis ; pieds = longueur des baskets ; milieu = stature corrigée de l’écart des jambes ; fixe, mainsfixe, droite = pas d’échelle, décalage cherché sur la bande basse.
// Position : le sol sur la même ligne ; en x, les pieds (squat), les mains (pompes),
// le milieu des pieds (jumping jacks, pieds qui s'écartent).
// usage : node recaler-poses.mjs mode sortieDir ref.png pose2.png pose3.png   (mode : pieds | mains | milieu)

import path from "path";
import { mesurer } from "./mesure-poses.mjs";

import sharp from "sharp";
sharp.cache(false);

const [, , mode, sortie, ...fichiers] = process.argv;

async function cheveux(f) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pts = [];
  // la tête seulement : la moitié haute du corps (les baskets ont aussi des pixels sombres)
  const m = await mesurer(f), limite = m.sol - 0.5 * (m.sol - m.boite[1]);
  for (let y = 0; y < limite; y += 2) for (let x = 0; x < info.width; x += 2) {
    const i = (y * info.width + x) * 4;
    if (data[i + 3] > 200 && data[i] < 70 && data[i + 1] < 60 && data[i + 2] < 75 && data[i] + data[i + 1] + data[i + 2] > 0) pts.push(x, y);
  }
  return pts;
}
// pieds : moyenne x des 40 px les plus bas (baskets)
async function piedsX(f, sol) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let s = 0, n = 0;
  for (let y = sol - 40; y <= sol; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4; if (data[i + 3] > 200 && data[i] + data[i + 1] + data[i + 2] > 0) { s += x; n++; }
  }
  return s / n;
}

// longueur des baskets de profil : largeur des pixels opaques des 30 px les plus bas
async function basket(f, sol) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const largeurs = [];
  for (let y = sol - 30; y <= sol - 6; y++) {
    let a = 1e9, b = -1;
    for (let x = 0; x < info.width; x++) { const i = (y * info.width + x) * 4; if (data[i + 3] > 200 && data[i] + data[i + 1] + data[i + 2] > 0) { a = Math.min(a, x); b = Math.max(b, x); } }
    if (b > a) largeurs.push(b - a);
  }
  largeurs.sort((p, q) => p - q);
  return largeurs[largeurs.length >> 1];
}
// sommet de la tête : plus haut pixel de cheveux dans la moitié haute du corps
async function sommet(f, m) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const limite = m.sol - 0.5 * (m.sol - m.boite[1]);
  for (let y = 0; y < limite; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4;
    if (data[i + 3] > 200 && data[i] < 70 && data[i + 1] < 60 && data[i + 2] < 75 && data[i] + data[i + 1] + data[i + 2] > 0) return y;
  }
  return m.boite[1];
}
const ref = await mesurer(fichiers[0]);
const refH = await cheveux(fichiers[0]);
const grille = new Set();
for (let i = 0; i < refH.length; i += 2) grille.add((refH[i] >> 1) * 4096 + (refH[i + 1] >> 1));
const refPieds = await piedsX(fichiers[0], ref.sol);

function echelleCheveux(pts) {
  // centres
  const c = (p) => { let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; } return [x / (p.length / 2), y / (p.length / 2)]; };
  const [rx, ry] = c(refH), [px, py] = c(pts);
  let best = { s: 1, v: -1 };
  for (let s = 0.82; s <= 1.18; s += 0.005) {
    for (let dx = -14; dx <= 14; dx += 2) for (let dy = -14; dy <= 14; dy += 2) {
      let v = 0;
      for (let i = 0; i < pts.length; i += 4) {
        const x = (pts[i] - px) * s + rx + dx, y = (pts[i + 1] - py) * s + ry + dy;
        if (grille.has((Math.round(x) >> 1) * 4096 + (Math.round(y) >> 1))) v++;
      }
      // pénalise la surface en trop (sinon une échelle géante couvre tout)
      const score = v - Math.abs(pts.length / 4 * s * s - refH.length / 4) * 0.5;
      if (score > best.v) best = { s, v: score };
    }
  }
  return best.s;
}

const W = ref.W, H = ref.H;
const MARGE = 400;
const nomRef = path.join(sortie, path.basename(fichiers[0]));
await sharp(fichiers[0]).extend({ top: MARGE, bottom: MARGE, left: MARGE, right: MARGE, background: { r: 0, g: 0, b: 0, alpha: 0 } }).toFile(nomRef);
// masque de la bande basse de la référence (1/2 résolution), pour le recalage par zone
async function masqueDemi(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().resize({ width: Math.round((await sharp(buf).metadata()).width / 2), kernel: "nearest" }).raw().toBuffer({ resolveWithObject: true });
  const m = new Uint8Array(info.width * info.height);
  for (let k = 0; k < m.length; k++) { const i = k * 4; m[k] = data[i + 3] > 128 && data[i] + data[i + 1] + data[i + 2] > 0 ? 1 : 0; }
  return { m, w: info.width, h: info.height };
}
console.log(path.basename(fichiers[0]), "référence");
for (const f of fichiers.slice(1)) {
  const m = await mesurer(f);
  let s;
  if (mode === "mains") s = (ref.appuis[1] - ref.appuis[0]) / (m.appuis[1] - m.appuis[0]);
  else if (mode === "fixe" || mode === "mainsfixe" || mode === "droite") s = 1;
  else if (mode === "pieds") s = (await basket(fichiers[0], ref.sol)) / (await basket(f, m.sol));
  else {
    // stature : sommet des cheveux au sol ; les jambes écartées abaissent la tête de L(1-cos a)
    const H1 = ref.sol - (await sommet(fichiers[0], ref)), h = m.sol - (await sommet(f, m));
    const L = 0.5 * H1, e1 = (ref.appuis[1] - ref.appuis[0]) / 2;
    s = H1 / h;
    for (let k = 0; k < 6; k++) {
      const dx = Math.max(0, (m.appuis[1] - m.appuis[0]) / 2 * s - e1), a = Math.asin(Math.min(0.9, dx / L));
      s = (H1 - L * (1 - Math.cos(a))) / h;
    }
  }
  const w = Math.round(m.W * s), h = Math.round(m.H * s);
  const img = await sharp(f).resize(w, h).png().toBuffer();
  // ancre x dans la pose redimensionnée
  let ax, rax;
  if (mode === "mains" || mode === "mainsfixe") { ax = m.appuis[0] * s; rax = ref.appuis[0]; }
  else if (mode === "droite") { ax = m.appuis[1] * s; rax = ref.appuis[1]; }
  else if (mode === "milieu") { ax = (m.appuis[0] + m.appuis[1]) / 2 * s; rax = (ref.appuis[0] + ref.appuis[1]) / 2; }
  else { ax = (await piedsX(f, m.sol)) * s; rax = refPieds; }
  let left = Math.round(rax - ax), top = Math.round(ref.sol - m.sol * s);
  // familles sans échelle : on affine le décalage en superposant la bande basse (12 % du corps)
  if (mode === "fixe" || mode === "mainsfixe" || mode === "droite") {
    const A = await masqueDemi(fichiers[0]), B = await masqueDemi(img);
    const z0 = Math.round((ref.sol - 0.12 * (ref.sol - ref.boite[1])) / 2), z1 = Math.round(ref.sol / 2);
    let best = { v: -1, dx: 0, dy: 0 };
    const l0 = left / 2, t0 = top / 2;
    for (let dy = -12; dy <= 12; dy++) for (let dx = -60; dx <= 60; dx++) {
      let inter = 0, uni = 0;
      for (let y = z0; y <= z1; y++) { const yb = Math.round(y - t0 - dy); for (let x = 0; x < A.w; x++) {
        const xb = Math.round(x - l0 - dx); const b = yb >= 0 && yb < B.h && xb >= 0 && xb < B.w ? B.m[yb * B.w + xb] : 0; const a = A.m[y * A.w + x];
        if (a & b) inter++; if (a | b) uni++; } }
      const v = uni ? inter / uni : 0;
      if (v > best.v) best = { v, dx, dy };
    }
    left += best.dx * 2; top += best.dy * 2;
  }
  const pad = MARGE + 400;
  const toile = await sharp({ create: { width: W + 2 * pad, height: H + 2 * pad, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: img, left: left + pad, top: top + pad }]).png().toBuffer();
  await sharp(toile).extract({ left: pad - MARGE, top: pad - MARGE, width: W + 2 * MARGE, height: H + 2 * MARGE }).toFile(path.join(sortie, path.basename(f)));
  console.log(path.basename(f), "échelle", s.toFixed(3), "décalage", left, top);
}
