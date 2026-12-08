// Mesure, pour chaque pose détourée : surface des cheveux (taille du personnage),
// bas du corps (sol) et étendue horizontale des appuis (8 % du bas).
// usage : node mesure-poses.mjs fichier.png …


import sharp from "sharp";
export async function mesurer(f) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  let cheveux = 0, hx = 0, hy = 0, b = [1e9, 1e9, -1, -1];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, a = data[i + 3], R = data[i], G = data[i + 1], B = data[i + 2];
    if (a < 200 || R + G + B === 0) continue;
    if (x < b[0]) b[0] = x; if (x > b[2]) b[2] = x; if (y < b[1]) b[1] = y; if (y > b[3]) b[3] = y;
    if (R < 70 && G < 60 && B < 75) { cheveux++; hx += x; hy += y; }
  }
  const zone = b[3] - 0.08 * (b[3] - b[1]);
  let ax0 = 1e9, ax1 = -1;
  for (let y = Math.ceil(zone); y <= b[3]; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; if (data[i + 3] > 200 && data[i] + data[i + 1] + data[i + 2] > 0) { ax0 = Math.min(ax0, x); ax1 = Math.max(ax1, x); }
  }
  return { W, H, taille: Math.sqrt(cheveux), tete: [hx / cheveux, hy / cheveux], sol: b[3], appuis: [ax0, ax1], boite: b };
}
if (process.argv[1].endsWith("mesure-poses.mjs")) {
  for (const f of process.argv.slice(2)) {
    const m = await mesurer(f);
    console.log(f.split(/[\\/]/).pop().padEnd(32), "taille", m.taille.toFixed(1), "sol", m.sol, "appuis", m.appuis.join("-"));
  }
}
