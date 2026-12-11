// Exporte les 14 décors de base du tunnel (2026-12-11, GO de Louis : « Oui, les 14 de base »).
// mouvements-src/decors/hauteur/<id>.webp (2:3) → public/entrainement/decors/v1/<id>.webp.
// Seule la version en hauteur sert : le tunnel est une colonne, sur ordinateur aussi (448 px),
// et la version en largeur y perdrait ce qui dit le lieu.
// Les 14 décors à gagner attendent leur règle de déblocage : ils ne sont pas exportés.
// usage : node scripts/mouvements/exporter-decors.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

sharp.cache(false);
const racine = fileURLToPath(new URL("../../", import.meta.url));
// Même liste que DECORS_BASE dans src/lib/decorsTunnel.ts (check-decors le vérifie).
const BASE = ["salle", "loft", "sallesoir", "garage", "chambre", "salon", "salonsoir", "studio", "hotel", "parc", "piste", "quai", "toits", "balcon"];
const dossier = path.join(racine, "public/entrainement/decors/v1");
fs.mkdirSync(dossier, { recursive: true });
for (const id of BASE) {
  const f = path.join(racine, "mouvements-src/decors/hauteur", `${id}.webp`);
  if (!fs.existsSync(f)) throw new Error(`décor absent : ${id}`);
  await sharp(fs.readFileSync(f)).webp({ quality: 80, effort: 6 }).toFile(path.join(dossier, `${id}.webp`));
}
console.log(BASE.length, "décors de base, en hauteur");
