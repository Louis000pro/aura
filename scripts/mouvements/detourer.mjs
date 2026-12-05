// Détoure une pose générée sur fond uni : fond relevé sur les bords, région de fond
// trouvée par remplissage depuis les bords (jamais un trou au milieu du personnage),
// bord progressif, couleur du fond retirée des pixels de bord (« décontamination »).
// Une ombre portée sur le fond devient une ombre semi-transparente noire.
// usage : node detourer.mjs entree.webp sortie.png [--seuil=60] [--sansombre]

import sharp from "sharp";

const [, , entree, sortie, ...opts] = process.argv;
const opt = Object.fromEntries(opts.map(o => o.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? true]));
const HAUT = +(opt.seuil || 60), BAS = +(opt.bas || 10);

const { data, info } = await sharp(entree).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const px = (x, y) => (y * W + x) * 4;

// fond = médiane des bords
const bord = [];
for (let x = 0; x < W; x += 2) { bord.push(px(x, 0), px(x, H - 1)); }
for (let y = 0; y < H; y += 2) { bord.push(px(0, y), px(W - 1, y)); }
const med = c => { const v = bord.map(i => data[i + c]).sort((a, b) => a - b); return v[v.length >> 1]; };
const B = [med(0), med(1), med(2)];
const dist = i => Math.hypot(data[i] - B[0], data[i + 1] - B[1], data[i + 2] - B[2]);

// remplissage depuis les bords
const fond = new Uint8Array(W * H);
const pile = [];
for (let x = 0; x < W; x++) { pile.push(x, 0, x, H - 1); }
for (let y = 0; y < H; y++) { pile.push(0, y, W - 1, y); }
// poches de fond enfermées (entre deux bras…) : tout pixel quasi identique au fond
// devient une graine. Le personnage n'a aucune couleur à moins de 12 du gris de fond.
for (let k = 0; k < W * H; k++) if (dist(k * 4) < 12) pile.push(k % W, (k / W) | 0);
while (pile.length) {
  const y = pile.pop(), x = pile.pop();
  if (x < 0 || y < 0 || x >= W || y >= H) continue;
  const k = y * W + x; if (fond[k]) continue;
  if (dist(k * 4) > HAUT) continue;
  fond[k] = 1;
  pile.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
}

const out = Buffer.alloc(W * H * 4);
for (let k = 0; k < W * H; k++) {
  const i = k * 4;
  let a = 1;
  if (fond[k]) {
    const d = dist(i);
    a = Math.min(1, Math.max(0, (d - BAS) / (HAUT - BAS)));
    // ombre : pixel plus sombre que le fond, gris (peu saturé)
    const lum = (data[i] + data[i + 1] + data[i + 2]) / 3, lumB = (B[0] + B[1] + B[2]) / 3;
    const sat = Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
    if (lum < lumB && sat < 18 && d < HAUT) {
      const ombre = Math.min(0.85, (lumB - lum) / lumB);
      if (opt.sansombre) { out[i + 3] = 0; continue; }
      out[i] = out[i + 1] = out[i + 2] = 0; out[i + 3] = Math.round(ombre * 255 * (ombre > 0.04 ? 1 : 0));
      continue;
    }
  }
  if (a <= 0) { out[i + 3] = 0; continue; }
  for (let c = 0; c < 3; c++) {
    const v = a < 1 ? (data[i + c] - (1 - a) * B[c]) / a : data[i + c];
    out[i + c] = Math.max(0, Math.min(255, Math.round(v)));
  }
  out[i + 3] = Math.round(a * 255);
}
await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(sortie);
console.log("fond", B.join(","), "→", sortie);
