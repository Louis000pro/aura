// Exporte les poses de Sasha et de Nora vers l'app (2026-12-11).
// Pour chaque Guide et chaque mouvement de LISTE.md :
//   1. prend la pose retouchée (mouvements-src/<guide>-logos/) si elle existe, sinon l'originale ;
//   2. la détoure (detourer.mjs : fond gris retiré, ombre de contact gardée) ;
//   3. pose TOUTES les poses du mouvement sur un même canevas carré 1024, avec la même
//      transformation : le grand axe du geste occupe 920 px et le bas repose sur la ligne y=972.
//      C'est le contrat des anciens guides (normalize-guides.mjs) : la scène du tunnel s'y cale.
// Écrit public/entrainement/mouvements/v1/<guide>/<clé>-<n>.webp et src/lib/mouvementsGuides.ts.
// usage : node scripts/mouvements/exporter-tunnel.mjs [--only=squat,pompes] [--guide=sasha]
// Les générations d'origine ne sont jamais modifiées.

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

sharp.cache(false);
const racine = fileURLToPath(new URL("../../", import.meta.url));
const opt = Object.fromEntries(process.argv.slice(2).map(o => o.replace(/^--/, "").split("=")));
const GUIDES = opt.guide ? [opt.guide] : ["sasha", "nora"];
const SEUL = opt.only ? new Set(opt.only.split(",")) : null;
const VERSION = "v1";
const CANVAS = 1024, SPAN = 920, SOL = 972, SEUIL_ALPHA = 24;
// Tourné vers la droite à la génération : retourné en miroir ici (LISTE.md).
const MIROIR = new Set(["russiantwist"]);

// LISTE.md : « | clé | poses | note | », poses dans l'ordre de lecture.
const liste = fs.readFileSync(path.join(racine, "mouvements-src/sasha/LISTE.md"), "utf8")
  .split("\n").filter(l => /^\| [a-z]+ \|/.test(l))
  .map(l => l.split("|").map(s => s.trim()))
  .map(c => ({ cle: c[1], poses: c[2].split(",").map(s => s.trim()) }));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vaiiya-export-"));
const detoureur = fileURLToPath(new URL("detourer.mjs", import.meta.url));
const manifeste = {};

function boite(data, W, H) {
  let l = W, t = H, r = -1, b = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (data[(y * W + x) * 4 + 3] <= SEUIL_ALPHA) continue;
    if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
  }
  return r < 0 ? null : { l, t, r, b };
}

for (const guide of GUIDES) {
  const dossier = path.join(racine, "public/entrainement/mouvements", VERSION, guide);
  fs.mkdirSync(dossier, { recursive: true });
  manifeste[guide] = {};
  for (const { cle, poses } of liste) {
    if (SEUL && !SEUL.has(cle)) continue;
    const images = [];
    for (const pose of poses) {
      const retouche = path.join(racine, `mouvements-src/${guide}-logos/${cle}-${pose}.webp`);
      const origine = path.join(racine, `mouvements-src/${guide}/${cle}-${pose}.webp`);
      const src = fs.existsSync(retouche) ? retouche : origine;
      if (!fs.existsSync(src)) throw new Error(`pose absente : ${guide} ${cle}-${pose}`);
      const png = path.join(tmp, `${guide}-${cle}-${pose}.png`);
      execFileSync(process.execPath, [detoureur, src, png], { stdio: "ignore" });
      let img = sharp(fs.readFileSync(png));
      if (MIROIR.has(cle)) img = img.flop();
      const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      images.push({ data, info, b: boite(data, info.width, info.height) });
    }
    // même toile pour toutes les poses (integrer-pro / recaler-tout) : on le vérifie
    const { width: W, height: H } = images[0].info;
    if (images.some(i => i.info.width !== W || i.info.height !== H)) throw new Error(`${guide} ${cle} : toiles de tailles différentes`);
    const u = images.map(i => i.b).reduce((a, b) => ({ l: Math.min(a.l, b.l), t: Math.min(a.t, b.t), r: Math.max(a.r, b.r), b: Math.max(a.b, b.b) }));
    const bw = u.r - u.l + 1, bh = u.b - u.t + 1;
    const k = SPAN / Math.max(bw, bh);
    const nw = Math.round(bw * k), nh = Math.round(bh * k);
    const left = Math.round((CANVAS - nw) / 2), top = SOL - nh;
    for (let n = 0; n < images.length; n++) {
      const { data } = images[n];
      const geste = await sharp(data, { raw: { width: W, height: H, channels: 4 } })
        .extract({ left: u.l, top: u.t, width: bw, height: bh })
        .resize(nw, nh, { kernel: "lanczos3" }).png().toBuffer();
      await sharp({ create: { width: CANVAS, height: CANVAS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite([{ input: geste, left, top }])
        .webp({ quality: 82, alphaQuality: 90, effort: 6 })
        .toFile(path.join(dossier, `${cle}-${n + 1}.webp`));
    }
    manifeste[guide][cle] = images.length;
    process.stdout.write(`${guide} ${cle} ${images.length}  `);
  }
}
fs.rmSync(tmp, { recursive: true, force: true });

if (!SEUL && GUIDES.length === 2) {
  // Les deux Guides ont exactement les mêmes poses : le manifeste n'en garde qu'un compte.
  for (const cle of Object.keys(manifeste.sasha)) {
    if (manifeste.sasha[cle] !== manifeste.nora[cle]) throw new Error(`${cle} : ${manifeste.sasha[cle]} poses chez Sasha, ${manifeste.nora[cle]} chez Nora`);
  }
  const lignes = Object.entries(manifeste.sasha).map(([c, n]) => `  ${c}: ${n},`).join("\n");
  fs.writeFileSync(path.join(racine, "src/lib/mouvementsGuides.ts"),
`// Généré par scripts/mouvements/exporter-tunnel.mjs : ne pas éditer à la main.
// Le nombre de poses de chaque mouvement, identique pour Sasha et Nora, dans
// public/entrainement/mouvements/${VERSION}/<guide>/<clé>-<n>.webp.
export const VERSION_MOUVEMENTS = "${VERSION}";

export const POSES_MOUVEMENTS: Record<string, number> = {
${lignes}
};
`);
  console.log("\nmanifeste écrit :", Object.keys(manifeste.sasha).length, "mouvements");
}
