/* ════════════════════════════════════════════════════════════════════
   LA SÉANCE DE RELAIS (Louis, 2026-12-04 : une gêne au haut du corps
   mettait deux séances sur trois en pause, et le planning proposait
   « Bas du corps » tous les jours d'entraînement).

   ⚠️ LA RÈGLE, ET RIEN DE PLUS. Quand une séance du cycle reviendrait
   deux jours d'entraînement de suite PARCE QUE les autres sont mises de
   côté (gêne, adaptation), le second jour reçoit une séance de relais :
   des abdos, de la mobilité ou du cardio doux, pris dans le catalogue,
   sans les mouvements qui sollicitent la zone gênée. La séance du cycle
   glisse au jour d'entraînement suivant.

   ⚠️ UN RELAIS NE REFERME RIEN. Il se lance comme une séance du
   catalogue (aucune `cible`) : le cycle ne bouge pas, la séance du
   programme reste à faire. Il n'est jamais écrit : la projection le
   déduit, comme elle déduit tout le reste.

   ⚠️ PUR : ni lecture, ni horloge. L'accueil ne charge pas le catalogue,
   donc les noms des mouvements sont recopiés ici ; `check:relais`
   refuse la moindre différence avec le catalogue.
   ════════════════════════════════════════════════════════════════════ */

import { situationsDuJour, type Situation } from "@/lib/situations";
import { sollicite } from "@/lib/zonesMouvements";

export type GenreRelais = "abdos" | "mobilite" | "cardio";

export type CandidatRelais = {
  /** L'identifiant de la séance du catalogue. */
  id: string;
  titre: string;
  genre: GenreRelais;
  /** Les mouvements de la séance, dans l'ordre du catalogue. */
  exercices: string[];
};

/** Les séances incluses, sans matériel, qui peuvent prendre le relais.
 *  Dans chaque genre, la première qui convient à la gêne gagne. */
export const CANDIDATS_RELAIS: readonly CandidatRelais[] = [
  { id: "abdos-deux-tours", titre: "Abdos en deux tours", genre: "abdos",
    exercices: ["Crunch", "Dead bug", "Gainage", "Reverse crunch", "Bird dog"] },
  { id: "abdos-nuque", titre: "Abdos sans tirer sur la nuque", genre: "abdos",
    exercices: ["Dead bug", "Reverse crunch", "Gainage", "Bird dog", "Planche latérale"] },
  { id: "retour-au-calme", titre: "Retour au calme", genre: "mobilite",
    exercices: ["Cohérence cardiaque", "Cat-cow", "Étirement chaîne postérieure", "Étirement quadriceps", "Posture de l'enfant"] },
  { id: "pause-detente", titre: "Pause détente", genre: "mobilite",
    exercices: ["Étirement du cou", "Ouverture des épaules", "Thread the needle", "Torsion allongée", "Cohérence cardiaque"] },
  { id: "cardio-sans-saut", titre: "Cardio sans saut", genre: "cardio",
    exercices: ["Squat", "Step up banc", "Mountain climbers", "Bear crawl", "Chaise au mur", "Cohérence cardiaque"] },
  { id: "intervalles-30-30", titre: "30/30 sans saut", genre: "cardio",
    exercices: ["Montées de genoux", "Squat", "Step up banc", "Bear crawl", "Chaise au mur"] },
];

/** L'ordre dans lequel les genres tournent d'un relais au suivant. */
export const ORDRE_GENRES: readonly GenreRelais[] = ["abdos", "mobilite", "cardio"];

export type RelaisChoisi = {
  id: string;
  titre: string;
  genre: GenreRelais;
  /** Les mouvements gardés : ceux qui ne sollicitent pas la zone gênée. */
  exercices: string[];
  /** Combien de mouvements la gêne a retirés. */
  retires: number;
  /** Une gêne en est la cause (sinon, une adaptation). */
  gene: boolean;
};

/**
 * Les mouvements d'un candidat que la gêne laisse. Un mouvement dont on
 * ignore ce qu'il sollicite est retiré : dans le doute, on protège.
 * Rend `null` si trop peu reste (moins de trois, ou moins de la moitié).
 */
export function gardesPour(c: CandidatRelais, zones: readonly string[]): string[] | null {
  const gardes = zones.length === 0 ? [...c.exercices] : c.exercices.filter((n) => sollicite(n, [...zones]) === false);
  return gardes.length >= 3 && gardes.length * 2 >= c.exercices.length ? gardes : null;
}

/**
 * Le relais numéro `n` (0, 1, 2…) d'une projection : les genres tournent
 * (abdos, mobilité, cardio), et si aucun candidat d'un genre ne convient
 * à la gêne, on passe au genre suivant. `null` si rien ne convient.
 */
export function choisirRelais(zones: readonly string[], n: number): RelaisChoisi | null {
  for (let k = 0; k < ORDRE_GENRES.length; k++) {
    const genre = ORDRE_GENRES[(n + k) % ORDRE_GENRES.length];
    for (const c of CANDIDATS_RELAIS.filter((x) => x.genre === genre)) {
      const gardes = gardesPour(c, zones);
      if (gardes) {
        return { id: c.id, titre: c.titre, genre, exercices: gardes, retires: c.exercices.length - gardes.length, gene: zones.length > 0 };
      }
    }
  }
  return null;
}

/** Les zones gênées un jour donné (toutes les gênes en cours, sans doublon). */
export function zonesGeneesLe(situations: readonly Situation[], date: string): string[] {
  const zones = new Set<string>();
  for (const s of situationsDuJour(situations, date)) {
    if (s.reglages.genre === "gene") for (const z of s.reglages.zones) zones.add(z);
  }
  return [...zones];
}

/** Ce que la ligne dit d'un relais : pourquoi il est là. */
export function raisonRelais(r: Pick<RelaisChoisi, "gene">): string {
  return r.gene ? "pour varier, avec ta gêne" : "pour varier pendant ton adaptation";
}
