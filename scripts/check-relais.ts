/* Banc de la séance de relais (relaisGene.ts, projection.ts).
   node --experimental-strip-types --disable-warning=ExperimentalWarning --import ./scripts/check-ia-alias.mjs scripts/check-relais.ts */

import { readFileSync } from "node:fs";
import { CANDIDATS_RELAIS, ORDRE_GENRES, choisirRelais, gardesPour, zonesGeneesLe } from "@/lib/relaisGene";
import { resoudreJournee, type Calendrier, type EntreeResolution } from "@/lib/projection";
import { entreeResolution } from "@/lib/projectionBase";
import { exerciseData } from "@/lib/exercicesCatalogue";
import { workoutSessions } from "@/lib/catalogueSeances";
import { sollicite, ZONES_SILHOUETTE } from "@/lib/zonesMouvements";
import type { Situation } from "@/lib/situations";

let echecs = 0;
let total = 0;
function verdict(nom: string, ok: boolean, detail = "") {
  total++;
  if (!ok) { echecs++; console.log(`✗ ${nom}${detail ? ` (${detail})` : ""}`); }
  else console.log(`✓ ${nom}`);
}

/* ── Les candidats recopiés sont ceux du catalogue ── */
for (const c of CANDIDATS_RELAIS) {
  const cat = (exerciseData as Record<string, { name: string }[]>)[c.id]?.map((e) => e.name) ?? [];
  const s = workoutSessions.find((x) => x.id === c.id);
  verdict(`${c.id} : mêmes mouvements que le catalogue`, JSON.stringify(cat) === JSON.stringify(c.exercices), cat.join(", "));
  verdict(`${c.id} : même titre, incluse`, !!s && s.title === c.titre && s.access !== "premium");
  verdict(`${c.id} : chaque mouvement est connu de la table des zones`, c.exercices.every((n) => sollicite(n, []) !== null));
}
verdict("chaque genre a au moins un candidat", ORDRE_GENRES.every((g) => CANDIDATS_RELAIS.some((c) => c.genre === g)));

/* ── Le choix ── */
const HAUT = ["Pectoraux", "Épaule droite", "Épaule gauche", "Biceps", "Triceps"];
const genres = [0, 1, 2].map((n) => choisirRelais([], n)?.genre);
verdict("sans gêne, les genres tournent : abdos, mobilité, cardio", JSON.stringify(genres) === JSON.stringify(["abdos", "mobilite", "cardio"]), genres.join(","));
for (let n = 0; n < 6; n++) {
  const r = choisirRelais(HAUT, n);
  verdict(`gêne au haut du corps, relais ${n} : trouvé, sans mouvement qui touche la zone`,
    !!r && r.exercices.length >= 3 && r.exercices.every((e) => sollicite(e, HAUT) === false) && r.gene, r ? `${r.titre} : ${r.exercices.join(", ")}` : "aucun");
}
verdict("une gêne partout : aucun relais plutôt qu'un relais qui touche la zone", choisirRelais(ZONES_SILHOUETTE, 0) === null);
verdict("trop peu de mouvements gardés : candidat refusé",
  gardesPour({ id: "x", titre: "x", genre: "abdos", exercices: ["Pompes", "Développé couché", "Dips", "Crunch"] }, HAUT) === null);

/* ── La projection : le cas réel de Louis ── */
type E = { id: string; nom: string; position: number };
const cycle: E[] = [
  { id: "A", nom: "Bras & épaules", position: 1 },
  { id: "B", nom: "Bas du corps", position: 2 },
  { id: "C", nom: "Épaules & bras", position: 3 },
];
const cal: Calendrier = { choisi: true, jours: [1, 3, 5], effetLe: null, exceptions: [], absences: [] };
const LUNDI = "2026-12-07";
const gene: Situation = {
  id: "g", genre: "gene", debut: "2026-12-01", fin: "2026-12-31", statut: "active",
  reglages: { genre: "gene", zones: HAUT, mode: "eviter", pauses: { A: true, C: true } },
} as unknown as Situation;

const base = (situations: Situation[], avecRelais = true): EntreeResolution<E> => {
  const e = entreeResolution<E>({
    cycle,
    etat: { depart: 1, fermes: [{ rang: 2, etapeId: "B", consommeeLe: "2026-12-04T18:00:00Z" }], reserves: [] },
    calendrier: cal, adaptations: [], aujourdhui: LUNDI, nbJours: 14, occupes: [], situations,
  });
  return avecRelais ? e : { ...e, relaisLe: undefined };
};

const res = resoudreJournee(base([gene]))!;
const parJour = [
  ...res.jours.map((j) => `${j.date}:${j.etape.nom}`),
  ...res.relais.map((r) => `${r.date}:relais`),
].sort();
console.log("   " + parJour.join("  "));
const bas = res.jours.filter((j) => j.etape.id === "B").map((j) => j.date);
verdict("gêne au haut du corps : Bas du corps n'est plus tous les jours", bas.length < 6, bas.join(","));
verdict("lundi (Bas du corps fait vendredi) reçoit un relais", res.relais.some((r) => r.date === LUNDI));
verdict("mercredi reçoit Bas du corps", res.jours.some((j) => j.date === "2026-12-09" && j.etape.id === "B"));
verdict("jamais Bas du corps deux jours d'entraînement de suite",
  (() => {
    const seq = [...res.jours.map((j) => ({ d: j.date, b: j.etape.id === "B" })), ...res.relais.map((r) => ({ d: r.date, b: false }))].sort((a, b) => a.d.localeCompare(b.d));
    return seq.every((x, i) => !(x.b && seq[i - 1]?.b));
  })());
verdict("chaque jour d'entraînement porte quelque chose (six jours sur deux semaines)", res.jours.length + res.relais.length === 6);
verdict("les relais varient d'un jour au suivant", new Set(res.relais.map((r) => r.genre)).size === res.relais.length);
verdict("la séance proposée reste Bas du corps (le relais ne la remplace pas)", res.proposee?.etape.id === "B");
verdict("aujourd'hui n'a pas de séance du cycle (duJour vide)", res.duJour === null);

const sans = resoudreJournee(base([gene], false))!;
verdict("sans relaisLe, comportement d'avant : Bas du corps chaque jour", sans.relais.length === 0 && sans.jours.every((j) => j.etape.id === "B"));

const normal = resoudreJournee(base([]))!;
verdict("sans gêne : aucun relais, le cycle tourne", normal.relais.length === 0 && new Set(normal.jours.map((j) => j.etape.id)).size === 3);

const uneSeule: Situation = { ...gene, reglages: { ...(gene.reglages as object), pauses: { A: true } } } as unknown as Situation;
const deux = resoudreJournee(base([uneSeule]))!;
verdict("une seule séance en pause : B et C alternent, aucun relais", deux.relais.length === 0 && deux.jours.every((j, i) => i === 0 || j.etape.id !== deux.jours[i - 1].etape.id));

verdict("les zones gênées se lisent au jour", zonesGeneesLe([gene], LUNDI).length === HAUT.length && zonesGeneesLe([gene], "2027-01-05").length === 0);

/* ── Le chemin ── */
const src = (p: string) => readFileSync(p, "utf8");
verdict("un relais se lance sans cible (il ne referme rien)", !/cible/.test(src("src/lib/lancerRelais.ts").split("export async function")[1] ?? ""));
verdict("le fil du Planning montre les relais", /relaisParJour/.test(src("src/components/planning/FilPlanning.tsx")) && /<LigneRelais/.test(src("src/components/planning/FilPlanning.tsx")));
verdict("l'accueil propose le relais du jour", /j\.relaisDuJour/.test(src("src/components/entrainement/HeroJournee.tsx")));
verdict("l'écran, le Guide et le cron passent par entreeResolution, qui pose relaisLe", /relaisLe:/.test(src("src/lib/projectionBase.ts")));

console.log(`\n${total - echecs} / ${total} contrôles`);
if (echecs) process.exit(1);
