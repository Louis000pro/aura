// Recale la teinte de peau d'une pose sur celle de la pose de départ, mesurée sur le visage.
// Seuls les pixels de peau bougent (poids progressif), la tenue et les cheveux restent intacts.
// usage : node harmoniser.mjs depart.png pose.png sortie.png

import sharp from "sharp";

const peauPoids = (R, G, B) => {
  if (!(R > 150 && G > 90 && B > 50 && R - B > 45 && R >= G && G >= B)) return 0;
  return Math.min(1, (R - B - 45) / 30);
};
async function lire(f) { return sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); }
function visage({ data, info }) {
  const W = info.width; let x0 = W, x1 = 0, y0 = 1e9, y1 = 0;
  for (let i = 0; i < data.length; i += 4) { const R = data[i], G = data[i + 1], B = data[i + 2];
    if (data[i + 3] > 250 && R < 70 && G < 60 && B < 70) { const k = i / 4, x = k % W, y = (k / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  const a = [0, 0, 0, 0];
  for (let y = y0; y < y1 + 120; y++) for (let x = x0; x <= x1; x++) { const i = (y * W + x) * 4;
    if (data[i + 3] > 250 && peauPoids(data[i], data[i + 1], data[i + 2]) > 0.5) { a[0] += data[i]; a[1] += data[i + 1]; a[2] += data[i + 2]; a[3]++; } }
  return a.slice(0, 3).map(v => v / a[3]);
}
const [departF, poseF, sortie] = process.argv.slice(2);
const D = await lire(departF), P = await lire(poseF);
const ref = visage(D), cur = visage(P);
const gain = ref.map((v, c) => v / cur[c]);
const out = Buffer.from(P.data);
for (let i = 0; i < out.length; i += 4) {
  if (out[i + 3] < 10) continue;
  const w = peauPoids(out[i], out[i + 1], out[i + 2]); if (!w) continue;
  for (let c = 0; c < 3; c++) out[i + c] = Math.min(255, Math.round(out[i + c] * (1 + (gain[c] - 1) * w)));
}
await sharp(out, { raw: { width: P.info.width, height: P.info.height, channels: 4 } }).png().toFile(sortie);
console.log("visage", cur.map(Math.round).join(","), "→", ref.map(Math.round).join(","), "gains", gain.map(g => g.toFixed(3)).join(","));
