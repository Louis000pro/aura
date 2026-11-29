/* ════════════════════════════════════════════════════════════════════
   UNE GÊNE QUI REMPLACE (le point du matin, GO de Louis le 2026-11-29)

   Pur : aucune lecture, aucune écriture.

   Quand une gêne touche un mouvement, on cherche dans cet ordre :
   1. un mouvement qui fait LE MÊME TRAVAIL (même fonction, la règle des
      équivalents de R3) et qui ne sollicite pas la zone ;
   2. sinon, un mouvement qui travaille LES MÊMES MUSCLES sans la zone ;
   3. sinon, rien : le mouvement est retiré, et l'écran le dit.

   ⚠️ TOUJOURS PRATICABLE AU LIEU DE LA SÉANCE, TOUJOURS DE LA MÊME
   MESURE (répétitions ou chrono), jamais un mouvement déjà dans la
   séance, jamais un mouvement dont on ne sait pas ce qu'il sollicite.
   ════════════════════════════════════════════════════════════════════ */

import { PROPRIETES } from "@/lib/banqueEtapes";
import { exercicesDisponibles, trouverExercice, type LibExercise } from "@/lib/exerciseLibrary";
import { sollicite } from "@/lib/zonesMouvements";

export type LieuGene = "salle" | "halteres" | "poids";

const REGION: Record<LibExercise["zone"], string> = {
  jambes: "bas", fessiers: "bas", pectoraux: "haut", dos: "haut", epaules: "haut", bras: "haut",
  abdos: "tronc", cardio: "cardio", mobilite: "mobilite",
};

export type Remplacant ={ nom: string; comment: "meme_travail" | "memes_muscles" };

function libre(e: LibExercise, zones: string[], mode: LibExercise["mode"], exclus: Set<string>): boolean {
  if (e.mode !== mode || exclus.has(e.name)) return false;
  return sollicite(e.name, zones) === false;
}

/**
 * Le remplaçant d'un mouvement gêné, ou `null` quand rien ne fait l'affaire.
 * `dansLaSeance` : les noms déjà présents (ils ne servent pas deux fois).
 */
export function remplacantPourGene(nom: string, zones: string[], lieu: LieuGene, dansLaSeance: readonly string[]): Remplacant | null {
  const lib = trouverExercice(nom);
  if (!lib) return null;
  const dispo = exercicesDisponibles(lieu);
  const exclus = new Set([lib.name, ...dansLaSeance.map((n) => trouverExercice(n)?.name ?? n)]);

  /* 1. Le même travail. */
  const fonction = PROPRIETES[lib.name]?.fonction;
  if (fonction) {
    const meme = dispo.find((e) => PROPRIETES[e.name]?.fonction === fonction && libre(e, zones, lib.mode, exclus));
    if (meme) return { nom: meme.name, comment: "meme_travail" };
  }

  /* 2. Les mêmes muscles. On ne part pas vers le cardio ou la mobilité
     depuis un mouvement de force, et inversement. */
  const familleOrigine = lib.zone === "cardio" || lib.zone === "mobilite" ? lib.zone : "force";
  const muscles = new Set(lib.muscles.filter((m) => m !== "Core"));
  if (muscles.size === 0) return null;
  /* Le score : les muscles en commun d'abord, puis un mouvement centré sur
     un muscle que l'original travaillait, de la même région du corps, sans
     muscles en plus, et chargé comme l'original quand le lieu le permet. */
  let meilleur: { e: LibExercise; score: number } | null = null;
  for (const e of dispo) {
    const famille = e.zone === "cardio" || e.zone === "mobilite" ? e.zone : "force";
    if (famille !== familleOrigine || !libre(e, zones, lib.mode, exclus)) continue;
    const propres = e.muscles.filter((m) => m !== "Core" && m !== "Cardio");
    const communs = propres.filter((m) => muscles.has(m)).length;
    if (communs === 0) continue;
    const score = communs * 10
      + (muscles.has(propres[0] ?? "") ? 5 : 0)
      + (REGION[e.zone] === REGION[lib.zone] ? 4 : 0)
      - (propres.length - communs) * 2
      - (e.muscles.length - propres.length)
      + ((e.equip === "corps") === (lib.equip === "corps") ? 1 : 0);
    if (!meilleur || score > meilleur.score) meilleur = { e, score };
  }
  return meilleur ? { nom: meilleur.e.name, comment: "memes_muscles" } : null;
}

export type LigneRemplacement = { avant: string; apres: string | null; comment: Remplacant["comment"] | null };

/**
 * Ce que la gêne fait à une séance : pour chaque mouvement touché, son
 * remplaçant ou rien. Les remplaçants se choisissent dans l'ordre, et un
 * remplaçant pris ne resert pas plus loin.
 */
export function planRemplacement(exercices: readonly string[], zones: string[], lieu: LieuGene, remplacer: boolean): {
  lignes: LigneRemplacement[];
  gardes: string[];
  reste: number;
} {
  const lignes: LigneRemplacement[] = [];
  const gardes: string[] = [];
  const pris: string[] = [...exercices];
  for (const nom of exercices) {
    const touche = sollicite(nom, zones);
    if (touche !== true) { gardes.push(nom); continue; }
    const r = remplacer ? remplacantPourGene(nom, zones, lieu, pris) : null;
    if (r) pris.push(r.nom);
    lignes.push({ avant: nom, apres: r?.nom ?? null, comment: r?.comment ?? null });
  }
  const reste = gardes.length + lignes.filter((l) => l.apres).length;
  return { lignes, gardes, reste };
}
