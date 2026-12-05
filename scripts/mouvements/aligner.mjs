// Aligne des poses détourées sur la première : même taille de toile, puis le décalage
// qui superpose le mieux la zone d'appui (les 10 % les plus bas du personnage).
// usage : node aligner.mjs ref.png autre1.png [autre2.png…] [--zone=0.10] [--plage=25] → écrit *-aligne.png
// --zone : part basse du personnage qui sert d’appui (debout : 0.07, les baskets seules) ; --plage : décalage cherché en px.
import sharp from "sharp";

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter(a => a.startsWith("--")).map(o => o.slice(2).split("=")));
const fichiers = args.filter(a => !a.startsWith("--"));
const PLAGE = +(opt.plage || 25), PART = +(opt.zone || 0.10);
const ref = await sharp(fichiers[0]).metadata();
const W = ref.width, H = ref.height;

async function masque(f) {
  const { data } = await sharp(f).resize(W, H, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = new Uint8Array(W * H); let bas = 0;
  for (let k = 0; k < W * H; k++) { const i = k * 4; const noir = data[i] < 6 && data[i + 1] < 6 && data[i + 2] < 6; if (data[i + 3] > 128 && !noir) { m[k] = 1; bas = Math.max(bas, (k / W) | 0); } }
  return { m, bas, data };
}
const A = await masque(fichiers[0]);
const zone = Math.round(H * PART);
for (const f of fichiers.slice(1)) {
  const B = await masque(f);
  let meilleur = { s: -1, dx: 0, dy: 0 };
  for (let dy = -PLAGE; dy <= PLAGE; dy++) for (let dx = -PLAGE; dx <= PLAGE; dx += 1) {
    let s = 0;
    for (let y = A.bas - zone; y <= A.bas; y += 2) { const yb = y - dy; if (yb < 0 || yb >= H) continue;
      for (let x = 0; x < W; x += 2) { const xb = x - dx; if (xb < 0 || xb >= W) continue; if (A.m[y * W + x] && B.m[yb * W + xb]) s++; } }
    if (s > meilleur.s) meilleur = { s, dx, dy };
  }
  const out = f.replace(/\.png$/, "-aligne.png");
  const fond = { r: 0, g: 0, b: 0, alpha: 0 };
  const img = await sharp(f).resize(W, H, { fit: "fill" }).png().toBuffer();
  await sharp({ create: { width: W, height: H, channels: 4, background: fond } })
    .composite([{ input: img, left: meilleur.dx, top: meilleur.dy }]).png().toFile(out);
  console.log(f, "décalage", meilleur.dx, meilleur.dy, "appui", A.bas, "→", B.bas);
}
