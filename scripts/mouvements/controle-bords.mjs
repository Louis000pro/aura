// usage : node controle-bords.mjs dossier [filtre]. Une pose ne doit jamais toucher un bord : une main ou un disque coupé se voit dans le décor.
// Pour chaque image détourée : nombre de pixels du personnage collés à chaque bord (gauche, droite, haut, bas).

import fs from "fs";

import sharp from "sharp"; sharp.cache(false);
const dir = process.argv[2], filtre = process.argv[3] || "";
const out = [];
for (const f of fs.readdirSync(dir).filter(n => n.endsWith(".png") && n.includes(filtre) && !n.startsWith("cand") && !n.startsWith("fd-"))) {
  const { data, info } = await sharp(`${dir}/${f}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info, b = [0, 0, 0, 0];
  const plein = (x, y) => { const i = (y * W + x) * 4; return data[i + 3] > 128 && data[i] + data[i + 1] + data[i + 2] > 0; };
  for (let y = 0; y < H; y++) { if (plein(0, y) || plein(1, y)) b[0]++; if (plein(W - 1, y) || plein(W - 2, y)) b[1]++; }
  for (let x = 0; x < W; x++) { if (plein(x, 0) || plein(x, 1)) b[2]++; if (plein(x, H - 1) || plein(x, H - 2)) b[3]++; }
  if (b.some(v => v > 0)) out.push([f, b]);
}
for (const [f, b] of out) console.log(f.padEnd(44), "gauche", b[0], "droite", b[1], "haut", b[2], "bas", b[3]);
console.log(out.length, "images touchent un bord");
