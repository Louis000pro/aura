// Vérifie l'export des mouvements de Sasha et de Nora (exporter-tunnel.mjs) :
// chaque clé de GUIDE_RULES a ses poses chez les deux Guides, sur le canevas 1024,
// le bas du geste sur la ligne y=972, rien de collé à un bord, et aucune image en trop.
// usage : node scripts/mouvements/check-export.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

sharp.cache(false);
const racine = fileURLToPath(new URL("../../", import.meta.url));
const lire = f => fs.readFileSync(path.join(racine, f), "utf8");
const manifeste = lire("src/lib/mouvementsGuides.ts");
const version = manifeste.match(/VERSION_MOUVEMENTS = "([^"]+)"/)[1];
const poses = Object.fromEntries([...manifeste.matchAll(/^ {2}([a-z]+): (\d+),$/gm)].map(m => [m[1], +m[2]]));
const cles = [...new Set([...lire("src/lib/exerciseGuides.ts").matchAll(/key: "([a-z]+)"/g)].map(m => m[1]))];
const fautes = [];

for (const c of cles) if (!poses[c]) fautes.push(`${c} : aucune pose de Guide`);
for (const c of Object.keys(poses)) if (!cles.includes(c)) fautes.push(`${c} : dans le manifeste mais dans aucune règle`);

for (const guide of ["sasha", "nora"]) {
  const dossier = path.join(racine, "public/entrainement/mouvements", version, guide);
  const attendus = new Set();
  for (const [c, n] of Object.entries(poses)) for (let i = 1; i <= n; i++) {
    const nom = `${c}-${i}.webp`; attendus.add(nom);
    const f = path.join(dossier, nom);
    if (!fs.existsSync(f)) { fautes.push(`${guide}/${nom} absente`); continue; }
    const { data, info } = await sharp(fs.readFileSync(f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width !== 1024 || info.height !== 1024) { fautes.push(`${guide}/${nom} : ${info.width}x${info.height}`); continue; }
    let l = 1024, t = 1024, r = -1, b = -1;
    for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) if (data[(y * 1024 + x) * 4 + 3] > 24) {
      if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
    }
    if (r < 0) { fautes.push(`${guide}/${nom} transparente`); continue; }
    if (l === 0 || t === 0 || r === 1023 || b === 1023) fautes.push(`${guide}/${nom} touche un bord`);
    // le bas commun du mouvement est sur 972 : une pose peut finir plus haut (saut), jamais plus bas
    if (b > 974) fautes.push(`${guide}/${nom} : bas à ${b}, sous la ligne de sol`);
  }
  for (const f of fs.readdirSync(dossier)) if (!attendus.has(f)) fautes.push(`${guide}/${f} en trop`);
}

if (fautes.length) { console.error(fautes.join("\n")); process.exit(1); }
console.log(`${Object.keys(poses).length} mouvements, ${Object.values(poses).reduce((a, b) => a + b, 0)} poses par Guide : export conforme`);
