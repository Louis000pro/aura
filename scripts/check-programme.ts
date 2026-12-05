/* ════════════════════════════════════════════════════════════════════
   check:programme — le banc d'essai de la transition V4.5.

     npm run check:programme

   ⚠️ IL EXERCE LE VRAI CODE (`src/lib/programme.ts`, `src/lib/planning.ts`),
   pas une recopie qui divergerait au premier changement.

   Ce qu'il peut vérifier ici, et pourquoi c'est justement ça : l'app est
   auth-gated et les clés Supabase ne sont pas en local, donc les écritures
   ne se testent pas depuis cette machine. En revanche TOUTES LES DÉCISIONS
   du mécanisme sont des fonctions pures (que crée-t-on, avec combien
   d'étapes, dans quel ordre, quelle est la suivante), et ce sont elles qui
   décident du comportement. Le reste (unicité, idempotence, RLS, curseur en
   base, planning intact) se vérifie contre la vraie base, dans une
   transaction annulée.
   ════════════════════════════════════════════════════════════════════ */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { empreinteModele, modeleDeLEtape, type ModeleDeLOccurrence } from "@/lib/prescription";
import {
  lignesDuJournal, seriesConfirmees, exercicesFaits, repsPrescrites, type MarquesSeance,
  journalDe, nouvelleAttente, finaliserSeance, rejouerJournalEnAttente, lireAttente,
  etatFinDeSeance, proprietaireDeLaSeance,
  type Dependances,
} from "@/lib/journalSeance";
import {
  fermerCible, faitDeLaSeance, fermetureTerminee,
  type CibleSeance, type FaitSeance, type StoreFermeture,
} from "@/lib/finSeance";
import { CLES_EXERCICES, cleExercice } from "@/lib/exerciceCle";
import { EXERCISE_LIBRARY, exercicesDisponibles, trouverExercice } from "@/lib/exerciseLibrary";
import {
  BANQUE, COMPOSITION_VERSION, EXERCICES_PAR_ETAPE, FONCTIONS, PROPRIETES, TYPES_CHARGE,
  composerEtape, cibleCompat, fourchette, horsDuLieu, orientationDe, projeterPrescription,
  type Lieu, type Orientation, type ExercicePrescrit,
} from "@/lib/banqueEtapes";
import { resolveGuide } from "@/lib/exerciseGuides";
import { etapesDuCycle, etapeSuivante, getOrCreateProgramme, lireProgrammeActif, nomDeProgramme, positionRefermee, POSITION_INITIALE } from "@/lib/programme";
import { baseEtape, occurrenceSuivante, rangPourEtape } from "@/lib/occurrences";
import { avecEtapeVerifiee, deplacerReservation, etatJournee, intentionDeLEtape, lancementDuJour, libelleReservation, repetitionDuJour } from "@/lib/journee";
import {
  etatDepuisExp, missionsAuraVides,
  MISSIONS, MISSIONS_JOUR, MISSIONS_PREMIUM, MISSIONS_PREMIUM_SEMAINE, MISSIONS_SEMAINE,
  type EtatAura, type MissionId,
} from "@/lib/aura";
import { apercuPremiumDuJour, compteMissionsJour, joursRestantsSemaine, missionDebloquee, quetesDuRail } from "@/lib/missionsAccueil";
import {
  cycleDeReference, seancesDuCycle, previewWeek, weekDates, ANCIEN, NOUVEAU,
  ordonner, parDate, principale, supplements, seancesDuJour, prochaineSeanceDuJour,
  refModele, lienProgramme, prochainsJours, todayYmd, normalizeExercises,
  cibleRemplacable, estMobilier, etapeLiee, libelleFenetre, reserveUneEtape,
  semaineVisee, vientDuProgramme, classerSondageAdaptations, oublierSondageAdaptations,
  type PlanningDay, type CycleSemaine,
} from "@/lib/planning";
import {
  consequenceDeplacement, consequencePose, consequenceRetrait, consequenceSaut,
  consequenceSemaine, consequenceSubstitution, consequenceSupplement,
  candidatsEtape, etapeParNom, resoudreCibles, voieDeLaPose,
} from "@/lib/gestePlanning";
import { cibleDemandee, estReferenceProchaine, verdictEtape } from "@/lib/etapeCiblee";
import {
  blocageConflits, citer, composerPreremplissage, finDemandee, libelleDuree,
  libelleEtapes, normaliserDemande, resoudreEtapesCitees, DUREE_MAX_JOURS,
} from "@/lib/adaptationDemandee";
import {
  candidatsParNom, clefDeNom, copierExercices, entreeBibliotheque, entreesCatalogue,
  libelleContenu,
  type SourcesCatalogue,
} from "@/lib/contenuNomme";
import { WAVE_1_EXERCISES } from "@/lib/workoutWave1";
import { voix, voixAction, CHOIX_PORTEE, type CleVoix } from "@/lib/guides";
import { ASSISTANT_TOOLS } from "@/lib/assistantTools";
import {
  etatMoteur, invaliderMoteur, resumeMoteur, TTL_MOTEUR_MS,
  type EtatMoteur, type SeanceMoteur,
} from "@/lib/guideMoteur";
import {
  etatNutrition, invaliderNutrition, repasFrais, semaineFraiche,
  MAX_REPAS, TTL_NUTRITION_MS, EVT_NUTRITION,
  type EtatNutrition, type JourNutrition, type RepasDetail,
} from "@/lib/guideNutrition";
import {
  adaptationActive, ajouterJours, chevauchent, datesEntre, estExpiree, etapeMasquee, interpreterLectureAdaptations, lireAdaptations,
  etapesCompatibles, finParDefaut, idsMasques, libelleJour, REEVALUATION_SEMAINES,
  reservationsEnConflit, validerAxes, validerPeriode,
  type Adaptation,
} from "@/lib/adaptation";

let echecs = 0;
function verdict(nom: string, bon: boolean, detail: string) {
  if (!bon) echecs++;
  console.log("[" + (bon ? "OK   " : "ECHEC") + "] " + nom + " — " + detail);
}

/* ── 1. Ce qui ne doit RIEN créer ───────────────────────────────────── */
for (const [libelle, valeur] of [
  ["aucune réponse (null)", null],
  ["aucune réponse (undefined)", undefined],
  ["a répondu 0 séance", 0],
  ["valeur absurde (négative)", -3],
  ["valeur absurde (NaN)", Number.NaN],
] as [string, number | null | undefined][]) {
  verdict("rien créé · " + libelle, etapesDuCycle(valeur) === null, "→ null");
}

/* ── 2. La forme du cycle, de 1 à 14 séances visées ─────────────────── */
for (let cible = 1; cible <= 14; cible++) {
  const etapes = etapesDuCycle(cible);
  if (!etapes) { verdict("cycle · cible " + cible, false, "aucun cycle rendu"); continue; }

  const attendu = Math.min(6, cible);
  const positions = etapes.map((e) => e.position);
  const bonnesPositions = positions.every((p, i) => p === POSITION_INITIALE + i);
  const toutesSeances = etapes.every((e) => e.nature === "seance");
  const dureesLibres = etapes.every((e) => e.dureeMin === null);
  const origines = etapes.every((e) => e.origine === "systeme");
  const nomsUniques = new Set(etapes.map((e) => e.nom)).size === etapes.length;

  verdict(
    "cycle · cible " + cible,
    etapes.length === attendu && bonnesPositions && toutesSeances && dureesLibres && origines && nomsUniques,
    etapes.length + " étape(s), positions " + positions.join("/") + " : " + etapes.map((e) => e.nom).join(" · "),
  );
}

/* ── 3. Le cycle est CELUI DE L'ANCIEN MOTEUR ────────────────────────
   C'est le cœur de la transition : le programme ne propose pas une
   rotation nouvelle, il persiste celle que le produit applique déjà.
   On rejoue donc la génération de semaine existante et on compare.     */
for (let cible = 1; cible <= 7; cible++) {
  const semaine = previewWeek(
    { ctx: "salle", sessions: cible, goals: ["masse"], level: "debutant", variant: 0, seed: "banc" },
    weekDates(new Date("2026-09-07T00:00:00")),
  );
  const titresAncien: string[] = [];
  for (const j of semaine) if (j.title && !titresAncien.includes(j.title)) titresAncien.push(j.title);
  const cycle = cycleDeReference(cible);
  verdict(
    "même rotation que l'ancien moteur · cible " + cible,
    JSON.stringify(titresAncien) === JSON.stringify(cycle),
    "ancien [" + titresAncien.join(", ") + "] / cycle [" + cycle.join(", ") + "]",
  );
  verdict(
    "aucune séance datée dans le cycle · cible " + cible,
    etapesDuCycle(cible)!.every((e) => !("date" in e)),
    seancesDuCycle(cible) + " étape(s), zéro date",
  );
}

/* ── 4. Le curseur dérivé ────────────────────────────────────────────── */
{
  const cycle = etapesDuCycle(3)!;                       // positions 1, 2, 3
  const nomDe = (p: number | null) => (p === null ? "aucune" : String(p));

  const depart = etapeSuivante(cycle, null);
  verdict("curseur · rien de consommé", depart?.position === 1, "→ étape " + depart?.position + " (" + depart?.nom + ")");

  for (const [consommee, attendue] of [[1, 2], [2, 3], [3, 1]] as [number, number][]) {
    const suivante = etapeSuivante(cycle, consommee);
    verdict(
      "curseur · après l'étape " + nomDe(consommee),
      suivante?.position === attendue,
      "→ étape " + suivante?.position + " (attendue " + attendue + ")",
    );
  }

  // Le cycle TOURNE : c'est ce qui permet à trois lignes de tenir des mois.
  let position: number | null = null;
  const parcours: number[] = [];
  for (let i = 0; i < 7; i++) { position = etapeSuivante(cycle, position)!.position; parcours.push(position); }
  verdict("curseur · le cycle tourne", JSON.stringify(parcours) === "[1,2,3,1,2,3,1]", "sept séances → " + parcours.join(","));

  // Étape d'une version archivée : on repart du point de report, jamais « rien à faire ».
  const inconnue = etapeSuivante(cycle, 99);
  verdict("curseur · étape inconnue", inconnue?.position === POSITION_INITIALE, "→ étape " + inconnue?.position);

  // L'ordre d'arrivée des lignes ne doit rien changer.
  const melange = [cycle[2], cycle[0], cycle[1]];
  verdict("curseur · lignes en désordre", etapeSuivante(melange, 1)?.position === 2, "→ étape " + etapeSuivante(melange, 1)?.position);

  verdict("curseur · cycle vide", etapeSuivante([], null) === null, "→ null");

  // `position_initiale` reporte le curseur d'une version à l'autre.
  verdict("curseur · report de position", etapeSuivante(cycle, null, 3)?.position === 3, "position_initiale=3 → étape 3");
}

/* ── 5. Le nom du programme ──────────────────────────────────────────── */
verdict("nom · objectif connu", nomDeProgramme(["masse"]) === "Prise de masse", nomDeProgramme(["masse"]));
verdict("nom · ancien vocabulaire", nomDeProgramme(["prise_de_masse"]) === "Prise de masse", nomDeProgramme(["prise_de_masse"]));
verdict("nom · aucun objectif", nomDeProgramme(null) === "Mon programme", nomDeProgramme(null));
verdict("nom · liste vide", nomDeProgramme([]) === "Mon programme", nomDeProgramme([]));

/* ── 6. Lire n'écrit plus rien ────────────────────────────────────────
   ⚠️ Ce contrôle lit le SOURCE, et c'est volontaire. « Consulter sa
   semaine n'écrit plus » est une propriété du CHEMIN de lecture, pas
   d'une valeur : la seule façon de la tenir dans le temps est de vérifier
   qu'aucune écriture n'y est réintroduite. C'est exactement la régression
   qui repasserait inaperçue, puisqu'elle ne casse rien et ne se voit
   qu'en base.                                                           */
{
  const source = readFileSync(new URL("../src/lib/planning.ts", import.meta.url), "utf8");
  const corpsDe = (nom: string) => {
    const debut = source.indexOf("export async function " + nom);
    if (debut === -1) return null;
    const suite = source.indexOf("\nexport ", debut + 10);
    return source.slice(debut, suite === -1 ? source.length : suite);
  };
  const ECRITURES = [".insert(", ".upsert(", ".delete(", ".update("];
  for (const nom of ["lireSemaine", "lireJour", "fetchRange"]) {
    const corps = corpsDe(nom);
    const fautes = corps === null ? ["fonction introuvable"] : ECRITURES.filter((e) => corps.includes(e));
    verdict("lecture pure · " + nom, fautes.length === 0, fautes.length ? "écrit : " + fautes.join(" ") : "aucune écriture");
  }
  verdict(
    "l'ancien moteur a disparu · ensureWeek",
    !source.includes("export async function ensureWeek"),
    "plus exporté par planning.ts",
  );
}

/* ── 7. Les deux vocabulaires (V6) ────────────────────────────────────
   ⚠️ Une vue de compatibilité protégerait le NOM de la table, pas le SENS
   de ses valeurs : un déploiement qui lit `status` et reçoit `prevue` ne
   plante pas, il comprend de travers, et « faite » cesse silencieusement
   d'être reconnue. D'où deux tables de traduction, et ce contrôle qui
   vérifie qu'elles sont bien l'inverse l'une de l'autre : une seule
   entrée oubliée ferait passer une séance faite pour une séance à faire.  */
for (const s of [ANCIEN, NOUVEAU]) {
  const statuts = ["planned", "done", "skipped"] as const;
  const allerRetour = statuts.every((st) => s.versCode[s.versBase[st]] === st);
  verdict(
    "vocabulaire · " + s.table,
    allerRetour && Object.keys(s.versCode).length === statuts.length,
    statuts.map((st) => st + "→" + s.versBase[st]).join(" · "),
  );
}
verdict(
  "vocabulaire · les deux contrats sont bien distincts",
  ANCIEN.colStatut !== NOUVEAU.colStatut && ANCIEN.table !== NOUVEAU.table,
  ANCIEN.colStatut + " / " + NOUVEAU.colStatut,
);

{
  // Plus aucun écran ne doit nommer la table en dur : le nom se résout.
  const dossiers = ["src/lib", "src/app", "src/components", "src/context"];
  const enDur: string[] = [];
  const parcourir = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const chemin = d + "/" + e.name;
      if (e.isDirectory()) { parcourir(chemin); continue; }
      if (!/[.]tsx?$/.test(e.name)) continue;
      const t = readFileSync(chemin, "utf8");
      // planning.ts a le droit : c'est lui qui DÉCLARE l'ancien contrat.
      if (t.includes('"planning_days"') && !chemin.endsWith("lib/planning.ts")) enDur.push(chemin);
    }
  };
  for (const d of dossiers) parcourir(d);
  verdict("plus aucune table nommée en dur", enDur.length === 0, enDur.length ? enDur.join(", ") : "toutes les lectures passent par le schéma résolu");
}

/* ── 8. La journée à plusieurs intentions (V6b) ───────────────────────
   ⚠️ TOUT SE JOUE ICI : ce sont des fonctions PURES, donc la hiérarchie
   d'une journée se vérifie hors ligne, sur une app pourtant auth-gated.
   Le défaut qu'elles empêchent est le pire de la vague : une seconde
   séance écrite en base et qui n'apparaît nulle part.                   */
{
  const intention = (p: Partial<PlanningDay>): PlanningDay => ({
    id: null, date: "2026-09-10", type: "Force", title: "Séance",
    difficulty: "Intermédiaire", location: null,
    exerciseList: [{ name: "Pompes", sets: 3, reps: "12", rest: 60, restAfter: 90, tip: "", benefit: "", muscles: [] }],
    sessionId: null, status: "planned", etapeId: null, creeLe: null, ...p,
  });

  const etape   = intention({ id: "a", title: "Push", etapeId: "e1", creeLe: "2026-09-09T18:00:00Z" });
  const vieille = intention({ id: "b", title: "Ancienne", creeLe: "2026-09-01T08:00:00Z" });
  const recente = intention({ id: "c", title: "Récente", creeLe: "2026-09-09T20:00:00Z" });
  const neuve   = intention({ id: null, title: "Pas encore écrite" });

  const ordre = ordonner([recente, vieille, etape, neuve]).map((i) => i.title);
  verdict(
    "journée · l'étape d'abord, les suppléments ensuite",
    ordre.join(" · ") === "Push · Ancienne · Récente · Pas encore écrite",
    ordre.join(" · "),
  );

  /* Une seule séance sur un jour : rien ne change, et c'est le contrôle
     qui compte le plus, parce que c'est le cas de tout le monde. */
  const seule = [intention({ id: "z", title: "Full Body", creeLe: "2026-09-02T08:00:00Z" })];
  verdict(
    "journée · une seule séance, comportement identique",
    principale(seule)?.title === "Full Body" && supplements(seule).length === 0,
    "principale = Full Body, 0 supplément",
  );

  /* Deux séances le même jour : les DEUX existent, et l'ordre est stable. */
  const deux = [vieille, recente];
  verdict(
    "journée · séance + supplément, les deux existent",
    principale(deux)?.title === "Ancienne" && supplements(deux).map((i) => i.title).join() === "Récente",
    "principale = Ancienne, supplément = Récente",
  );

  /* ⚠️ LE DÉFAUT QUE L'ANCIEN `parDate` AVAIT : il indexait par date, donc
     la seconde intention d'une même journée ÉCRASAIT la première dans le
     Record. Elle était en base, lue, et invisible. */
  const index = parDate([vieille, recente, intention({ id: "d", date: "2026-09-11", title: "Autre jour" })]);
  verdict(
    "journée · aucune intention perdue à l'indexation",
    index["2026-09-10"]?.length === 2 && index["2026-09-11"]?.length === 1,
    (index["2026-09-10"]?.length ?? 0) + " le 10, " + (index["2026-09-11"]?.length ?? 0) + " le 11",
  );

  /* Un repos ne se lance pas, et il ne compte pas comme une séance. */
  const repos = intention({ id: "r", type: "Repos", title: "", exerciseList: [], creeLe: "2026-09-01T07:00:00Z" });
  verdict(
    "journée · un repos n'est jamais compté comme une séance",
    seancesDuJour([repos, vieille]).map((i) => i.title).join() === "Ancienne",
    "1 séance retenue sur 2 intentions",
  );

  /* La prochaine séance À FAIRE, pas la première ligne : une journée peut
     porter une séance déjà faite et un extra encore prévu. */
  const faiteEtExtra = [
    intention({ id: "f", title: "Déjà faite", status: "done", creeLe: "2026-09-01T08:00:00Z" }),
    intention({ id: "g", title: "Extra du soir", creeLe: "2026-09-09T19:00:00Z" }),
  ];
  verdict(
    "journée · la prochaine séance est celle qui reste à faire",
    prochaineSeanceDuJour(faiteEtExtra)?.title === "Extra du soir",
    prochaineSeanceDuJour(faiteEtExtra)?.title ?? "aucune",
  );

  verdict("journée · une journée vide n'a pas de principale", principale([]) === null, "null");
}

/* ── 9. Plus rien ne s'appuie sur `UNIQUE (user_id, date)` (V6b) ──────
   ⚠️ CE CONTRÔLE LIT LE SOURCE, ET C'EST VOLONTAIRE. La contrainte
   disparaît en base : un `on_conflict=user_id,date` oublié quelque part
   ne casserait pas le typecheck, il échouerait à l'exécution, sur une
   écriture, chez quelqu'un. Et marquer une intention par la date
   créditerait d'un coup la séance ET le supplément du même jour.        */
{
  const source = readFileSync(new URL("../src/lib/planning.ts", import.meta.url), "utf8");
  const programme = readFileSync(new URL("../src/lib/programme.ts", import.meta.url), "utf8");
  const fermeture = readFileSync(new URL("../src/lib/finSeance.ts", import.meta.url), "utf8");

  const fautes: string[] = [];
  const parcourir = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const chemin = d + "/" + e.name;
      if (e.isDirectory()) { parcourir(chemin); continue; }
      if (!/[.]tsx?$/.test(e.name)) continue;
      const t = readFileSync(chemin, "utf8");
      /* On ne regarde que les fichiers qui écrivent DANS LES INTENTIONS :
         d'autres tables ont une unicité (user_id, date) parfaitement
         légitime (la pesée du jour, la présence), et elles la gardent. */
      if (t.includes("schemaIntentions") && /onConflict:\s*"user_id,date"/.test(t)) fautes.push(chemin);
    }
  };
  for (const d of ["src/lib", "src/app", "src/components", "src/context"]) parcourir(d);
  verdict(
    "V6b · plus aucun on_conflict sur (user_id, date) pour les intentions",
    fautes.length === 0,
    fautes.length ? fautes.join(", ") : "toutes les écritures désignent une ligne",
  );

  verdict(
    "V6b · consommerEtape ENREGISTRE le fait, il n'écrase plus la journée",
    programme.includes("await supabase.from(sc.table).insert({") && !programme.includes('onConflict: "user_id,date"'),
    "insert, plus d'upsert sur la date",
  );

  /* ── Le renvoi vers un modèle de la bibliothèque ──
     ⚠️ CE CONTRÔLE EXISTE PARCE QUE LE DÉFAUT A VÉCU TROIS MOIS SANS SE
     VOIR. `session_id` a une clé étrangère vers `custom_sessions` : y poser
     le slug d'une séance du catalogue fait refuser l'écriture par la base
     (23503 → 409), et « Ajouter à ma semaine » ne posait donc rien. Un test
     de fonction pure suffit à le tenir, sur une app pourtant auth-gated. */
  for (const [libelle, entree, attendu] of [
    ["une séance perso garde son renvoi", "custom-1785365610133", "custom-1785365610133"],
    ["un slug du catalogue n'en est pas un", "hiit", null],
    ["un slug composé non plus", "force-haut", null],
    ["rien reste rien", null, null],
  ] as [string, string | null, string | null][]) {
    verdict("V6b · session_id : " + libelle, refModele(entree) === attendu, String(refModele(entree)));
  }

  const ecran = readFileSync(new URL("../src/app/progression/page.tsx", import.meta.url), "utf8");
  verdict(
    "V6b · planifierSeance ne renvoie au modèle que pour une séance perso",
    ecran.includes("sessionId: s.perso ? s.id : null"),
    "le catalogue n'a pas de modèle en bibliothèque",
  );

  verdict(
    "V6b · dayToRow passe le renvoi par le garde-fou",
    source.includes("session_id: refModele(") && !source.includes("session_id: d.sessionId"),
    "aucun appelant ne peut réintroduire un renvoi dans le vide",
  );

  /* Depuis le 2026-10-27, la seule écriture qui marque une intention
     « faite » est `marquer` dans `finSeance.ts` (`marquerIntention`, sans
     appelant, est supprimée). */
  const debutMarquer = fermeture.indexOf("async marquer(");
  const corps = debutMarquer < 0 ? "" : fermeture.slice(debutMarquer, fermeture.indexOf("async inserer(", debutMarquer));
  verdict(
    "V6b · la fermeture vise une intention, jamais une date",
    corps.includes('.eq("id", id)') && !corps.includes('.eq("date"'),
    "cible = id",
  );
}

/* ── 8. V7A · le héros de la journée, et l'autorité unique de fin de séance ──
   Ce que ce bloc tient ne se voit ni au typecheck ni au build : ce sont
   des propriétés du CHEMIN (qui écrit, qui lit, qui crée), et ce sont
   exactement celles qui repasseraient inaperçues, puisqu'elles ne
   cassent rien et ne se constatent qu'en base. */
{
  const lire = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");
  const ecran = lire("src/app/progression/page.tsx");
  const hook = lire("src/hooks/useJournee.ts");
  const heros = lire("src/components/entrainement/HeroJournee.tsx");
  const lanceur = lire("src/context/WorkoutLaunchContext.tsx");
  const bienvenue = lire("src/components/bienvenue/ParcoursBienvenue.tsx");

  /* ── L'état de la journée, sur ses sept états ──
     La décision vivait dans un écran de 4 000 lignes derrière
     l'authentification, donc elle n'était vérifiable nulle part. */
  const seance = (over: Partial<PlanningDay> = {}): PlanningDay => ({
    id: "i1", date: "2026-09-06", type: "Force", title: "Push",
    difficulty: "Intermédiaire", location: null,
    exerciseList: [{ name: "Pompes", sets: 3, reps: "12 reps", rest: 60, restAfter: 90, tip: "", benefit: "", muscles: [] }],
    sessionId: null, status: "planned",
    ...over,
  });
  /* ⚠️ LA NATURE SE DÉDUIT DU LIBELLÉ, pas d'une colonne du modèle
     d'écran : c'est `natureDe` qui décide, et c'est exactement ce qu'on
     veut exercer ici. */
  const repos = (): PlanningDay => seance({ type: "Repos", title: "Repos", exerciseList: [] });
  const etapeBidon = { id: "e1", position: 1, nom: "Push", nature: "seance", dureeMin: null, origine: "systeme" };

  for (const [libelle, entree, attendu] of [
    ["on n'a pas encore lu", { pret: false, besoinSetup: false, jour: null, etape: etapeBidon }, "loading"],
    ["le questionnaire n'est pas fait", { pret: true, besoinSetup: true, jour: null, etape: null }, "setup"],
    ["une séance datée aujourd'hui", { pret: true, besoinSetup: false, jour: seance(), etape: etapeBidon }, "seance"],
    ["elle est faite", { pret: true, besoinSetup: false, jour: seance({ status: "done" }), etape: etapeBidon }, "done"],
    ["un repos posé", { pret: true, besoinSetup: false, jour: repos(), etape: etapeBidon }, "repos"],
    ["rien aujourd'hui, mais un programme", { pret: true, besoinSetup: false, jour: null, etape: etapeBidon }, "etape"],
    ["rien du tout", { pret: true, besoinSetup: false, jour: null, etape: null }, "libre"],
  ] as [string, Parameters<typeof etatJournee>[0], string][]) {
    verdict("V7A · état de la journée : " + libelle, etatJournee(entree) === attendu, etatJournee(entree));
  }

  /* ⚠️ LE CAS QUI COÛTERAIT LE PLUS CHER : une journée vide n'est PAS un
     repos. C'est la promesse de V5, et elle se rejoue ici parce que rien
     d'autre ne la tient. */
  verdict(
    "V7A · une journée sans ligne n'est jamais annoncée comme un repos",
    etatJournee({ pret: true, besoinSetup: false, jour: null, etape: null }) !== "repos",
    "libre",
  );

  /* ── Une seule autorité de fin de séance ── */
  verdict(
    "V7A · un seul tunnel : /progression n'en monte plus",
    !/<WorkoutGuideModal/.test(ecran) && /<WorkoutGuideModal/.test(lanceur),
    "le lecteur guidé vit dans WorkoutLaunchContext",
  );
  verdict(
    "R1 · le lanceur global transmet la cible au tunnel, il ne referme plus rien lui-même",
    lanceur.includes("cible={lecteur.cible") && !lanceur.includes("terminerSeance(") && !lanceur.includes("onComplete="),
    "la cible part avec la séance, la finalisation du journal la referme",
  );
  /* ⚠️ ON BALAYE TOUT `src/`, ET PAS UNE LISTE ÉCRITE À LA MAIN.
     Première version, ce contrôle nommait trois fichiers : l'écran, le
     héros et le hook. Il les a bien tenus, et il a laissé passer
     `WeeklyProgramme`, qui montait son propre lecteur guidé et appelait
     `marquerIntention` lui-même depuis « Organiser » — c'est-à-dire la
     seconde autorité de fin de séance que toute la vague existe pour
     supprimer. Un contrôle qui énumère ses cibles ne protège que ce à
     quoi on a pensé ; celui-ci part des fichiers. */
  const fichiersSrc: string[] = [];
  (function parcourir(dir: string) {
    for (const e of readdirSync(new URL("../" + dir, import.meta.url), { withFileTypes: true })) {
      if (e.isDirectory()) parcourir(dir + "/" + e.name);
      else if (/\.tsx?$/.test(e.name)) fichiersSrc.push(dir + "/" + e.name);
    }
  })("src");

  const AUTORISES = ["src/lib/finSeance.ts", "src/lib/planning.ts", "src/lib/programme.ts"];
  const coupables = fichiersSrc.filter(
    (f) => !AUTORISES.includes(f) && /consommerEtape\(|marquerIntention\(/.test(lire(f)),
  );
  verdict(
    "V7A · personne d'autre que `finSeance` ne referme une séance",
    coupables.length === 0,
    coupables.length === 0 ? "une seule autorité dans tout src/" : coupables.join(", "),
  );
  void ecran; void heros; void hook;

  /* ── Ouvrir l'accueil ne crée aucune structure ──
     ⚠️ C'est la décision de V7A la plus facile à défaire sans s'en
     apercevoir : `getOrCreateProgramme` s'appelle exactement comme
     `lireProgrammeActif`, et l'écart ne se voit qu'en base. */
  verdict(
    "V7A · le hook ne crée un programme que si on l'y autorise",
    hook.includes("creerProgramme = false") && hook.includes("creerProgramme ? null : enAvance(lireProgrammeActif(") && hook.includes(": await getOrCreateProgramme("),
    "creerProgramme ? créer : lire",
  );
  verdict(
    "V7A · le héros de l'accueil n'arme pas la création",
    /useJournee\(\)/.test(heros) && !heros.includes("creerProgramme"),
    "useJournee() sans option",
  );
  verdict(
    "V7A · seul Entraînement garde le repli de création",
    ecran.includes("useJournee({ creerProgramme: true })"),
    "repli des comptes plus anciens",
  );
  verdict(
    "V7A · le premier programme naît à la sortie du questionnaire",
    bienvenue.includes("getOrCreateProgramme("),
    "/bienvenue crée, l'accueil lit",
  );

  /* ── Le héros a bien changé d'écran ── */
  verdict(
    "V7A · le héros est monté sur l'accueil",
    lire("src/app/AccueilClient.tsx").includes("<HeroJournee"),
    "AccueilClient → HeroJournee",
  );
  verdict(
    "V7A · il ne se dessine plus sur Entraînement",
    !ecran.includes("<TodayHero"),
    "un seul héros dans l'app",
  );

  /* ── Lire n'écrit toujours rien (V5), y compris par le nouveau chemin ── */
  verdict(
    "V7A · le hook de lecture n'écrit aucune intention",
    !/\.insert\(|\.upsert\(|\.delete\(|\.update\(/.test(hook),
    "aucune écriture dans useJournee",
  );
}

/* ── 9. V7A · CE QUI FAIT AVANCER LE CYCLE, ET CE QUI NE LE FAIT PAS ──
   Le défaut que ce bloc ferme : « Lui donner un jour » depuis l'état
   `etape` écrivait une séance ORDINAIRE. On la faisait, elle passait
   « faite », le cycle n'avançait pas, et le héros reproposait la même
   étape le lendemain, indéfiniment.

   La chaîne est jouée sur le VRAI code de bout en bout : ce que le geste
   fabrique (`intentionDeLEtape`), ce que la base recevrait
   (`lienProgramme`), ce que le curseur en déduit (`positionRefermee`) et
   quelle étape vient ensuite (`etapeSuivante`). */
{
  const cycle = etapesDuCycle(3)!.map((e, i) => ({ ...e, id: "etape-" + (i + 1) }));
  const enCours = cycle[0];                       // position 1, « Push »
  const T = "2026-09-06T18:00:00.000Z";

  /** Le journal d'après la séance, puis l'étape que le héros proposera. */
  const apres = (journal: { etapeId: string | null; resolue: boolean; consommeeLe: string | null }[]) =>
    etapeSuivante(cycle, positionRefermee(journal, cycle), POSITION_INITIALE)?.position ?? null;

  /* La ligne que `consommerEtape` écrit quand on lance l'étape sans date. */
  const faitDirect = { etapeId: enCours.id, resolue: true, consommeeLe: T };
  verdict(
    "V7A · prochaine étape libre → terminer → le cycle avance",
    apres([faitDirect]) === 2,
    "→ étape " + apres([faitDirect]),
  );

  /* « Lui donner un jour » : l'intention DATÉE doit porter son étape. */
  const reservee = intentionDeLEtape({
    date: "2026-09-11", programmeId: "prog-1",
    etape: { id: enCours.id, nom: enCours.nom },
    difficulty: "Intermédiaire", location: "salle",
    exerciseList: [{ name: "Pompes", sets: 3, reps: "12 reps", rest: 60, restAfter: 90, tip: "", benefit: "", muscles: [] }],
  });
  const lienReserve = lienProgramme(reservee);
  verdict(
    "V7A · dater l'étape écrit bien le lien vers le programme",
    lienReserve.programme_id === "prog-1"
      && lienReserve.etape_consommee_id === enCours.id
      && lienReserve.programme_seance_id === enCours.id,
    "programme + provenance + étape refermée",
  );
  /* Terminer cette intention : `marquerIntention` pose statut et
     `consommee_le`, la ligne garde son étape. */
  const faitDate = { etapeId: lienReserve.etape_consommee_id, resolue: true, consommeeLe: T };
  verdict(
    "V7A · étape datée via « Lui donner un jour » → terminer → le cycle avance",
    apres([faitDate]) === 2,
    "→ étape " + apres([faitDate]),
  );

  /* Déplacée : `saveDay` réécrit la ligne entière depuis le `PlanningDay`
     relu, donc le lien doit survivre au changement de date. C'est
     exactement ce que `rowToDay` rapatrie et ce que `dayToRow` réécrit. */
  const deplacee = { ...reservee, id: "int-1", date: "2026-09-12" };
  const lienDeplace = lienProgramme(deplacee);
  verdict(
    "V7A · déplacer l'étape datée ne perd pas son lien",
    lienDeplace.programme_id === "prog-1" && lienDeplace.etape_consommee_id === enCours.id,
    "le déplacement garde programme + étape",
  );
  const faitDeplace = { etapeId: lienDeplace.etape_consommee_id, resolue: true, consommeeLe: T };
  verdict(
    "V7A · étape datée puis déplacée → terminer → le cycle avance",
    apres([faitDeplace]) === 2,
    "→ étape " + apres([faitDeplace]),
  );

  /* ⚠️ ET CE QUI NE DOIT RIEN FAIRE AVANCER. Le titre ne décide de rien :
     un supplément appelé comme l'étape reste un supplément. */
  const supplement: PlanningDay = {
    id: "int-2", date: "2026-09-11", type: "Force", title: enCours.nom,
    difficulty: "Intermédiaire", location: "salle",
    exerciseList: [{ name: "Pompes", sets: 3, reps: "12 reps", rest: 60, restAfter: 90, tip: "", benefit: "", muscles: [] }],
    sessionId: null, status: "planned",
  };
  const lienSupp = lienProgramme(supplement);
  verdict(
    "V7A · un supplément du même jour ne déclare aucune étape",
    lienSupp.programme_id === null && lienSupp.etape_consommee_id === null,
    "aucun lien, malgré le même titre",
  );
  verdict(
    "V7A · supplément terminé → le cycle ne bouge pas",
    apres([{ etapeId: lienSupp.etape_consommee_id, resolue: true, consommeeLe: T }]) === 1,
    "→ toujours étape 1",
  );

  /* Une séance du catalogue posée normalement : même chose. */
  const catalogue: PlanningDay = { ...supplement, id: "int-3", title: "HIIT 20/10", type: "HIIT" };
  verdict(
    "V7A · séance du catalogue → le cycle ne bouge pas",
    apres([{ etapeId: lienProgramme(catalogue).etape_consommee_id, resolue: true, consommeeLe: T }]) === 1,
    "→ toujours étape 1",
  );

  /* Et une intention encore PRÉVUE ne referme rien : réserver n'est pas
     faire. Sans ça, dater l'étape la ferait avancer avant la séance. */
  verdict(
    "V7A · réserver l'étape ne la referme pas",
    apres([{ etapeId: lienReserve.etape_consommee_id, resolue: false, consommeeLe: null }]) === 1,
    "→ toujours étape 1 tant qu'elle n'est pas faite",
  );

  /* ⚠️ LA PROVENANCE SANS LA RÉSERVATION : LES DEUX COLONNES DE V4 SONT
     ENFIN TOUTES LES DEUX ÉCRITES (2026-09-08). Une séance composée par
     « Refais ma semaine » vient d'une étape, mais elle n'en referme
     aucune : la base l'accepte (`intentions_provenance_check` ne demande
     que le programme), elle échappe à `uniq_intention_par_etape`, et le
     curseur ne bouge pas d'un cran. */
  const regeneree: PlanningDay = {
    ...supplement, id: "int-4",
    programmeId: "prog-1", provenanceId: enCours.id, etapeId: null,
  };
  const lienRegen = lienProgramme(regeneree);
  verdict(
    "V8 · une séance régénérée déclare sa provenance sans refermer l'étape",
    lienRegen.programme_id === "prog-1"
      && lienRegen.programme_seance_id === enCours.id
      && lienRegen.etape_consommee_id === null,
    "provenance oui, consommation non",
  );
  verdict(
    "V8 · … donc terminer une séance régénérée ne fait PAS avancer le cycle",
    apres([{ etapeId: lienRegen.etape_consommee_id, resolue: true, consommeeLe: T }]) === 1,
    "→ toujours étape 1",
  );
  verdict(
    "V8 · une provenance sans programme n'écrit rien du tout",
    lienProgramme({ ...regeneree, programmeId: null }).programme_seance_id === null,
    "les deux ou aucun : la clé étrangère est composite",
  );

  /* ── L'étape réservée pour plus tard, et lancée avant ──
     ⚠️ CE BLOC REJOUE UN DÉFAUT RÉEL, TROUVÉ LE 2026-09-06 SUR LA
     PRÉVERSION. Push était réservée pour le mardi 8. Le dimanche 6,
     l'accueil l'a présentée comme une étape LIBRE (« quand tu veux ») :
     il ne regarde que les intentions d'aujourd'hui, et `etapeSuivante`
     ne dérive son curseur que des étapes REFERMÉES, donc une réservation
     en attente est invisible aux deux. La terminer a INSÉRÉ une seconde
     ligne portant la même étape, et la base ne pouvait pas la refuser :
     `uniq_intention_par_etape` ne couvre que les intentions prévues, or
     la ligne insérée naît « faite ». Le banc, lui, joue sur des dates
     fixes : ce défaut ne se voyait que si la réservation tombait hors
     d'aujourd'hui, donc presque tous les jours. */
  const AUJ = "2026-09-06";                       // un dimanche
  const posee: PlanningDay = { ...reservee, id: "int-reserve", date: "2026-09-08" }; // mardi

  verdict(
    "V7A · étape libre → le héros dit « quand tu veux »",
    lancementDuJour({ jour: null, reservation: null, etape: enCours, instancePrete: true })?.genre === "etape",
    "aucune réservation → aucune date à annoncer",
  );
  verdict(
    "V7A · étape réservée dans 2 jours → le héros connaît sa date",
    libelleReservation(posee.date, AUJ) === "mardi 8"
      && libelleReservation("2026-09-07", AUJ) === "demain"
      && libelleReservation(AUJ, AUJ) === "aujourd’hui",
    libelleReservation(posee.date, AUJ),
  );

  const anticipe = lancementDuJour({ jour: null, reservation: posee, etape: enCours, instancePrete: true });
  verdict(
    "V7A · lancement anticipé → il vise l'intention existante, pas une nouvelle étape",
    anticipe?.genre === "intention" && anticipe.intention.id === "int-reserve",
    anticipe ? anticipe.genre : "rien",
  );
  verdict(
    "V7A · aucune seconde intention n'est créée pour une étape réservée",
    anticipe?.genre !== "etape",
    "la branche qui INSÈRE reste fermée tant qu'une réservation existe",
  );
  /* Et la fermeture de cette intention fait bien avancer le cycle une fois. */
  verdict(
    "V7A · réservation lancée en avance → terminer → le cycle avance d'une étape",
    apres([{ etapeId: lienProgramme(posee).etape_consommee_id, resolue: true, consommeeLe: T }]) === 2,
    "→ étape " + apres([{ etapeId: lienProgramme(posee).etape_consommee_id, resolue: true, consommeeLe: T }]),
  );
  /* Le supplément du même jour n'entre jamais dans cette décision : il ne
     porte aucune étape, donc il ne peut pas être pris pour la réservation. */
  verdict(
    "V7A · un supplément ne peut pas être pris pour la réservation de l'étape",
    lienProgramme(supplement).etape_consommee_id === null
      && lancementDuJour({ jour: null, reservation: null, etape: enCours, instancePrete: true })?.genre === "etape",
    "la réservation se cherche par l'étape, jamais par la journée",
  );

  /* ⚠️ ET LE GARDE-FOU RESTE, POUR UN APPELANT FUTUR OU UN ÉTAT PÉRIMÉ.
     Le chemin normal ne déclare plus `cible: etape` sur une étape
     réservée, mais rien n'empêche un écran resté sur une lecture d'il y
     a dix minutes de le faire. La défense vit dans l'autorité unique de
     fin de séance, donc elle couvre tous les lanceurs d'un coup. */
  /* R1 bis : ces deux règles sont désormais exercées sur la VRAIE
     fonction de fermeture, avec une base en mémoire (bloc R1 plus bas) :
     la réservation est cherchée avant toute insertion, et le fait se date
     du jour parisien de la fin du JOURNAL. Ici, le chemin seulement. */
  const finSeance = readFileSync(new URL("../src/lib/finSeance.ts", import.meta.url), "utf8");
  const brancheEtape = finSeance.slice(finSeance.indexOf("export async function fermerCible"));
  verdict(
    "V7A · terminerSeance refuse d'insérer si l'étape a déjà une réservation",
    brancheEtape.includes("store.reservation(")
      && brancheEtape.indexOf("store.reservation(") < brancheEtape.indexOf("store.inserer("),
    "on cherche la réservation AVANT d'écrire",
  );
  verdict(
    "V7A · une séance faite est datée du jour où elle a eu lieu",
    finSeance.includes("date: parisDateStr(new Date(j.fin))") && !finSeance.includes("todayYmd"),
    "le jour du journal, jamais l'horloge du rejeu",
  );
  /* La correction est à sa SOURCE, pas seulement dans le garde-fou : la
     lecture de la journée doit connaître la réservation, et le héros doit
     la dire. Deux propriétés du chemin, donc deux contrôles de source. */
  verdict(
    "V7A · la source de journée connaît la réservation de l'étape suivante",
    readFileSync(new URL("../src/hooks/useJournee.ts", import.meta.url), "utf8")
      .includes("reservationDeLOccurrence(user.id, actif.programme.id, suivante.rang)"),
    "elle la cherche en base, pas dans la semaine chargée",
  );
  verdict(
    "V7A · le héros annonce le jour de l'étape au lieu de « quand tu veux »",
    readFileSync(new URL("../src/components/entrainement/TodayHero.tsx", import.meta.url), "utf8")
      .includes('{prevuLe ?? reserveLe ?? "Quand tu veux"}'),
    "« quand tu veux » ne reste vrai que sans réservation",
  );

  /* ── L'ÉTAT `done` : « REFAIRE LA SÉANCE » REFAIT LA SÉANCE ──
     ⚠️ CE BLOC FERME UN DÉFAUT SIGNALÉ PAR LOUIS LE 2026-09-06. Le
     bouton de l'état `done` partageait `onStart` avec les autres états,
     donc il passait par `lancementDuJour`, c'est-à-dire par la
     résolution de la PROCHAINE action : il annonçait la séance qu'on
     vient de terminer et en lançait une autre. Le mode d'échec dépendait
     des données, ce qui est le pire des deux : une séance faite qui
     porte encore ses exercices était bien relancée, mais AVEC SA CIBLE,
     donc la terminer refermait une seconde fois une étape déjà refermée
     (`date` et `consommee_le` du fait d'origine réécrits) ; une séance
     faite sans contenu tombait jusqu'à l'étape suivante et lançait Pull
     sous un bouton qui promettait Push.

     Le cycle joué ici est celui de cinq étapes, pour que « la prochaine
     étape reste Pull » veuille dire exactement ça. */
  const cycle5 = etapesDuCycle(5)!.map((e, i) => ({ ...e, id: "e5-" + (i + 1) }));
  const push5 = cycle5[0];
  const T5 = "2026-09-06T19:06:54.063Z";
  const suivante5 = (journal: { etapeId: string | null; resolue: boolean; consommeeLe: string | null }[]) =>
    etapeSuivante(cycle5, positionRefermee(journal, cycle5), POSITION_INITIALE);

  /* La séance du jour, terminée : la ligne porte son étape ET son
     contenu, comme celle d'une vraie séance faite depuis l'accueil. */
  const pushFaite: PlanningDay = {
    ...intentionDeLEtape({
      date: "2026-09-06", programmeId: "prog-5",
      etape: { id: push5.id, nom: push5.nom },
      difficulty: "Intermédiaire", location: "poids",
      exerciseList: [{ name: "Pompes diamant", sets: 3, reps: "15", rest: 60, restAfter: 90, tip: "", benefit: "", muscles: [] }],
    }),
    id: "int-push-faite", status: "done",
  };
  /* Le journal après la vraie séance : UNE consommation de Push. */
  const journalPush = [{ etapeId: lienProgramme(pushFaite).etape_consommee_id, resolue: true, consommeeLe: T5 }];

  const refaite = repetitionDuJour(pushFaite);
  verdict(
    "V7A · done → « Refaire la séance » relance le contenu terminé",
    refaite?.id === pushFaite.id
      && refaite?.title === push5.nom
      /* La MÊME liste d'exercices, pas une liste équivalente : c'est ce
         qui distingue « refaire cette séance » de « refaire une séance
         qui lui ressemble ». */
      && refaite?.exerciseList === pushFaite.exerciseList,
    refaite ? refaite.title + " · le même contenu, " + refaite.exerciseList.length + " exercice(s)" : "rien",
  );
  verdict(
    "V7A · rien à refaire tant que la séance n'est pas terminée",
    repetitionDuJour({ ...pushFaite, status: "planned" }) === null
      && repetitionDuJour({ ...pushFaite, exerciseList: [] }) === null
      && repetitionDuJour(null) === null,
    "ni une séance prévue, ni une ligne sans contenu",
  );

  /* ⚠️ ET C'EST UNE PROPRIÉTÉ DU CHEMIN, DONC ELLE SE LIT DANS LA SOURCE.
     Le défaut ne venait pas d'un mauvais calcul mais d'un mauvais
     câblage : le bouton posait la question de la prochaine action. */
  const heroDone = readFileSync(new URL("../src/components/entrainement/TodayHero.tsx", import.meta.url), "utf8");
  const heroJournee = readFileSync(new URL("../src/components/entrainement/HeroJournee.tsx", import.meta.url), "utf8");
  const journee = readFileSync(new URL("../src/hooks/useJournee.ts", import.meta.url), "utf8");
  verdict(
    "V7A · « Refaire la séance » a sa propre action, pas celle du héros",
    /onClick=\{onRedo\}[\s\S]*Refaire la séance/.test(heroDone)
      && heroJournee.includes("onRedo={j.refaire}")
      /* LES PROGRAMMES · la journée affichée est le fait du programme
         quand un programme est en cours, sinon l’intention du jour. */
      && journee.includes("repetitionDuJour(jourAffiche)")
      && journee.includes("const jourAffiche = enCours ? jourParcoursFait : jour;"),
    "le bouton ne passe plus par `lancementDuJour`",
  );
  verdict(
    "V7A · la répétition ne déclare aucune cible → aucun doublon de consommation",
    journee.includes("!options?.repetition && compte && d.id ? { genre: \"intention\", intentionId: d.id } : undefined")
      && journalPush.filter((f) => f.etapeId === push5.id).length === 1,
    "sans cible, la fin de séance n'écrit rien dans les intentions",
  );

  /* Et la conséquence, sur le vrai curseur : refaire ne rejoue pas le
     fait. Le journal ne gagne aucune ligne portant une étape, donc la
     position refermée ne bouge pas d'un cran. */
  verdict(
    "V7A · cycle inchangé après cette répétition",
    positionRefermee(journalPush, cycle5) === 1
      && suivante5(journalPush)?.position === 2,
    "→ toujours refermée à l'étape " + positionRefermee(journalPush, cycle5),
  );
  verdict(
    "V7A · après avoir refait Push, la prochaine étape reste Pull",
    suivante5(journalPush)?.nom === "Pull",
    "→ " + (suivante5(journalPush)?.nom ?? "rien"),
  );

  /* ── Une fermeture par lancement ── (R1 : c'est la base qui le tient,
     par l'identifiant de lancement ; voir le bloc « R1 » plus bas.) */

  /* Le contrat d'écriture : les trois colonnes vont ensemble ou pas du
     tout (FK composites + deux CHECK en base). */
  verdict(
    "V7A · une étape sans son programme n'est jamais écrite seule",
    lienProgramme({ programmeId: null, etapeId: "etape-1" }).etape_consommee_id === null
      && lienProgramme({ programmeId: "prog-1", etapeId: null }).programme_id === null,
    "les deux, ou aucun",
  );
  verdict(
    "V7A · le lien s'écrit TOUJOURS, même à null",
    ["programme_id", "programme_seance_id", "etape_consommee_id"]
      .every((c) => c in lienProgramme({ programmeId: null, etapeId: null })),
    "un remplacement ne peut pas hériter d'une étape",
  );
  verdict(
    "V7A · dayToRow passe par le lien, il ne le recompose pas",
    readFileSync(new URL("../src/lib/planning.ts", import.meta.url), "utf8").includes("...lienProgramme(d)"),
    "une seule règle d'écriture du lien",
  );
}

/* ── 10. V7A · LE SÉLECTEUR DE JOUR PROPOSE DE VRAIS JOURS FUTURS ─────
   Le défaut, signalé un DIMANCHE : « Quel jour ? » déroulait la semaine
   CIVILE (`weekDates()`, lundi → dimanche de la semaine en cours) puis
   grisait tout ce qui est passé. Le samedi il restait deux jours, le
   dimanche UN SEUL, et dater sa prochaine étape devenait impossible.
   C'est le genre de défaut qui ne se voit qu'un jour sur sept. */
{
  /* Le défaut, reproduit sur une date fixe : le 2026-09-06 est un
     dimanche, et la semaine civile n'y offre plus qu'une seule case. */
  const dimanche = "2026-09-06";
  const semaineCivile = weekDates(new Date(dimanche + "T00:00:00"));
  verdict(
    "V7A · le défaut : un dimanche, la semaine civile n'offre qu'un jour",
    semaineCivile.filter((d) => d >= dimanche).length === 1,
    semaineCivile.filter((d) => d >= dimanche).length + " case(s) choisissable(s)",
  );

  const fenetre = prochainsJours(15);
  const aujourdhui = todayYmd();
  verdict(
    "V7A · la fenêtre commence aujourd'hui et n'offre aucun jour passé",
    fenetre.length === 15 && fenetre[0] === aujourdhui && fenetre.every((d) => d >= aujourdhui),
    fenetre[0] + " → " + fenetre[14],
  );
  verdict(
    "V7A · elle est strictement croissante, sans doublon",
    fenetre.every((d, i) => i === 0 || d > fenetre[i - 1]),
    "15 jours distincts et ordonnés",
  );
  /* ⚠️ LA PROPRIÉTÉ QUI COMPTE, ET ELLE VAUT N'IMPORTE QUEL JOUR DE LA
     SEMAINE : la fenêtre déborde toujours la semaine courante, donc la
     semaine prochaine est TOUJOURS atteignable. */
  const finDeSemaine = weekDates()[6];
  verdict(
    "V7A · la semaine prochaine est toujours atteignable",
    fenetre.filter((d) => d > finDeSemaine).length >= 7,
    fenetre.filter((d) => d > finDeSemaine).length + " jour(s) au-delà de dimanche",
  );

  /* ⚠️ ON LIT LE CODE, PAS LES COMMENTAIRES. Ce fichier EXPLIQUE le défaut
     qu'il corrige, donc il cite `weekDates()` en toutes lettres : chercher
     la chaîne brute ferait échouer le contrôle sur sa propre explication. */
  const sansCommentaires = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const picker = sansCommentaires(
    readFileSync(new URL("../src/components/entrainement/ChoixJour.tsx", import.meta.url), "utf8"),
  );
  verdict(
    "V7A · le sélecteur ne déroule plus la semaine civile",
    !picker.includes("weekDates(") && picker.includes("prochainsJours("),
    "fenêtre glissante depuis aujourd'hui",
  );
  verdict(
    "V7A · plus aucune ligne grisée : ce qui est proposé est choisissable",
    !picker.includes("disabled"),
    "aucun jour mort dans la liste",
  );
  /* ⚠️ IL LIT SA PROPRE FENÊTRE. Les écrans ne connaissent que la semaine
     courante : recevoir `week` lui ferait affirmer « Rien de prévu » sur
     des journées qu'il n'a jamais lues. */
  verdict(
    "V7A · le sélecteur lit lui-même les journées qu'il montre",
    picker.includes("fetchRange(") && !picker.includes("week:"),
    "une requête sur exactement les dates montrées",
  );
  verdict(
    "V7A · il ne dit jamais « rien de prévu » avant d'avoir lu",
    picker.includes("parJour === null"),
    "« je ne sais pas » n'est pas « il n'y a rien »",
  );
  /* Une seule source pour les deux appelants. */
  const appelants = ["src/app/progression/page.tsx", "src/components/entrainement/HeroJournee.tsx"]
    .filter((f) => readFileSync(new URL("../" + f, import.meta.url), "utf8").includes("<ChoixJour "));
  verdict(
    "V7A · le héros et le menu d'une séance partagent le même sélecteur",
    appelants.length === 2,
    appelants.length + " appelant(s) de <ChoixJour>",
  );
  /* ⚠️ ET LA RÉSERVATION SE CHERCHE EN BASE, PAS DANS LA SEMAINE CHARGÉE :
     une étape datée la semaine prochaine est hors de tout ce que l'écran
     a lu, donc la chercher là rendrait le défaut intermittent. */
  verdict(
    "V7A · redonner un jour retrouve la réservation où qu'elle soit",
    readFileSync(new URL("../src/hooks/useJournee.ts", import.meta.url), "utf8").includes("reservationDeLOccurrence(user.id, c.programmeId, c.rang)"),
    "la clé de l'invariant, interrogée en base",
  );
}


/* ════════════════════════════════════════════════════════════════════
   V7B · L'ACCUEIL RÉPOND À LA JOURNÉE

   Ce que ces contrôles verrouillent, et pourquoi : la vague a déplacé des
   missions et fusionné deux blocs, donc les régressions possibles sont des
   régressions de PROVENANCE (qui compte quoi, qui lit quoi, qui reste
   visible où). Elles ne cassent rien et ne se voient qu'en regardant très
   précisément le bon écran, c'est-à-dire jamais.
   ════════════════════════════════════════════════════════════════════ */
{
  const lire = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  /* ⚠️ ON LIT LE CODE, PAS LES COMMENTAIRES. Les fichiers de cette vague
     EXPLIQUENT ce qu'ils refusent de faire, donc ils citent en toutes
     lettres les chaînes qu'on cherche justement à interdire. */
  const net = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

  const ACCUEIL = net(lire("src/components/AccueilSignature.tsx"));
  const JOURNEE = net(lire("src/components/accueil/MaJournee.tsx"));
  const FEUILLE = net(lire("src/components/accueil/FeuilleMissions.tsx"));
  const REGLES = net(lire("src/lib/missionsAccueil.ts"));
  const PROFIL = net(lire("src/app/profil/page.tsx"));
  const OFFRE = net(lire("src/app/premium/InfosPremium.tsx"));
  const NEUFS = [JOURNEE, FEUILLE, REGLES, ACCUEIL];

  /** Une aura fabriquée, où seules les missions nommées sont remplies. */
  const auraAvec = (faites: MissionId[]): EtatAura => {
    const missions = missionsAuraVides();
    for (const id of faites) {
      missions[id] = { ...missions[id], progress: missions[id].target, complete: true, earned: true };
    }
    return etatDepuisExp(0, undefined, missions);
  };

  /* ── Le compteur vient de l'évaluation existante, pas d'un second
        moteur. `aura.missions` est ce que rend `etat_missions_aura` : le
        seul vrai risque de cette vague était de recompter les séances dans
        un composant, ce qui rouvrirait l'écart entre le chiffre affiché et
        le chiffre crédité, fermé le 2026-08-21. ── */
  verdict(
    "V7B · le compteur du jour est le catalogue, pas un 4 écrit à la main",
    compteMissionsJour(auraAvec([])).total === MISSIONS_JOUR.length,
    "dénominateur = " + MISSIONS_JOUR.length + " missions du jour",
  );
  verdict(
    "V7B · il compte ce que la base a évalué",
    compteMissionsJour(auraAvec(["connexion"])).fait === 1 &&
      compteMissionsJour(auraAvec(["connexion", "seance"])).fait === 2 &&
      compteMissionsJour(auraAvec(["connexion", "seance", "repas", "journee"])).fait === 4,
    "0 → 1 → 2 → 4, lus dans `complete`",
  );
  verdict(
    "V7B · aucun second moteur de missions dans les composants",
    NEUFS.every((t) => !t.includes("supabase") && !t.includes("workout_sessions") && !t.includes(".rpc(")),
    "ni requête ni recomptage",
  );

  /* ── « Présence », jamais « Venu ». Les marqueurs et l’action restante
        de l’ancienne « Ma journée » sont partis avec elle (le bento du
        2026-10-11 les a remplacés, le code est supprimé depuis le
        2026-10-27) ; le mot, lui, reste interdit sur l’accueil. ── */
  verdict(
    "V7B · aucun écran de l’accueil ne dit « Venu »",
    NEUFS.every((t) => !/\bVenu\b/.test(t)),
    "le mot dit un exploit, la présence est un état",
  );

  /* ── La rotation Premium. Un `Math.random()` changerait la mission entre
        le rendu serveur et le rendu client : React signalerait un écart
        d'hydratation et la ligne bougerait sous les yeux. ── */
  const jours = ["2026-09-07", "2026-09-08", "2026-09-09", "2026-09-10"];
  const tires = jours.map((j) => apercuPremiumDuJour(j)?.id);
  verdict(
    "V7B · la mission Premium du jour est stable pour une même date",
    apercuPremiumDuJour(jours[0])?.id === tires[0] &&
      apercuPremiumDuJour(jours[3])?.id === tires[3],
    "même date → même mission, appel après appel",
  );
  verdict(
    "V7B · elle tourne, et les quatre passent en quatre jours",
    new Set(tires).size === MISSIONS_PREMIUM.length,
    tires.join(" → "),
  );
  {
    let toutes = true;
    for (let i = 0; i < 60; i++) {
      const jour = new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toISOString().slice(0, 10);
      const m = apercuPremiumDuJour(jour);
      if (!m || !MISSIONS_PREMIUM.includes(m)) toutes = false;
    }
    verdict(
      "V7B · sur 60 jours, elle sort toujours du catalogue Premium",
      toutes && !REGLES.includes("Math.random"),
      "déterministe, jamais tirée au sort",
    );
  }

  /* ── Le rail de l'accueil montre tout ce qui reste à faire. ── */
  {
    const lundi = "2026-11-02";
    const jeudi = "2026-11-05";
    const dimanche = "2026-11-08";
    const ids = (a: EtatAura, j: string, p: boolean) => quetesDuRail(a, j, p).map((m) => m.id);
    verdict(
      "Rail · les jours restants vont de 7 le lundi à 1 le dimanche",
      joursRestantsSemaine(lundi) === 7 && joursRestantsSemaine(jeudi) === 4 && joursRestantsSemaine(dimanche) === 1,
      "aujourd'hui compris",
    );
    const abonne = ids(auraAvec(["connexion"]), lundi, true);
    verdict(
      "Rail · un abonné voit le jour, ses quatre Vaiiya+, puis la semaine",
      abonne.length === 9 && abonne[0] === "seance" && MISSIONS_PREMIUM.every((m) => abonne.includes(m.id)) &&
        abonne.includes("semaineParfaite") && !abonne.includes("journee"),
      abonne.join(", "),
    );
    const gratuit = ids(auraAvec(["connexion"]), lundi, false);
    verdict(
      "Rail · un compte gratuit voit une seule quête verrouillée, en dernier",
      gratuit.filter((id) => MISSIONS_PREMIUM.some((m) => m.id === id)).length === 1 &&
        MISSIONS_PREMIUM.some((m) => m.id === gratuit[gratuit.length - 1]) &&
        !gratuit.includes("semaineReguliere"),
      gratuit.join(", "),
    );
    const semaineAvec = (faits: number): EtatAura => {
      const a = auraAvec(["seance"]);
      return { ...a, missions: { ...a.missions, semaineParfaite: { ...a.missions.semaineParfaite, progress: faits, target: 7 } } };
    };
    verdict(
      "Rail · une semaine qui ne peut plus se finir n'est pas proposée",
      ids(semaineAvec(4), jeudi, false).includes("semaineParfaite") &&
        !ids(semaineAvec(3), jeudi, false).includes("semaineParfaite"),
      "jeudi validé : 3 jours à venir",
    );
    verdict(
      "Rail · le rail vient de la règle, pas de l'écran",
      JOURNEE.includes("quetesDuRail(aura, jour, premiumDebloque)") && !JOURNEE.includes("apercuPremiumDuJour"),
      "une seule liste",
    );
  }

  /* ── L'entitlement. Un abonné ne doit JAMAIS voir sa propre mission
        présentée comme inaccessible : ce serait lui vendre ce qu'il paie. ── */
  const premiumJour = MISSIONS_PREMIUM[0];
  const gratuiteJour = MISSIONS_JOUR[0];
  verdict(
    "V7B · non-Premium : la mission Premium est verrouillée",
    missionDebloquee(premiumJour, false) === false,
    premiumJour.titre + " → cadenas",
  );
  verdict(
    "V7B · Premium : sa propre mission n'est jamais verrouillée",
    missionDebloquee(premiumJour, true) === true,
    premiumJour.titre + " → simplement une mission",
  );
  verdict(
    "V7B · une mission gratuite n'est verrouillée pour personne",
    missionDebloquee(gratuiteJour, false) === true,
    gratuiteJour.titre,
  );

  /* ── La feuille porte le catalogue entier : 4 + 4 + 3. Le mouvement du
        jour a été une cinquième mission le 2026-10-17, puis Louis l'a retiré
        des quêtes le soir même : sa carte garde ses 5 EXP, à part. ── */
  verdict(
    "V7B · la feuille = 4 du jour + 4 Premium + 3 de la semaine",
    MISSIONS_JOUR.length === 4 && MISSIONS_PREMIUM.length === 4 && MISSIONS_SEMAINE.length === 3,
    MISSIONS_JOUR.length + " + " + MISSIONS_PREMIUM.length + " + " + MISSIONS_SEMAINE.length,
  );
  verdict(
    "V7B · et elle rend les trois listes du catalogue",
    ["MISSIONS_JOUR", "MISSIONS_PREMIUM", "MISSIONS_SEMAINE"].every((c) => FEUILLE.includes(c)),
    "les trois constantes, jamais une liste recopiée",
  );
  verdict(
    "V7B · c'est une feuille, pas un accordéon qui rallonge l'accueil",
    FEUILLE.includes("Sheet") && ACCUEIL.includes("FeuilleMissions"),
    "le composant `Sheet` partagé, ouvert depuis l'accueil",
  );

  /* ── Le Guide. Son visage est là même quand il se tait, et V7B ne lui
        donne aucun déclencheur métier nouveau. ── */
  verdict(
    "V7B · Nora ou Sasha reste visible même sans message",
    ACCUEIL.includes('etat={moment?.etat ?? "welcome"}'),
    "c'est la PHRASE qui est conditionnelle, pas la présence",
  );
  verdict(
    "V7B · toute la zone ouvre le vrai Assistant, jamais un second chat",
    /* `useGestesAssistant` (2026-10-27) ouvre la même feuille globale, sans
       refaire le rendu de l'accueil à chaque changement de la conversation. */
    (ACCUEIL.includes("useAssistant()") || ACCUEIL.includes("useGestesAssistant()")) && !ACCUEIL.includes("sendMessage("),
    "`open()` sur la feuille globale",
  );
  {
    const moments = net(lire("src/lib/momentAccueil.ts"));
    const cles = ["absence.longue", "absence.courte", "debut", "palier", "serie", "jour"];
    verdict(
      "V7B · aucun déclencheur métier nouveau pour le Guide",
      cles.every((c) => moments.includes(c)) && NEUFS.every((t) => !t.includes("momentAccueil(")),
      "les six moments existants, et rien de plus",
    );
  }

  /* ── Le héros de V7A n'est pas touché : l'accueil lui donne sa place, il
        ne le fabrique pas et ne juge rien à sa place. ── */
  verdict(
    "V7B · l'accueil ne touche pas au moteur du héros",
    ACCUEIL.includes("{heros}") &&
      NEUFS.every((t) => !t.includes("lancementDuJour") && !t.includes("etatJournee") && !t.includes("terminerSeance")),
    "le héros arrive en prop, comme en V7A",
  );
  verdict(
    "V7B · aucune logique « séance ratée » ajoutée",
    NEUFS.every((t) => !t.includes("seanceNonFaite") && !t.includes("intentions_entrainement")),
    "un cercle vide n'est pas un reproche",
  );

  /* ── Un seul affichage principal d'EXP. L'ancien écran écrivait « EXP »
        quinze fois ; il ne reste que la ligne du rang, la mission Premium
        du jour portant son propre gain via le composant partagé. ── */
  verdict(
    "V7B · un seul affichage d'EXP sur l'accueil lui-même",
    (ACCUEIL.match(/EXP/g) ?? []).length + (JOURNEE.match(/EXP/g) ?? []).length === 1 && !ACCUEIL.includes("PLAFOND_JOUR_"),
    "la tuile du rang du bento, et rien d'autre",
  );
  verdict(
    "V7B · l'accueil ne liste plus aucune famille de missions",
    !ACCUEIL.includes("MISSIONS_") && !ACCUEIL.includes("premiumVault") && !ACCUEIL.includes("poster"),
    "ni liste du jour, ni semaine, ni coffre, ni affiche Premium",
  );

  /* ── ⚠️ LE CACHE D'EXP NE VAUT PAS UNE ÉVALUATION DES MISSIONS. Le cache
        localStorage de l'accueil ne garde QUE l'EXP : rendre « Ma journée »
        dessus afficherait « 0 / 4 » et « Noter un repas » à quelqu'un qui
        vient de le noter, le temps d'un aller-retour. Le défaut clignoterait
        une demi-seconde, donc personne ne le signalerait jamais. ── */
  {
    const CLIENT = net(lire("src/app/AccueilClient.tsx"));
    const MA_JOURNEE = net(lire("src/components/accueil/MaJournee.tsx"));
    verdict(
      "V7B · « Ma journée » réserve sa place avant d'afficher les missions lues en base",
      MA_JOURNEE.includes("{missionsLues ? <div className={styles.bento}") &&
        MA_JOURNEE.includes("{missionsLues && <>") &&
        ACCUEIL.includes("missionsLues={missionsLues}"),
      "le bento et les missions attendent `missionsLues`",
    );
    verdict(
      "V7B · et ce drapeau ne se lève que sur la réponse de la base",
      (CLIENT.match(/setMissionsLues\(true\)/g) ?? []).length === 1 &&
        CLIENT.indexOf("setMissionsLues(true)") > CLIENT.indexOf("calculerAura("),
      "un seul point de levée, dans le `then` de calculerAura",
    );
  }

  /* ── Les atterrissages. Une mission qui crédite sans s'afficher est un
        bonus caché : c'est la règle du catalogue lui-même. Il n'en reste
        donc que DEUX, et c'est la correction du 2026-09-07 : Profil ›
        Progrès a rendu les trois hebdomadaires (elles y avaient été
        posées la veille), la feuille « Voir tout » les porte déjà, et
        deux endroits pour la même liste, c'est un de trop. ── */
  verdict(
    "V7B · Profil › Progrès ne porte plus aucune mission",
    !PROFIL.includes("MISSIONS_") && !PROFIL.includes("LigneMission"),
    "constance, historique, progression, et rien d'autre",
  );
  verdict(
    "V7B · la feuille reste le seul accès quotidien aux hebdomadaires",
    FEUILLE.includes("MISSIONS_SEMAINE"),
    "à un geste de l'accueil, jamais deux listes à tenir d'accord",
  );

  /* ── /premium montre CINQ missions Premium, pas quatre, et la cinquième
        est hebdomadaire. L'oublier laissait une mission qui crédite sans
        jamais se montrer là où on l'achète. ── */
  const premiums = MISSIONS.filter((m) => m.premium);
  verdict(
    "V7B · le catalogue compte cinq missions Premium, quatre + une",
    premiums.length === MISSIONS_PREMIUM.length + MISSIONS_PREMIUM_SEMAINE.length &&
      MISSIONS_PREMIUM_SEMAINE.length === 1,
    premiums.map((m) => m.titre).join(" · "),
  );
  verdict(
    "V7B · /premium rend les deux familles depuis le catalogue",
    OFFRE.includes("MISSIONS_PREMIUM.map") &&
      OFFRE.includes("MISSIONS_PREMIUM_SEMAINE.map") &&
      OFFRE.includes("LigneMission"),
    "les quotidiennes et l'hebdomadaire, jamais une liste recopiée",
  );
  verdict(
    "V7B · l'hebdomadaire n'entre pas dans le total « par jour »",
    MISSIONS_PREMIUM.every((m) => m.periode === "jour") &&
      MISSIONS_PREMIUM_SEMAINE.every((m) => m.periode === "semaine") &&
      OFFRE.includes("MISSIONS_PREMIUM_SEMAINE.reduce"),
    "deux totaux séparés, +X / jour et +Y / semaine",
  );

  /* ── Et rien ne se perd en route : les trois familles rendues par la
        feuille SONT le catalogue entier. Une mission ajoutée à `MISSIONS`
        sans période exploitable disparaîtrait de tous les écrans. ── */
  {
    const rendues = [...MISSIONS_JOUR, ...MISSIONS_PREMIUM, ...MISSIONS_SEMAINE];
    verdict(
      "V7B · les trois listes de la feuille couvrent tout le catalogue",
      rendues.length === MISSIONS.length &&
        MISSIONS.every((m) => rendues.includes(m)),
      rendues.length + " missions sur " + MISSIONS.length,
    );
  }

  /* ── La fiche d'une quête (Louis, 2026-11-02). Toucher une quête ouvre
        ses étapes : une quête sans étape ouvrirait une fiche vide, et une
        quête qui mène à un écran sans le mot de son bouton perdrait ce
        bouton en silence. ── */
  verdict(
    "Fiche · chaque quête dit comment la faire",
    MISSIONS.every((m) => m.etapes.length > 0 && m.etapes.every((e) => e.texte.trim().length > 0)),
    MISSIONS.map((m) => m.etapes.length).join(" · ") + " étapes",
  );
  verdict(
    "Fiche · une quête qui mène à un écran a le mot de son bouton",
    MISSIONS.every((m) => !m.route || !!m.action),
    "route ⇒ action",
  );
  verdict(
    "Fiche · une étape cochable est une quête gratuite du jour",
    MISSIONS.every((m) => m.etapes.every((e) => !e.quete || MISSIONS_JOUR.some((j) => j.id === e.quete))),
    "connexion, séance, repas",
  );
  verdict(
    "Fiche · les trois surfaces ouvrent la fiche, la ligne ne navigue plus",
    JOURNEE.includes("FicheQuete") &&
      FEUILLE.includes("FicheQuete") &&
      OFFRE.includes("FicheQuete") &&
      !net(lire("src/components/missions/LigneMission.tsx")).includes("onNavigate"),
    "le rail, « Voir tout », /premium",
  );

  verdict(
    "V7B · une seule écriture de la ligne de mission dans tout le produit",
    [
      "src/components/accueil/FeuilleMissions.tsx",
      "src/app/premium/InfosPremium.tsx",
    ].every((f) => lire(f).includes("@/components/missions/LigneMission")),
    "deux surfaces, un seul composant (le bento de l'accueil a ses cartes à lui)",
  );
}


/* ════════════════════════════════════════════════════════════════════
   V8 · LES ADAPTATIONS TEMPORAIRES

   ⚠️ CE QUE CE BLOC PROTÈGE N'EST PAS UN AFFICHAGE, C'EST UNE
   SÉMANTIQUE. « Éviter » n'est pas « sauter » : une étape masquée ne
   doit RIEN consommer, ne rien écrire, et ne pas faire bouger le
   curseur d'un cran. Si quelqu'un « simplifie » un jour en refermant
   l'étape masquée, l'app continuera de fonctionner, l'écran continuera
   d'avoir l'air juste, et l'historique dira qu'une séance a eu lieu
   alors qu'elle n'a jamais eu lieu. C'est exactement le genre de
   régression qui ne se voit qu'en base, des mois plus tard.
   ════════════════════════════════════════════════════════════════════ */
{
  const lireV8 = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const netV8 = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

  const ADAPTATION = lireV8("src/lib/adaptation.ts");
  const MIGRATION = lireV8("supabase/migrations/20260907_moteur_v8_adaptations.sql");

  /* Le cycle du scénario de l'audit. */
  const CYCLE = [
    { id: "e-push", position: 1, nom: "Push" },
    { id: "e-pull", position: 2, nom: "Pull" },
    { id: "e-bas", position: 3, nom: "Bas du corps" },
    { id: "e-haut", position: 4, nom: "Haut du corps" },
    { id: "e-cardio", position: 5, nom: "Cardio / HIIT" },
  ];
  const couche = (etapes: string[], debut = "2026-09-07", fin = "2026-09-16"): Adaptation => ({
    id: "a1", userId: "u1", programmeId: "p1", debut, fin,
    statut: "active", motif: null, axes: { eviter_etapes: etapes },
    axesVersion: 1, origine: "utilisateur", fermeeLe: null,
  });

  /* ── 1. Le vocabulaire est FERMÉ, et il refuse au lieu de corriger ── */
  for (const [libelle, brut, attenduOk] of [
    ["une étape du cycle", { eviter_etapes: ["e-push"] }, true],
    ["deux étapes du cycle", { eviter_etapes: ["e-push", "e-haut"] }, true],
    ["un axe inconnu", { duree_max_min: 30 }, false],
    ["un axe inconnu à côté d’un axe valide", { eviter_etapes: ["e-push"], seances_max: 2 }, false],
    ["un tableau vide", { eviter_etapes: [] }, false],
    ["un doublon", { eviter_etapes: ["e-push", "e-push"] }, false],
    ["une étape d’un autre programme", { eviter_etapes: ["e-inconnue"] }, false],
    ["un NOM d’étape au lieu d’un identifiant", { eviter_etapes: ["Push"] }, false],
    ["autre chose qu’un objet", ["e-push"], false],
    ["rien du tout", {}, false],
  ] as [string, unknown, boolean][]) {
    const r = validerAxes(brut, CYCLE);
    verdict("V8 · axes · " + libelle, r.ok === attenduOk, r.ok ? "accepté" : r.raison);
  }

  /* ── 2. La période ─────────────────────────────────────────────── */
  verdict(
    "V8 · une adaptation sans fin est refusée",
    !validerPeriode("2026-09-07", "").ok && !validerPeriode("", "2026-09-16").ok,
    "« jusqu’à nouvel ordre » n’existe pas",
  );
  verdict(
    "V8 · une fin avant le début est refusée, un seul jour reste valide",
    !validerPeriode("2026-09-16", "2026-09-07").ok
      && validerPeriode("2026-09-07", "2026-09-07").ok,
    "fin >= debut",
  );
  verdict(
    "V8 · « je ne sais pas encore » propose quatre semaines",
    REEVALUATION_SEMAINES === 4 && finParDefaut("2026-09-07") === "2026-10-05",
    "2026-09-07 → " + finParDefaut("2026-09-07"),
  );
  /* ⚠️ L'arithmétique se fait en UTC depuis la CHAÎNE : repassée par le
     fuseau du navigateur, une date de calendrier recule d'un jour à
     l'ouest de Greenwich. Même piège que la rotation Premium de V7B. */
  verdict(
    "V8 · les dates traversent mois et années sans dériver",
    ajouterJours("2026-12-28", 7) === "2027-01-04"
      && ajouterJours("2026-02-27", 2) === "2026-03-01"
      && ajouterJours("2026-09-30", 1) === "2026-10-01",
    "28 déc + 7 = " + ajouterJours("2026-12-28", 7),
  );
  verdict(
    "V8 · la fin se dit en français sans dépendre de l’ICU du runtime",
    libelleJour("2026-09-17") === "17 sept." && libelleJour("2026-08-01") === "1 août",
    libelleJour("2026-09-17") + " · " + libelleJour("2026-08-01"),
  );

  /* ── 3. L'expiration se DÉDUIT, elle n'attend aucune écriture ──
     C'est le remède au défaut de `challenge_runs`, restée `en_cours` à
     vie parce que rien ne la fermait. */
  {
    const a = couche(["e-push"], "2026-09-07", "2026-09-16");
    verdict(
      "V8 · une adaptation expirée n’agit plus, même déclarée active",
      adaptationActive([a], "2026-09-17") === null && estExpiree(a, "2026-09-17"),
      "statut active, fin au 16, lue le 17 → aucune",
    );
    verdict(
      "V8 · elle n’agit pas avant son premier jour",
      adaptationActive([a], "2026-09-06") === null,
      "déclarée pour le 7, lue le 6",
    );
    verdict(
      "V8 · elle agit sur ses deux bornes, incluses",
      !!adaptationActive([a], "2026-09-07") && !!adaptationActive([a], "2026-09-16"),
      "du 7 au 16, les deux compris",
    );
    verdict(
      "V8 · une adaptation terminée n’agit jamais",
      adaptationActive([{ ...a, statut: "terminee" }], "2026-09-10") === null,
      "statut terminee",
    );
  }

  /* ── 4. Le chevauchement, lu comme la base le lira ──
     `daterange(debut, fin, '[]')` : bornes incluses des deux côtés. Avec
     la borne haute exclusive par défaut de PostgreSQL, le dernier jour
     d'une adaptation cesserait d'être protégé. */
  verdict(
    "V8 · deux adaptations bout à bout (le 17 puis le 18) sont compatibles",
    !chevauchent({ debut: "2026-09-07", fin: "2026-09-17" }, { debut: "2026-09-18", fin: "2026-09-30" }),
    "aucune journée partagée",
  );
  verdict(
    "V8 · deux adaptations qui partagent UNE journée se chevauchent",
    chevauchent({ debut: "2026-09-07", fin: "2026-09-17" }, { debut: "2026-09-17", fin: "2026-09-30" })
      && chevauchent({ debut: "2026-09-07", fin: "2026-09-07" }, { debut: "2026-09-07", fin: "2026-09-07" }),
    "le 17 des deux côtés",
  );
  verdict(
    "V8 · la base porte la même lecture que l’écran",
    MIGRATION.includes("daterange(debut, fin, '[]') with &&")
      && MIGRATION.includes("where (statut = 'active')"),
    "EXCLUDE gist sur la plage inclusive, actives seulement",
  );

  /* ── 5. LE CŒUR : une étape masquée est TRAVERSÉE, jamais consommée ── */
  {
    verdict(
      "V8 · sans adaptation, rien ne change (Push reste la première)",
      etapeSuivante(CYCLE, null, 1)?.id === "e-push",
      String(etapeSuivante(CYCLE, null, 1)?.nom),
    );

    const a = couche(["e-push"]);
    const masque = (e: { id: string }) => etapeMasquee(e.id, a);
    verdict(
      "V8 · Push masquée → Pull est proposée",
      etapeSuivante(CYCLE, null, 1, masque)?.id === "e-pull",
      String(etapeSuivante(CYCLE, null, 1, masque)?.nom),
    );
    verdict(
      "V8 · Pull faite → Bas du corps, le cycle continue normalement",
      etapeSuivante(CYCLE, 2, 1, masque)?.id === "e-bas",
      "aucune étape n’a été refermée en trop",
    );
    verdict(
      "V8 · au tour suivant, Push est de nouveau TRAVERSÉE",
      etapeSuivante(CYCLE, 5, 1, masque)?.id === "e-pull",
      "après Cardio, on repasse devant Push masquée",
    );

    /* ⚠️ LA PREUVE QUE « MASQUER » N'EST PAS « SAUTER » : le journal ne
       bouge pas d'une ligne, donc le curseur non plus. Une implémentation
       qui refermerait l'étape masquée écrirait ici une intention `passee`
       avec un `consommee_le`, et l'historique dirait qu'une séance a eu
       lieu alors qu'elle n'a jamais eu lieu. */
    const journal = [{ etapeId: "e-pull", resolue: true, consommeeLe: "2026-09-10T18:00:00Z" }];
    verdict(
      "V8 · le curseur est le même avec et sans adaptation",
      positionRefermee(journal, CYCLE) === 2,
      "dernière étape refermée = Pull (2), l’adaptation n’y touche pas",
    );

    /* Plusieurs étapes masquées : on prend la première COMPATIBLE. */
    const b = couche(["e-push", "e-pull", "e-bas"]);
    const masque3 = (e: { id: string }) => etapeMasquee(e.id, b);
    verdict(
      "V8 · trois étapes masquées → Haut du corps, la première compatible",
      etapeSuivante(CYCLE, null, 1, masque3)?.id === "e-haut",
      String(etapeSuivante(CYCLE, null, 1, masque3)?.nom),
    );

    /* Tout masqué : on ne propose RIEN. Inventer une séance de
       remplacement serait promettre ce que V8 ne sait pas faire (elle
       n'adapte pas encore le CONTENU d'une étape). */
    const tout = couche(CYCLE.map((e) => e.id));
    const masqueTout = (e: { id: string }) => etapeMasquee(e.id, tout);
    verdict(
      "V8 · tout le cycle masqué → aucune étape compatible, aucune séance inventée",
      etapeSuivante(CYCLE, null, 1, masqueTout) === null
        && etapesCompatibles(CYCLE, tout).length === 0,
      "null, jamais une séance vide",
    );
    verdict(
      "V8 · l’écran le DIT au lieu d’écrire « rien de prévu »",
      etatJournee({ pret: true, besoinSetup: false, jour: null, etape: null, adaptationBloque: true }) === "aucune_compatible"
        && etatJournee({ pret: true, besoinSetup: false, jour: null, etape: null }) === "libre",
      "aucune_compatible n’est pas libre",
    );
    /* ⚠️ APRÈS l'étape, jamais avant : une adaptation qui laisse une
       étape compatible ne doit pas faire apparaître cet état. */
    verdict(
      "V8 · une étape compatible passe avant « aucune compatible »",
      etatJournee({ pret: true, besoinSetup: false, jour: null, etape: CYCLE[1], adaptationBloque: true }) === "etape",
      "l’étape gagne",
    );

    /* Fin de l'adaptation : plus de filtre, et AUCUNE écriture n'a été
       nécessaire pour ça. */
    verdict(
      "V8 · l’adaptation finie, Push redevient proposable sans une écriture",
      etapeSuivante(CYCLE, null, 1)?.id === "e-push"
        && etapesCompatibles(CYCLE, null).length === CYCLE.length,
      "le programme de référence n’a jamais bougé",
    );

    verdict(
      "V8 · « Refais ma semaine » masque par IDENTIFIANT, plus par nom",
      idsMasques(CYCLE, a).join("|") === "e-push"
        && idsMasques(CYCLE, b).join("|") === "e-push|e-pull|e-bas"
        && idsMasques(CYCLE, null).length === 0
        && idsMasques(CYCLE, couche(["e-dune-autre-version"])).length === 0,
      "bornés au cycle : une étape d’une version archivée ne masque rien",
    );

    /* Et le générateur de semaine les respecte VRAIMENT. */
    {
      const dates = weekDates(new Date("2026-09-07T00:00:00"));
      const genSem = { ctx: "salle" as const, sessions: 5, goals: [], level: "intermediaire", variant: 0, seed: "u1" };
      const cyc = (masquees: string[]): CycleSemaine => ({
        programmeId: "p1",
        etapes: CYCLE.map((e) => ({ id: e.id, nom: e.nom })),
        masquees,
      });
      const normale = previewWeek(genSem, dates, cyc([])).filter((d) => d.title);
      const adaptee = previewWeek(genSem, dates, cyc(["e-push"])).filter((d) => d.title);
      const vide = previewWeek(genSem, dates, cyc(CYCLE.map((e) => e.id))).filter((d) => d.title);
      verdict(
        "V8 · la semaine régénérée ne repose pas une étape masquée",
        normale.some((d) => d.title === "Push")
          && !adaptee.some((d) => d.title === "Push")
          && adaptee.length > 0,
        normale.length + " séances → " + adaptee.length + " sans Push",
      );
      verdict(
        "V8 · tout masqué → la semaine régénérée ne pose aucune séance",
        vide.length === 0,
        "aucune séance inventée pour remplir",
      );

      /* ⭐ LE DÉFAUT DU 2026-09-08, REJOUÉ TEL QU'IL S'EST PRODUIT.
         « Refais ma semaine » posait une séance dont le contenu vient
         d'une étape du cycle SANS écrire le moindre lien vers le
         programme : la ligne n'avait plus qu'un titre, donc l'adaptation
         qui masque cette étape ne pouvait pas la voir, et elle
         s'activait par-dessus la séance du jour sans un mot. */
      verdict(
        "V8 · une semaine régénérée porte la PROVENANCE de chaque séance",
        normale.every((d) => d.programmeId === "p1" && !!d.provenanceId)
          && normale.find((d) => d.title === "Pull")?.provenanceId === "e-pull",
        normale.map((d) => d.title + "→" + String(d.provenanceId)).join(" · "),
      );
      verdict(
        "V8 · … et elle ne RÉSERVE aucune étape",
        normale.every((d) => !d.etapeId),
        "la rotation ignore le curseur : provenir n’est pas refermer",
      );
      verdict(
        "V8 · sans cycle lu, la semaine reste celle d’avant (aucun lien inventé)",
        previewWeek(genSem, dates).filter((d) => d.title).every((d) => !d.programmeId && !d.provenanceId),
        "un programme illisible ne fabrique pas de fausse provenance",
      );

      /* Et c'est bien ce lien qui rend le conflit visible. */
      const posee = normale.find((d) => d.title === "Pull")!;
      const fenetreReelle = { debut: "2026-09-08", fin: "2026-10-06", axes: { eviter_etapes: ["e-pull"] } };
      verdict(
        "V8 · une séance RÉGÉNÉRÉE sur l’étape masquée bloque l’activation",
        reservationsEnConflit([posee], fenetreReelle).length === 1,
        "le cas réel du 2026-09-08 : Pull posée aujourd’hui, adaptation sur Pull",
      );
      verdict(
        "V8 · … et le titre n’y est pour rien",
        reservationsEnConflit(
          [{ ...posee, programmeId: null, provenanceId: null, etapeId: null }],
          fenetreReelle,
        ).length === 0,
        "une séance nommée « Pull » sans identité d’étape ne bloque rien",
      );
    }
  }

  /* ── 6. Les réservations : on MONTRE, on ne réécrit jamais ──
     Supprimer, déplacer ou substituer automatiquement ce que quelqu'un a
     posé serait la réécriture silencieuse que le modèle s'interdit. */
  {
    const intention = (over: Partial<PlanningDay>): PlanningDay => ({
      id: "i1", date: "2026-09-10", type: "Force", title: "Push",
      difficulty: "Intermédiaire", location: "salle", exerciseList: [],
      sessionId: null, status: "planned", etapeId: null, programmeId: null, ...over,
    });
    const fenetre = { debut: "2026-09-07", fin: "2026-09-16", axes: { eviter_etapes: ["e-push"] } };

    const dedans = intention({ id: "conflit", etapeId: "e-push", programmeId: "p1" });
    const autreEtape = intention({ id: "ok-etape", etapeId: "e-pull", programmeId: "p1" });
    const horsFenetre = intention({ id: "ok-date", date: "2026-09-30", etapeId: "e-push", programmeId: "p1" });
    const supplement = intention({ id: "ok-extra", title: "Push (catalogue)" });
    const dejaFaite = intention({ id: "ok-faite", etapeId: "e-push", programmeId: "p1", status: "done" });

    const conflits = reservationsEnConflit([dedans, autreEtape, horsFenetre, supplement, dejaFaite], fenetre);
    verdict(
      "V8 · une réservation de l’étape masquée, dans la fenêtre, bloque",
      conflits.length === 1 && conflits[0].id === "conflit",
      conflits.map((c) => c.id).join(", ") || "aucun",
    );
    verdict(
      "V8 · une réservation d’une étape autorisée ne bloque pas",
      !conflits.includes(autreEtape),
      "Pull reste posée",
    );
    verdict(
      "V8 · une réservation hors de la fenêtre ne bloque pas",
      !conflits.includes(horsFenetre),
      "le 30 septembre, hors période",
    );
    verdict(
      "V8 · un supplément (sans étape) ne bloque jamais",
      !conflits.includes(supplement),
      "une séance du catalogue ne consomme rien, même si elle s’appelle Push",
    );
    verdict(
      "V8 · une séance déjà faite n’est jamais un conflit",
      !conflits.includes(dejaFaite),
      "on ne réécrit jamais un fait",
    );
  }

  /* ── 6bis. RÉSOUDRE UN CONFLIT DEPUIS LA CARTE (2026-09-08) ────────
     Le blocage fonctionnait, mais il envoyait la personne fermer la
     feuille, retrouver la séance dans sa semaine, la modifier, puis
     revenir. Les deux gestes vivent maintenant sur la ligne du conflit.
     Ce qui se vérifie hors ligne, c'est ce que la LISTE devient après
     chacun d'eux, et le fait qu'aucun ne consomme quoi que ce soit. */
  {
    const conflit = (over: Partial<PlanningDay>): PlanningDay => ({
      id: "c1", date: "2026-09-09", type: "Force", title: "Bas du corps",
      difficulty: "Intermédiaire", location: "salle", exerciseList: [],
      sessionId: null, status: "planned",
      programmeId: "p1", etapeId: null, provenanceId: "e-bas", ...over,
    });
    const fenetre = { debut: "2026-09-08", fin: "2026-10-06", axes: { eviter_etapes: ["e-bas", "e-pull"] } };
    /* Les deux natures de conflit, celles du vrai compte : une séance
       RÉGÉNÉRÉE (provenance seule) et une RÉSERVATION V7A (étape). */
    const regeneree = conflit({});
    /* ⚠️ V9C · UNE RÉSERVATION V7A DÉCLARE SES DEUX COLONNES. Elle
       n'écrivait que `etapeId` et `lienProgramme` en déduisait la
       provenance ; la déduction tombe (elle rendait la substitution
       impossible à représenter), donc `intentionDeLEtape` déclare les
       deux. Le fixture suit ce que la base porte vraiment. */
    const reservation = conflit({ id: "c2", date: "2026-09-10", title: "Pull", etapeId: "e-pull", provenanceId: "e-pull" });

    verdict(
      "V8 · deux séances incompatibles font deux conflits, pas un",
      reservationsEnConflit([regeneree, reservation], fenetre).length === 2,
      "on les résout une par une",
    );
    verdict(
      "V8 · un conflit décalé HORS de la période disparaît de la liste",
      reservationsEnConflit([{ ...regeneree, date: "2026-10-07" }, reservation], fenetre)
        .every((c) => c.id !== "c1"),
      "le lendemain de la fin : plus rien à lui reprocher",
    );
    verdict(
      "V8 · un conflit décalé DANS la période reste un conflit",
      reservationsEnConflit([{ ...regeneree, date: "2026-09-30" }, reservation], fenetre)
        .some((c) => c.id === "c1"),
      "croire l’écran plutôt que la base rouvrirait le bouton",
    );
    verdict(
      "V8 · un conflit retiré ne bloque plus, et l’autre reste",
      reservationsEnConflit([reservation], fenetre).map((c) => c.id).join("|") === "c2",
      "en résoudre un ne résout pas le second",
    );
    verdict(
      "V8 · le dernier conflit résolu laisse la liste vide",
      reservationsEnConflit([], fenetre).length === 0,
      "le bouton redevient disponible, et le clic final reste volontaire",
    );

    /* ⚠️ DÉCALER NE TOUCHE NI À L'IDENTITÉ NI AU LIEN, ET C'EST TOUTE LA
       RAISON DE PASSER PAR `saveDay` : on réécrit LA ligne, donc les
       trois colonnes du programme restent exactement les mêmes. */
    const bougee = { ...regeneree, date: "2026-10-07" };
    verdict(
      "V8 · décaler conserve l’identité, la provenance et le lien programme",
      bougee.id === regeneree.id
        && JSON.stringify(lienProgramme(bougee)) === JSON.stringify(lienProgramme(regeneree))
        && lienProgramme(bougee).etape_consommee_id === null,
      "une séance régénérée provient d’une étape et n’en referme aucune",
    );
    const reservationBougee = { ...reservation, date: "2026-09-11" };
    verdict(
      "V8 · une réservation V7A décalée réserve toujours la MÊME étape",
      lienProgramme(reservationBougee).etape_consommee_id === "e-pull"
        && lienProgramme(reservationBougee).programme_seance_id === "e-pull",
      "changer de jour ne change pas ce qu’une séance réserve",
    );
    const jours = datesEntre(fenetre.debut, fenetre.fin);
    verdict(
      "V8 · la fenêtre relue porte ses deux bornes",
      jours[0] === "2026-09-08" && jours[jours.length - 1] === "2026-10-06" && jours.length === 29,
      jours.length + " jours interrogés en base",
    );
  }

  /* ── 7. LES CONTRÔLES DE SOURCE ────────────────────────────────────
     ⚠️ « Le programme de référence reste intact » et « une adaptation ne
     consomme rien » sont des propriétés du CHEMIN. Elles ne cassent rien
     quand on les perd, elles ne se voient qu'en base, et ce sont donc
     exactement celles qui repasseraient inaperçues. */
  {
    const propre = netV8(ADAPTATION);
    verdict(
      "V8 · le module d’adaptation n’écrit jamais dans le programme",
      !propre.includes("programmes") && !propre.includes("programme_seances"),
      "aucune écriture du programme de référence, par construction",
    );
    verdict(
      "V8 · il ne referme aucune étape et ne marque aucune intention",
      !propre.includes("consommerEtape") && !propre.includes("marquerIntention")
        && !propre.includes("consommee_le"),
      "masquer n’est pas consommer",
    );
    verdict(
      "V8 · il n’écrit que dans sa propre table",
      (propre.match(/\.from\(/g) ?? []).length
        === (propre.match(/from\("adaptations_entrainement"\)/g) ?? []).length,
      "adaptations_entrainement, et rien d’autre",
    );
    verdict(
      "V8 · la lecture de la journée passe le filtre à l’étape suivante",
      netV8(lireV8("src/hooks/useJournee.ts")).includes("etapeSuivanteDe(user.id, actif, (e) => etapeMasquee(e.id, couche))"),
      "sinon l’adaptation serait lue, affichée, et sans effet",
    );
    verdict(
      "V8 · « Refais ma semaine » reçoit le cycle, pas une liste de noms",
      netV8(lireV8("src/components/WeeklyProgramme.tsx")).includes("reposerLaSemaine(user.id, gen, dates, cycleStable)")
        && netV8(lireV8("src/app/progression/page.tsx")).includes("cycle={journee.cycleSemaine}"),
      "le second chemin qui pose une étape connaît son identité",
    );
    /* ⚠️ LE TROISIÈME CHEMIN, OUBLIÉ EN V8 ET TROUVÉ PAR LE TEST RÉEL DU
       2026-09-08 : « refais ma semaine » DIT AU GUIDE compose la même
       semaine et écrivait, elle, sans aucun cycle. C'est de là que venait
       la séance Pull sans identité. */
    verdict(
      "V8 · le Guide aussi compose sa semaine AVEC le cycle",
      netV8(lireV8("src/context/AssistantContext.tsx")).includes("previewWeek(gen, dates, cycleSemaine)"),
      "les trois chemins qui posent une étape la nomment de la même façon",
    );
    /* ⚠️ ET AUCUN D'EUX NE PEUT PLUS RECONNAÎTRE UNE ÉTAPE AU TITRE : la
       provenance se résout sur le cycle persisté, dans `generateWeek`, et
       nulle part ailleurs. */
    verdict(
      "V8 · l’identité d’une séance posée ne se déduit jamais du titre",
      !/title\s*===\s*["'`]/.test(netV8(lireV8("src/lib/adaptation.ts"))),
      "« Push » est une chaîne d’affichage, pas une identité métier",
    );
    /* ⚠️ Le vocabulaire compte : `effet_cycle = saut` sera une AUTRE
       action, explicite, qui consommera réellement une étape. Employer ce
       mot ici, c'est préparer la confusion qui fera refermer une étape
       masquée. */
    /* ── Les deux gestes de résolution : ils RÉUTILISENT les autorités,
       ils n'en inventent pas. C'est une propriété du chemin, donc de
       celles qui repasseraient inaperçues : écrire un statut au lieu de
       supprimer, ou créer une seconde intention au lieu de déplacer,
       ne casserait rien à l'écran et ne se verrait qu'en base. ── */
    const feuille = netV8(lireV8("src/components/entrainement/AdaptationSheet.tsx"));
    verdict(
      "V8 · « Décaler » DÉPLACE l’intention, il n’en crée pas une seconde",
      feuille.includes('saveDay(userId, { ...c, date }, "utilisateur")')
        && !feuille.includes("ajouterIntention"),
      "saveDay sur un id modifie LA ligne : même identité, même provenance",
    );
    verdict(
      "V8 · « Retirer » supprime, il ne marque jamais faite ni passée",
      feuille.includes("retirerIntention(userId, c.id)")
        && !/["'](done|skipped|passee|faite)["']/.test(feuille),
      "une intention retirée n’est pas un fait, c’est l’absence de fait",
    );
    verdict(
      "V8 · la feuille n’écrit toujours aucune table elle-même",
      !feuille.includes("programme_seances") && !feuille.includes('from("'),
      "elle déclare des gestes, les autorités écrivent",
    );
    verdict(
      "V8 · après un geste, les conflits se relisent À LA SOURCE",
      feuille.includes("chargerConflits(userId,")
        && feuille.includes("setTick((t) => t + 1)")
        && feuille.includes("|${tick}`"),
      "la clé change, donc la liste redevient « je ne sais pas »",
    );
    verdict(
      "V8 · rien n’active l’adaptation à la place de la personne",
      !/\bactiver\(/.test(feuille)
        && feuille.includes("onClick={peutActiver ? activer : () => setRefuse(true)}"),
      "aucun appel : le seul chemin vers l’activation est le clic",
    );
    verdict(
      "V8 · le choix du jour reste le sélecteur unique de l’app",
      feuille.includes("<ChoixJour onChoisir="),
      "celui du héros et du menu d’une séance, pas un second",
    );
    verdict(
      "V8 · retirer une intention vise son id et épargne ce qui est fait",
      /retirerIntention[\s\S]*?\.eq\("id", intentionId\)[\s\S]*?\.neq\(sc\.colStatut, sc\.versBase\.done\)/
        .test(netV8(lireV8("src/lib/planning.ts"))),
      "libérer la journée emporterait le supplément posé à côté",
    );

    verdict(
      "V8 · le code métier ne dit jamais « saut » ni « skip »",
      !/\b(skip|saut)\b/i.test(propre),
      "une étape évitée est MASQUÉE",
    );
    verdict(
      "V8 · la migration ferme le vocabulaire en base, elle ne l’ignore pas",
      MIGRATION.includes("adaptation_axes_valides")
        && MIGRATION.includes("k not in ('eviter_etapes')")
        && MIGRATION.includes("axes_version"),
      "une clé inconnue est refusée à l’écriture",
    );
    verdict(
      "V8 · la trace sur l’intention ne détruit jamais rien",
      MIGRATION.includes("add column if not exists adaptation_id uuid")
        && MIGRATION.includes("references public.adaptations_entrainement(id) on delete set null"),
      "ON DELETE SET NULL : supprimer une adaptation ne touche pas aux faits",
    );
    verdict(
      "V8 · le défaut de position_initiale est corrigé au passage",
      MIGRATION.includes("alter column position_initiale set default 1"),
      "les positions du cycle commencent à 1",
    );
  }
}


/* ════════════════════════════════════════════════════════════════════
   V9A · LE GUIDE VOIT LE MOTEUR (2026-09-08)

   Le Guide ne savait RIEN du programme : le paramètre `programme` de
   `buildSystemPrompt` n'était plus renseigné par personne depuis V0. Ce
   bloc exerce les deux choses que V9A ajoute, et elles sont toutes les
   deux vérifiables hors ligne sur une app pourtant auth-gated :
   `resumeMoteur`, qui est PURE, et la FRAÎCHEUR du cache, qui se pilote
   par sa lecture injectée.

   ⚠️ CE QUI SE VÉRIFIE ICI, C'EST AUSSI CE QUI N'A PAS BOUGÉ : le prompt
   de l'aiguilleur, la liste des outils, et le fait que le module neuf
   n'écrive rien. Une vague de LECTURE se prouve autant par ses absences.
   ════════════════════════════════════════════════════════════════════ */
{
  const AUJ = "2026-09-08";                 // un mardi
  const CYCLE = [
    { id: "e-push", nom: "Push", position: 1 },
    { id: "e-pull", nom: "Pull", position: 2 },
    { id: "e-bas", nom: "Bas du corps", position: 3 },
    { id: "e-haut", nom: "Haut du corps", position: 4 },
    { id: "e-cardio", nom: "Cardio", position: 5 },
  ];
  const COUCHE: Adaptation = {
    id: "a1", userId: "u1", programmeId: "p1",
    debut: "2026-09-08", fin: "2026-10-06", statut: "active",
    motif: "épaule sensible", axes: { eviter_etapes: ["e-push"] },
    axesVersion: 1, origine: "utilisateur", fermeeLe: null,
  };
  const seance = (date: string, titre: string, over: Partial<SeanceMoteur> = {}): SeanceMoteur => ({
    date, titre, faite: false, etapeId: null, provenanceId: null, supplement: false, ...over,
  });
  const etat = (over: Partial<EtatMoteur> = {}): EtatMoteur => ({
    aujourdhui: AUJ,
    programme: { id: "p1", nom: "Santé générale" },
    cycle: CYCLE,
    etapeBrute: { id: "e-pull", nom: "Pull" },
    etape: { id: "e-pull", nom: "Pull" },
    reserveLe: null,
    adaptation: null,
    masquees: [],
    aVenir: [],
    recent: [],
    contexte: { seancesCible: 5, dureeCibleMin: null },
    ...over,
  });

  /* ── 1. Ce que le résumé dit, état par état ─────────────────────── */

  verdict(
    "V9A · rien à lire → aucun bloc, et surtout pas un bloc vide",
    resumeMoteur(null) === null,
    "le prompt du coach ne porte alors PAS la section entraînement",
  );

  {
    /* Un compte SANS programme n'est pas un compte cassé : il peut avoir
       des séances datées. On dit l'absence, on n'invente aucune étape. */
    const r = resumeMoteur(etat({
      programme: null, cycle: [], etapeBrute: null, etape: null, contexte: null,
      aVenir: [seance("2026-09-10", "HIIT 20/10")],
    })) ?? "";
    verdict(
      "V9A · sans programme, on le dit et on n’invente aucune étape",
      r.includes("Programme actif : aucun.") && !r.includes("Prochaine étape") && r.includes("HIIT 20/10"),
      "ce qui n’est pas écrit dans le bloc n’existe pas pour le coach",
    );
  }

  {
    const r = resumeMoteur(etat()) ?? "";
    verdict(
      "V9A · programme sans planning → la prochaine étape, et « rien de daté »",
      r.includes("Santé générale") && r.includes("Cycle qui tourne : Push, Pull, Bas du corps, Haut du corps, Cardio.")
        && r.includes("Prochaine étape : Pull, pas encore datée (quand il veut).")
        && r.includes("Prévu (7 jours) : rien de daté."),
      "« quand tu veux » est la vérité d’une étape sans date (V5)",
    );
  }

  {
    /* La réservation V7A : l'étape a DÉJÀ un jour, et le taire est ce qui
       avait autorisé une seconde fermeture le 2026-09-06. */
    const r = resumeMoteur(etat({ reserveLe: "2026-09-10" })) ?? "";
    verdict(
      "V9A · une étape réservée dit son jour, jamais « quand tu veux »",
      r.includes("Prochaine étape : Pull, prévue jeudi 10.") && !r.includes("quand il veut"),
      "elle se cherche en base, où qu’elle soit posée dans le calendrier",
    );
  }

  {
    const r = resumeMoteur(etat({
      aVenir: [
        seance(AUJ, "Bas du corps", { etapeId: "e-bas" }),
        seance(AUJ, "Cardio doux", { supplement: true }),
        seance("2026-09-09", "Pull"),
      ],
    })) ?? "";
    verdict(
      "V9A · deux séances le même jour : la principale, puis le supplément",
      r.includes("aujourd’hui Bas du corps · aujourd’hui Cardio doux (en plus) · demain Pull."),
      "la hiérarchie se déduit (V6b), elle ne se stocke pas",
    );
  }

  {
    /* Le cas du scénario : le curseur pointe Push, l'adaptation la masque,
       et le Guide doit pouvoir répondre « pourquoi tu me proposes Pull ? ». */
    const r = resumeMoteur(etat({
      etapeBrute: { id: "e-push", nom: "Push" }, adaptation: COUCHE, masquees: ["Push"],
    })) ?? "";
    verdict(
      "V9A · l’adaptation explique POURQUOI c’est cette étape-là",
      r.includes("Prochaine étape : Pull") && r.includes("Push vient avant dans le cycle, mais elle est mise de côté")
        && r.includes("Adaptation en cours jusqu’au 6 oct. : Push mise(s) de côté."),
      "la cinquième question du scénario se répond sans un seul outil de lecture",
    );
  }

  {
    /* V8 · l'adaptation masque TOUT le cycle : ce n'est ni « libre » ni
       « repos », et surtout on n'invente aucune séance de remplacement. */
    const r = resumeMoteur(etat({
      etapeBrute: null, etape: null, adaptation: COUCHE,
      masquees: CYCLE.map((e) => e.nom),
    })) ?? "";
    verdict(
      "V9A · tout le cycle masqué → on le dit, on ne propose rien d’inventé",
      r.includes("l’adaptation en cours met tout le cycle de côté")
        && !r.includes("Prochaine étape : Pull"),
      "V9A n’adapte pas le CONTENU : en proposer un serait promettre ce qu’on ne sait pas faire",
    );
  }

  {
    /* Une adaptation expirée n'arrive jamais jusqu'ici : `adaptationDuJour`
       recalcule sa fenêtre et rend `null`. Le résumé ne doit alors porter
       aucune trace d'adaptation. */
    verdict(
      "V9A · adaptation expirée → pas une ligne dans le résumé",
      estExpiree(COUCHE, "2026-10-07")
        && !(resumeMoteur(etat({ adaptation: null })) ?? "").includes("Adaptation"),
      "l’expiration se DÉDUIT, elle n’attend aucune écriture (V8)",
    );
  }

  {
    const faits = [
      seance("2026-09-07", "Push", { faite: true, etapeId: "e-push" }),
      seance("2026-09-04", "Cardio", { faite: true }),
    ];
    const r = resumeMoteur(etat({ recent: faits })) ?? "";
    verdict(
      "V9A · « qu’est-ce que j’ai fait ? » se répond depuis la même fenêtre",
      r.includes("Fait récemment : lundi 7 Push · vendredi 4 Cardio."),
      "sept jours devant et sept derrière : c’est UNE requête, pas deux",
    );
  }

  /* ── 2. Le résumé est BORNÉ, et c'est la promesse de la vague ──
     « Pas de gros contexte envoyé au modèle » ne tient que si le bloc ne
     grossit pas avec les données de quelqu'un. */
  {
    const beaucoup = Array.from({ length: 20 }, (_, i) =>
      seance("2026-09-" + String(9 + (i % 6)).padStart(2, "0"), "Une séance au titre interminable numéro " + i));
    const r = resumeMoteur(etat({
      aVenir: beaucoup,
      recent: beaucoup.map((s) => ({ ...s, faite: true })),
      adaptation: { ...COUCHE, motif: "M".repeat(400) },
      masquees: ["Push"],
    })) ?? "";
    verdict(
      "V9A · le résumé reste borné, quel que soit le planning",
      r.length < 1200 && r.includes("et 14 autre(s)") && !r.includes("M".repeat(70)),
      r.length + " caractères pour 20 séances à venir, 20 faites et un motif de 400",
    );
    const nu = resumeMoteur(etat({ reserveLe: "2026-09-10", adaptation: COUCHE, masquees: ["Push"] })) ?? "";
    verdict(
      "V9A · dans un état normal, il tient en quelques centaines de caractères",
      nu.length > 0 && nu.length < 600,
      nu.length + " caractères",
    );
  }

  /* ── 3. LA FRAÎCHEUR. C'est le défaut d'`ensureContext()` qu'on
     s'interdit : lire une fois par session et ne jamais relire est
     acceptable pour un profil, faux pour un moteur. ── */
  {
    let lectures = 0;
    let prochaine = "Pull";
    const lire = async () => { lectures++; return etat({ etape: { id: "e-x", nom: prochaine } }); };

    const a = resumeMoteur(await etatMoteur("u1", lire)) ?? "";
    const b = resumeMoteur(await etatMoteur("u1", lire)) ?? "";
    verdict(
      "V9A · deux messages d’affilée ne relisent pas le moteur",
      lectures === 1 && a === b && a.includes("Pull"),
      "une rafale de messages ne coûte pas sept requêtes par message",
    );

    /* Le témoin du scénario : message 1 → Pull, la journée change,
       message 2 → Bas du corps, SANS recréer la conversation. */
    prochaine = "Bas du corps";
    invaliderMoteur();
    const c = resumeMoteur(await etatMoteur("u1", lire)) ?? "";
    verdict(
      "V9A · après un évènement de journée, le message suivant voit le nouvel état",
      lectures === 2 && c.includes("Bas du corps") && !c.includes("Prochaine étape : Pull"),
      "sans ça, le Guide annoncerait Pull une heure après que Pull a été faite",
    );

    const avant = lectures;
    await etatMoteur("u2", lire);
    verdict(
      "V9A · le cache est nominatif : changer de compte relit",
      lectures === avant + 1,
      "un cache qui servirait l’état d’autrui serait pire que pas de cache",
    );
    invaliderMoteur();
    verdict(
      "V9A · le cache est court par lui-même",
      TTL_MOTEUR_MS > 0 && TTL_MOTEUR_MS <= 60_000,
      TTL_MOTEUR_MS / 1000 + " s, et `EVT_JOURNEE` le vide avant l’heure",
    );
  }

  /* ── 4. LES CONTRÔLES DE SOURCE ────────────────────────────────────
     Ce sont des propriétés du CHEMIN (qui lit, qui écrit, qui grossit),
     donc exactement celles qui repasseraient inaperçues. ── */
  {
    const lireF = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
    const net = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    const MOTEUR = net(lireF("src/lib/guideMoteur.ts"));
    const ROUTE = net(lireF("src/app/api/chat/route.ts"));
    const CTX = net(lireF("src/context/AssistantContext.tsx"));
    const ROUTEUR = lireF("src/lib/assistantRouter.ts");
    const OUTILS = net(lireF("src/lib/assistantTools.ts"));

    verdict(
      "V9A · le Guide REGARDE : `guideMoteur` n’écrit rien du tout",
      !/\.(insert|upsert|update|delete)\(/.test(MOTEUR),
      "aucune écriture, aucune carte, aucune migration dans cette vague",
    );
    verdict(
      "V9A · il ne touche ni au programme de référence ni aux adaptations",
      !MOTEUR.includes('from("programmes")') && !MOTEUR.includes('from("programme_seances")')
        && !MOTEUR.includes('from("adaptations_entrainement")'),
      "il passe par `lireProgrammeActif` et `adaptationDuJour`, pas par les tables",
    );
    verdict(
      "V9A · il compose les autorités, il ne redécide rien",
      MOTEUR.includes("lireProgrammeActif(") && MOTEUR.includes("lireOccurrences(")
        && MOTEUR.includes("occurrenceSuivante(") && MOTEUR.includes("etapeMasquee(")
        && MOTEUR.includes("reservationDeLOccurrence(") && MOTEUR.includes("principale("),
      "le curseur, le masquage, la réservation et la hiérarchie restent chez eux",
    );
    verdict(
      "V9A · aucune identité ne se devine par un titre",
      MOTEUR.includes("etat.etapeBrute.id !== etat.etape.id")
        && !/\.(nom|titre|title)\s*===/.test(MOTEUR),
      "les noms ne servent qu’à ÉCRIRE le résumé, jamais à décider",
    );
    verdict(
      "V9A · le curseur ne se lit qu’UNE fois pour deux dérivations",
      (MOTEUR.match(/lireOccurrences\(/g) ?? []).length === 1
        && (MOTEUR.match(/occurrenceSuivante[<(]/g) ?? []).length === 2,
      "passer deux fois par `etapeSuivanteDe` referait la requête pour rien",
    );
    verdict(
      "V9A · la fraîcheur est branchée sur l’évènement que tout le monde émet déjà",
      MOTEUR.includes("addEventListener(EVT_JOURNEE, invaliderMoteur)"),
      "une fin de séance rend le message suivant conscient du nouvel état",
    );

    verdict(
      "V9A · le paramètre mort de `buildSystemPrompt` est REMPLACÉ, pas doublé",
      ROUTE.includes("moteur?: string | null") && !ROUTE.includes("Programme actuel")
        && !/\bbody\.programme\b/.test(ROUTE),
      "deux chemins vers le même bloc, c’est la divergence programmée",
    );
    verdict(
      "V9A · le bloc interdit d’inventer au-delà de ce qu’il contient",
      ROUTE.includes("N’invente JAMAIS une étape, une date ou une séance qui n’y figure pas"),
      "un coach qui comble un trou est pire qu’un coach qui dit « rien de prévu »",
    );
    verdict(
      "V9A · l’assistant envoie le résumé, relu à chaque message",
      CTX.includes("resumeMoteur(await etatMoteur(user.id)") && CTX.includes("moteur,"),
      "il ne passe PAS par `ensureContext`, qui ne relit jamais",
    );

    /* ⚠️ L'AIGUILLEUR RESTE AVEUGLE, ET C'EST LA MESURE QUI COMMANDE
       TOUTE LA VAGUE : 241 caractères → l'outil est appelé 6 fois sur 6 ;
       5 371 → 1 fois sur 6. Chaque caractère ajouté ici abîme une
       décision d'action qui marche à 24 cas sur 25. */
    const prompt = (ROUTEUR.match(/const PROMPT = `([\s\S]*?)`;/) ?? [])[1] ?? "";
    verdict(
      "V9A · le prompt de l’aiguilleur n’a pas grossi d’un caractère",
      prompt.length > 0 && prompt.length <= 400,
      prompt.length + " caractères (la fiabilité s’effondre bien avant 5 371)",
    );
    verdict(
      "V9A · l’aiguilleur ne sait rien du moteur",
      !/guideMoteur|resumeMoteur|etatMoteur/.test(ROUTEUR),
      "il appelle l’outil sans connaître le nom de l’étape : c’est le CODE qui résout",
    );
    verdict(
      "V9A · aucun outil de lecture n’a été créé",
      ASSISTANT_TOOLS.length === 17 && !OUTILS.includes("guideMoteur")
        && !ASSISTANT_TOOLS.some((t) => /lire|read|get_|voir|etat_|moteur/.test(t.function.name)),
      ASSISTANT_TOOLS.length + " outils, tous des ACTIONS",
    );
    verdict(
      "V9A · le seul outil d’adaptation OUVRE un écran, il n’en déclare aucune",
      (() => {
        const t = ASSISTANT_TOOLS.filter((x) => /adaptation/.test(x.function.name));
        return t.length === 1 && t[0].function.name === "adaptation_ouvrir";
      })(),
      "V9D : l’adaptation a une période, des axes et des conflits, donc c’est la feuille V8 qui décide",
    );
  }
}

/* ════════════════════════════════════════════════════════════════════
   V9A bis · LE GUIDE VOIT LE JOURNAL DU JOUR (2026-09-09)

   Défaut réel : l'écran Nutrition affichait 286 kcal pour aujourd'hui et
   le Guide répondait « aucun repas n'est encore enregistré ». La ligne
   était en base, à la bonne date : ce n'était pas la source, c'était la
   FRAÎCHEUR. `ensureContext()` lit une fois par session et ne relit
   jamais, donc le prompt disait « 0 kcal » et n'écrivait aucune ligne
   « Repas du jour ». Le Guide n'a rien inventé : on lui avait menti.

   ⚠️ CE BLOC TIENT LES DEUX MOITIÉS. La fusion, qui est PURE, et le fait
   qu'AUCUNE écriture du journal n'oublie de le signaler : une seule
   oubliée et le défaut revient sur ce chemin-là uniquement, donc de
   façon intermittente, c'est-à-dire de la pire façon.
   ════════════════════════════════════════════════════════════════════ */
{
  const JOUR = "2026-09-09";
  const HIER = "2026-09-08";
  const etatN = (over: Partial<EtatNutrition> = {}): EtatNutrition => ({
    jour: JOUR, repas: [], calories: 0, proteines: 0, ...over,
  });
  const BARRES = {
    mealType: "gouter", name: "Barres protéinées maison chocolat-cacahuète",
    calories: 286, proteins: 16, time: "16:35", description: null,
  };
  const ANCIEN: RepasDetail[] = [
    { date: JOUR, name: "Ce que le contexte croyait" },
    { date: HIER, name: "Riz au lait", calories: 311 },
  ];

  /* ── 1. La fusion, pure ─────────────────────────────────────────── */

  verdict(
    "V9A bis · le cas réel : le repas du jour entre dans le contexte du coach",
    (() => {
      const r = repasFrais([{ date: HIER, name: "Riz au lait" }], etatN({ repas: [BARRES], calories: 286, proteines: 16 }));
      return r.length === 2 && r[0].date === JOUR && r[0].calories === 286
        && r[0].name.startsWith("Barres");
    })(),
    "c’est cette ligne-là qui devient « Repas du jour : Goûter … » dans le prompt",
  );
  verdict(
    "V9A bis · la journée est REMPLACÉE, jamais fusionnée ligne à ligne",
    (() => {
      const r = repasFrais(ANCIEN, etatN({ repas: [BARRES], calories: 286 }));
      const duJour = r.filter((m) => m.date === JOUR);
      return duJour.length === 1 && duJour[0].name.startsWith("Barres")
        && r.some((m) => m.date === HIER);
    })(),
    "un repas périmé disparaît, les jours précédents restent",
  );
  verdict(
    "V9A bis · un repas supprimé disparaît vraiment du contexte",
    (() => {
      const r = repasFrais(ANCIEN, etatN({ repas: [] }));
      return r.every((m) => m.date !== JOUR) && r.some((m) => m.date === HIER);
    })(),
    "sans quoi le Guide continuerait de citer un repas effacé sur l’écran",
  );
  verdict(
    "V9A bis · une lecture ratée laisse le contexte de session intact",
    (() => {
      const r = repasFrais(ANCIEN, null);
      return r.length === ANCIEN.length && r[0].name === ANCIEN[0].name;
    })(),
    "on ne remplace JAMAIS une donnée par une absence de donnée",
  );
  verdict(
    "V9A bis · la liste reste bornée, quelle que soit la journée",
    (() => {
      const gros = Array.from({ length: 30 }, (_, i) => ({ ...BARRES, name: "Repas " + i }));
      return repasFrais(ANCIEN, etatN({ repas: gros })).length <= MAX_REPAS;
    })(),
    "même borne qu’avant (12) : un contexte qui grossit avec la journée n’en est plus un",
  );

  /* ── 2. LA FRAÎCHEUR, le cœur du correctif ──────────────────────── */
  {
    let lectures = 0;
    let courant: EtatNutrition | null = etatN();          // journée vide
    const lire = async () => { lectures++; return courant; };

    invaliderNutrition();
    const a = await etatNutrition("u1", lire);
    const b = await etatNutrition("u1", lire);
    verdict(
      "V9A bis · deux messages d’affilée ne relisent pas le journal",
      lectures === 1 && a?.calories === 0 && b?.calories === 0,
      lectures + " lecture pour deux messages",
    );

    // Le geste réel : on note un repas sur l’écran Nutrition.
    courant = etatN({ repas: [BARRES], calories: 286, proteines: 16 });
    verdict(
      "V9A bis · sans signal, le Guide resterait sur la journée d’avant",
      (await etatNutrition("u1", lire))?.calories === 0,
      "c’est EXACTEMENT le défaut du 2026-09-09, reproduit ici",
    );
    invaliderNutrition();                                  // ce que fait EVT_NUTRITION
    verdict(
      "V9A bis · après un repas noté, le message suivant voit les 286 kcal",
      (await etatNutrition("u1", lire))?.calories === 286,
      "le Guide ne peut plus dire « aucun repas » quand le journal en contient un",
    );
    const avant = lectures;
    await etatNutrition("u2", lire);
    verdict(
      "V9A bis · le cache est nominatif : changer de compte relit",
      lectures === avant + 1,
      "un journal alimentaire ne se partage pas entre deux comptes",
    );
    invaliderNutrition();

    verdict(
      "V9A bis · le cache est court par lui-même",
      TTL_NUTRITION_MS > 0 && TTL_NUTRITION_MS <= 60_000,
      TTL_NUTRITION_MS / 1000 + " s, et `EVT_NUTRITION` le vide avant l’heure",
    );
  }

  /* ── 3. LES CONTRÔLES DE SOURCE ─────────────────────────────────── */
  {
    const lireF = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
    const net = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    const NUT = net(lireF("src/lib/guideNutrition.ts"));
    const CTX = net(lireF("src/context/AssistantContext.tsx"));
    const ECRAN = net(lireF("src/components/NutritionTab.tsx"));
    const ROUTE = net(lireF("src/app/api/chat/route.ts"));
    const ROUTEUR = lireF("src/lib/assistantRouter.ts");

    // Une écriture du journal = un signal. C'est la propriété qui empêche
    // le défaut de revenir par un chemin qu'on aurait oublié.
    const ecritures = (t: string) => (t.match(/nutrition_logs"\)[\s\S]{0,60}?\.(insert|delete)\(/g) ?? []).length;
    const signaux = (t: string) => (t.match(/signalerRepas\(\)/g) ?? []).length;

    verdict(
      "V9A bis · les six écritures de l’écran Nutrition signalent toutes",
      ecritures(ECRAN) >= 6 && signaux(ECRAN) === ecritures(ECRAN),
      ecritures(ECRAN) + " écritures, " + signaux(ECRAN) + " signaux",
    );
    verdict(
      "V9A bis · les deux cartes de repas du Guide signalent aussi",
      ecritures(CTX) >= 2 && signaux(CTX) === ecritures(CTX),
      ecritures(CTX) + " écritures, " + signaux(CTX) + " signaux",
    );
    verdict(
      "V9A bis · `guideNutrition` REGARDE : il n’écrit rien du tout",
      !/\.(insert|upsert|update|delete)\(/.test(NUT),
      "une lecture, une seule, sur le jour courant",
    );
    verdict(
      "V9A bis · la fraîcheur est branchée sur l’évènement des repas",
      NUT.includes("addEventListener(EVT_NUTRITION") && NUT.includes(EVT_NUTRITION),
      "sans ça le cache ne serait qu’un TTL, donc un état périmé de 30 s",
    );
    verdict(
      "V9A bis · le jour se lit en LOCAL, comme l’écrit l’écran Nutrition",
      NUT.includes("localDateStr()") && !/toISOString\(\)\.slice\(0, 10\)/.test(NUT),
      "en UTC, le Guide interrogeait la veille entre minuit et 2 h du matin",
    );
    verdict(
      "V9A bis · les repas notés par le Guide se datent du même jour que l’écran",
      (CTX.match(/date: localDateStr\(now\)/g) ?? []).length === 2
        && !/date: now\.toISOString\(\)/.test(CTX),
      "sinon un repas noté la nuit atterrissait la veille, invisible sur le journal",
    );
    verdict(
      "V9A bis · l’assistant relit le journal à CHAQUE message",
      /await etatNutrition\(/.test(CTX) && /repasFrais\(/.test(CTX),
      "c’est la promesse de V9A appliquée à la nutrition",
    );
    verdict(
      "V9A bis · le contexte de session est ATTENDU, plus seulement lancé",
      /await contexteCharge/.test(CTX) && !/void ensureContext\(\)/.test(CTX),
      "le premier message ne part plus avec un profil et un journal encore nuls",
    );
    verdict(
      "V9A bis · une seule autorité sur les repas du jour, en deux branches",
      ROUTE.split("Repas du jour").length - 1 === 2
        && ROUTE.split("m.name").length - 1 === 1,
      "« présent » et « absent » sont les deux branches de la MÊME ligne, jamais un second bloc",
    );
    verdict(
      "V9A bis · l’aiguilleur reste aveugle à la nutrition aussi",
      !/guideNutrition|etatNutrition|repasFrais/.test(ROUTEUR),
      "son prompt ne bouge pas d’un caractère",
    );
  }
}

/* ════════════════════════════════════════════════════════════════════
   V9A ter · UN REPAS SUPPRIMÉ DISPARAÎT DE PARTOUT (2026-09-09)

   Défaut réel, trouvé par Louis juste après V9A bis : on ajoute un repas,
   le Guide le voit, on le supprime depuis Nutrition, l'écran ne le montre
   plus, et le Guide continue de le citer en boucle sans recharger la page.

   L'ajout était donc devenu frais, la suppression non. Deux survivants,
   tous deux structurels : `nutritionWeek`, jamais rafraîchie, qui comptait
   encore la journée supprimée ; et surtout le PROMPT, qui n'écrivait la
   ligne « Repas du jour » que s'il y avait un repas, donc laissait une
   journée vidée sans aucune trace. Une absence de ligne est une absence
   d'information, jamais une information d'absence : privé de tout fait sur
   sa journée, le coach retombait sur sa propre réponse d'avant.

   ⚠️ CE BLOC TIENT LES DEUX MOITIÉS : le payload nutritionnel du coach,
   assemblé exactement comme `sendMessage`, et la source qui prouve que le
   vrai assemblage remplace bien les quatre représentations.
   ════════════════════════════════════════════════════════════════════ */
{
  const JOUR = "2026-09-09";
  const HIER = "2026-09-08";
  const etatN = (over: Partial<EtatNutrition> = {}): EtatNutrition => ({
    jour: JOUR, repas: [], calories: 0, proteines: 0, ...over,
  });
  const BARRES = {
    mealType: "gouter", name: "Barres protéinées maison chocolat-cacahuète",
    calories: 286, proteins: 16, time: "16:35", description: null,
  };
  const OEUFS = {
    mealType: "petit_dejeuner", name: "Deux œufs au plat",
    calories: 160, proteins: 13, time: "08:10", description: null,
  };

  type Session = { calories: number; mealsDetail: RepasDetail[]; nutritionWeek: JourNutrition[] };

  /* Le même assemblage que `sendMessage`. Les contrôles de SOURCE plus bas
     vérifient que le vrai code fait bien ces quatre remplacements. */
  const payload = (session: Session, nut: EtatNutrition | null) => nut
    ? {
        calories: nut.calories,
        mealsDetail: repasFrais(session.mealsDetail, nut),
        nutritionWeek: semaineFraiche(session.nutritionWeek, nut),
        journalDuJourLu: true as boolean | undefined,
      }
    : {
        calories: session.calories,
        mealsDetail: session.mealsDetail,
        nutritionWeek: session.nutritionWeek,
        journalDuJourLu: undefined as boolean | undefined,
      };

  /* L'instantané de session, pris quand le repas existait encore. */
  const AVEC: Session = {
    calories: 286,
    mealsDetail: [
      { date: JOUR, mealType: "gouter", name: BARRES.name, calories: 286, proteins: 16 },
      { date: HIER, name: "Riz au lait", calories: 311 },
    ],
    nutritionWeek: [
      { date: JOUR, calories: 286, proteins: 16 },
      { date: HIER, calories: 311, proteins: 9 },
    ],
  };

  /* ── 1. LE CAS RÉEL : on supprime le seul repas du jour ─────────── */

  const apres = payload(AVEC, etatN());

  verdict(
    "V9A ter · le repas supprimé quitte le détail des repas du jour",
    apres.mealsDetail.every((m) => m.date !== JOUR) && apres.mealsDetail.some((m) => m.date === HIER),
    "les jours précédents, eux, ne bougent pas",
  );
  verdict(
    "V9A ter · il quitte AUSSI la moyenne 7 jours",
    apres.nutritionWeek.every((d) => d.date !== JOUR) && apres.nutritionWeek.some((d) => d.date === HIER),
    "c’est la représentation qui survivait : elle comptait encore la journée effacée",
  );
  verdict(
    "V9A ter · les calories du jour retombent à 0",
    apres.calories === 0,
    "et l’écran Nutrition affiche la même chose",
  );
  verdict(
    "V9A ter · PLUS AUCUNE trace du repas dans tout le payload nutrition",
    !JSON.stringify(apres).includes("Barres"),
    "c’est le contrôle qui attrapera la prochaine copie qu’on oublierait",
  );
  verdict(
    "V9A ter · et la journée vide est DÉCLARÉE, plus seulement muette",
    apres.journalDuJourLu === true,
    "sans ce drapeau, le prompt n’écrit rien et le coach retombe sur sa réponse d’avant",
  );

  const moyenne = (w: JourNutrition[]) =>
    w.length ? Math.round(w.reduce((s, d) => s + d.calories, 0) / w.length) : null;
  verdict(
    "V9A ter · la moyenne 7 jours cesse de compter le repas effacé",
    moyenne(AVEC.nutritionWeek) === 299 && moyenne(apres.nutritionWeek) === 311,
    "« 299 kcal/j en moyenne » sur une journée vidée, c’est le même mensonge en plus discret",
  );

  /* ── 2. DEUX REPAS, ON N'EN SUPPRIME QU'UN ──────────────────────── */

  const DEUX: Session = {
    calories: 446,
    mealsDetail: [
      { date: JOUR, mealType: "petit_dejeuner", name: OEUFS.name, calories: 160 },
      { date: JOUR, mealType: "gouter", name: BARRES.name, calories: 286 },
      { date: HIER, name: "Riz au lait", calories: 311 },
    ],
    nutritionWeek: [
      { date: JOUR, calories: 446, proteins: 29 },
      { date: HIER, calories: 311, proteins: 9 },
    ],
  };
  const reste = payload(DEUX, etatN({ repas: [OEUFS], calories: 160, proteines: 13 }));

  verdict(
    "V9A ter · l’autre repas reste, le supprimé disparaît",
    reste.mealsDetail.filter((m) => m.date === JOUR).length === 1
      && reste.mealsDetail.some((m) => m.name === OEUFS.name)
      && !JSON.stringify(reste).includes("Barres"),
    "une suppression ne vide pas la journée entière",
  );
  verdict(
    "V9A ter · et la moyenne suit le repas qui reste",
    reste.nutritionWeek.find((d) => d.date === JOUR)?.calories === 160,
    "446 est un total qui n’existe plus",
  );

  /* ── 3. « JOURNÉE VIDE » N'EST JAMAIS « LECTURE RATÉE » ─────────── */

  const rate = payload(AVEC, null);
  verdict(
    "V9A ter · une lecture ratée ne fabrique JAMAIS une journée vide",
    rate.calories === 286
      && rate.mealsDetail.some((m) => m.date === JOUR)
      && rate.nutritionWeek.some((d) => d.date === JOUR),
    "on ne remplace pas une donnée par une absence de donnée",
  );
  verdict(
    "V9A ter · et elle ne DÉCLARE pas la journée lue",
    rate.journalDuJourLu !== true,
    "donc le prompt n’écrit pas « aucun repas » : affirmer le vide sur un doute est le mensonge inverse",
  );
  verdict(
    "V9A ter · `[]` et `null` sont impossibles à confondre dans le payload",
    apres.journalDuJourLu === true && rate.journalDuJourLu !== true
      && apres.mealsDetail.length !== rate.mealsDetail.length,
    "`[]` = aucun repas, c’est une vérité ; `null` = je ne sais pas, on ne touche à rien",
  );
  verdict(
    "V9A ter · une lecture RÉUSSIE sur journée vide rend un état, pas `null`",
    (() => {
      const e = etatN();
      return e.repas.length === 0 && e.calories === 0 && e.jour === JOUR;
    })(),
    "c’est la forme que `lireEtatNutrition` rend quand la requête ne ramène aucune ligne",
  );

  /* ── 4. LE CACHE NE GARDE PAS UN ÉCHEC ──────────────────────────── */
  {
    let lectures = 0;
    let reponse: EtatNutrition | null = null;
    const lire = async () => { lectures++; return reponse; };

    invaliderNutrition();
    await etatNutrition("u9", lire);
    await etatNutrition("u9", lire);
    verdict(
      "V9A ter · une lecture ratée ne se met pas en cache",
      lectures === 2,
      "sinon un échec réseau figerait le contexte 30 s de plus, sans rien pour le dire",
    );
    reponse = etatN({ repas: [BARRES], calories: 286, proteines: 16 });
    verdict(
      "V9A ter · et le message suivant récupère tout seul",
      (await etatNutrition("u9", lire))?.calories === 286,
      "la récupération est immédiate, pas au bout du TTL",
    );
    invaliderNutrition();
  }

  /* ── 5. LES CONTRÔLES DE SOURCE ─────────────────────────────────── */
  {
    const lireF = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
    const net = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    const CTX = net(lireF("src/context/AssistantContext.tsx"));
    const ROUTE = net(lireF("src/app/api/chat/route.ts"));
    const NUT = net(lireF("src/lib/guideNutrition.ts"));

    verdict(
      "V9A ter · le contexte remplace les QUATRE représentations du jour",
      CTX.includes("todayDate: nut.jour")
        && CTX.includes("mealsDetail: repasFrais(")
        && CTX.includes("nutritionWeek: semaineFraiche(")
        && CTX.includes("journalDuJourLu: true"),
      "une seule oubliée, et un fait supprimé survit dans le prompt",
    );
    verdict(
      "V9A ter · la route sait ÉCRIRE l’absence de repas",
      ROUTE.includes("aucun repas enregistré aujourd"),
      "une absence de ligne n’est pas une information d’absence",
    );
    verdict(
      "V9A ter · et elle ne l’écrit QUE si la journée a vraiment été lue",
      ROUTE.includes("} else if (rich.journalDuJourLu) {"),
      "le drapeau est la seule chose qui sépare « rien » de « je ne sais pas »",
    );
    verdict(
      "V9A ter · la note nutrition d’une séance lit le journal frais",
      CTX.includes("const buildNutritionNote = useCallback(async")
        && CTX.includes("await buildNutritionNote()"),
      "elle lisait l’instantané de session : c’était le troisième survivant",
    );
    verdict(
      "V9A ter · une journée vide sort de la moyenne au lieu d’y peser 0",
      semaineFraiche([{ date: JOUR, calories: 286, proteins: 16 }], etatN()).length === 0,
      "sinon la moyenne 7 jours plongerait au lieu de perdre un jour",
    );
    verdict(
      "V9A ter · le cache d’échec est refusé dans le module, pas seulement au banc",
      NUT.includes("cache = etat ? { userId, a: Date.now(), etat } : null;"),
      "un `null` veut dire « je ne sais pas » : on réessaie, on ne le garde pas",
    );
  }
}

/* ════════════════════════════════════════════════════════════════════
   V9B · LE GUIDE DÉPLACE ET RETIRE, ET IL NE DÉTRUIT PLUS RIEN EN SILENCE

   Deux défauts prouvés, tous deux ANTÉRIEURS à cette vague et tous deux
   MUETS, ce qui est le seul point commun qui compte :

   • `plan_set` composait `{ id: null, … }` sans identité de programme.
     `poser` visait alors « la première intention non résolue » du jour,
     or `ordonner` met justement l'étape en tête : une réservation V7A
     était donc réécrite, et `lienProgramme` écrivant ses trois colonnes
     même à `null`, elle cessait d'être une réservation. Toujours là,
     toujours prévue, mais sans son étape. Le curseur ne bougeait pas, le
     héros reproposait l'étape comme libre, et personne n'était prévenu.

   • `plan_regen` libérait TOUS les jours à venir : réservations,
     suppléments et séances posées à la main partaient ensemble, alors que
     le bouton d'Entraînement ne retire que le mobilier système depuis V5.

   ⚠️ TOUT CE QUI DÉCIDE EST PUR, ET C'EST CE QUI REND LA VAGUE
   VÉRIFIABLE : quelle ligne un geste vise, ce qu'il change pour le
   programme, ce qu'il préserve. Le reste est une propriété du CHEMIN (qui
   écrit, et qui n'écrit plus), donc des contrôles de SOURCE.
   ════════════════════════════════════════════════════════════════════ */
{
  const lireV9B = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const PLAN9B = lireV9B("src/lib/planning.ts");
  const GESTE = lireV9B("src/lib/gestePlanning.ts");
  const CTX9B = lireV9B("src/context/AssistantContext.tsx");

  const ex = [{ name: "Pompes", sets: 3, reps: "12 reps", rest: 60, restAfter: 90, tip: "", benefit: "", muscles: [] }];
  const inte = (over: Partial<PlanningDay> = {}): PlanningDay => ({
    id: "i1", date: "2026-09-10", type: "Force", title: "Push",
    difficulty: "Intermédiaire", location: "salle", exerciseList: ex,
    sessionId: null, status: "planned", origine: "systeme", ...over,
  });

  /* Les natures de ligne du modèle, telles qu'elles vivent vraiment en base. */
  const RESERVATION = inte({
    id: "r1", title: "Push", origine: "utilisateur",
    programmeId: "p1", etapeId: "e-push", provenanceId: "e-push", adaptationId: "a1",
  });
  const REGENEREE = inte({ id: "g1", title: "Pull", programmeId: "p1", provenanceId: "e-pull" });
  const SUPPLEMENT = inte({ id: "s1", title: "HIIT 20/10", type: "HIIT", origine: "utilisateur" });
  /* Une séance qui ne vient d'aucune étape : catalogue, impro, séance perso,
     ou une semaine posée avant que la provenance ne s'écrive (V8). C'est
     exactement, et seulement, ce qu'un geste a le droit de réécrire. */
  const LIBRE = inte({ id: "l1", title: "Force Totale", origine: "guide" });
  const FAITE = inte({ id: "f1", title: "Bas du corps", status: "done", origine: "utilisateur" });
  const CYCLE = [
    { id: "e-push", nom: "Push" },
    { id: "e-pull", nom: "Pull" },
    { id: "e-bas", nom: "Bas du corps" },
  ];

  /* ── 1. LE DÉFAUT `plan_set` : UNE RÉSERVATION N'EST PLUS UNE CIBLE ── */

  verdict(
    "V9B · une journée qui ne porte qu'une réservation n'a AUCUNE cible remplaçable",
    cibleRemplacable([RESERVATION]) === null,
    "c'est le défaut : `poser` la visait, et elle cessait d'être une réservation",
  );
  verdict(
    "V9B · une séance qui PROVIENT d'une étape n'est pas une cible non plus",
    cibleRemplacable([REGENEREE]) === null && vientDuProgramme(REGENEREE),
    "le défaut réel du 2026-09-09 : la réécrire mettait `programme_seance_id` à null sans un mot",
  );
  verdict(
    "V9B · une séance sans aucune identité de programme, elle, reste remplaçable",
    cibleRemplacable([LIBRE])?.id === "l1" && !vientDuProgramme(LIBRE),
    "catalogue, impro, séance perso : rien à détruire, le remplacement garde son sens",
  );
  verdict(
    "V9B · avec une réservation ET un supplément, c'est le supplément qui est visé",
    cibleRemplacable([RESERVATION, SUPPLEMENT])?.id === "s1",
    "`ordonner` met l'étape en tête : c'est elle que l'ancienne règle prenait",
  );
  verdict(
    "V9B · avec une séance de programme ET une séance libre, c'est la libre",
    cibleRemplacable([REGENEREE, LIBRE])?.id === "l1",
    "on s'écarte de ce qui porte une identité, on ne renonce pas au geste",
  );
  verdict(
    "V9B · une séance FAITE n'est jamais une cible",
    cibleRemplacable([FAITE]) === null,
    "réécrire un fait pour y mettre une intention, ce serait effacer l'historique",
  );
  verdict(
    "V9B · et une journée vide non plus",
    cibleRemplacable([]) === null && cibleRemplacable(null) === null,
    "le geste devient alors un ajout, jamais un écrasement",
  );
  verdict(
    "V9B · la réservation garde ses TROIS colonnes quand on réécrit la ligne",
    (() => {
      const l = lienProgramme(RESERVATION);
      return l.programme_id === "p1" && l.programme_seance_id === "e-push" && l.etape_consommee_id === "e-push";
    })(),
    "c'est exactement ce que `plan_set` remettait à null",
  );
  verdict(
    "V9B · une séance sans lien écrit toujours ses trois `null`",
    (() => {
      const l = lienProgramme(SUPPLEMENT);
      return l.programme_id === null && l.programme_seance_id === null && l.etape_consommee_id === null;
    })(),
    "le lien s'écrit TOUJOURS, même à null : c'est la règle posée en V7A",
  );

  /* ── 2. LE DÉFAUT `plan_regen` : CE QUI EST DU MOBILIER, ET CE QUI NE L'EST PAS ── */

  verdict(
    "V9B · une séance système encore prévue EST du mobilier",
    estMobilier(REGENEREE),
    "c'est ce que « refais ma semaine » a le droit de retirer",
  );
  verdict(
    "V9B · une RÉSERVATION n'est jamais du mobilier",
    !estMobilier(RESERVATION) && !estMobilier(inte({ etapeId: "e-push", programmeId: "p1" })),
    "même écrite par le système : une étape réservée ne se retire pas au passage",
  );
  verdict(
    "V9B · un SUPPLÉMENT posé à la main ou par le Guide n'est pas du mobilier",
    !estMobilier(SUPPLEMENT) && !estMobilier(inte({ origine: "guide" })),
    "l'ancienne libération les emportait avec le reste, sans un mot",
  );
  verdict(
    "V9B · une séance FAITE n'est pas du mobilier",
    !estMobilier(FAITE),
    "un fait ne se libère pas",
  );
  verdict(
    "V9B · une origine inconnue PROTÈGE la ligne au lieu de l'exposer",
    !estMobilier(inte({ origine: null })) && !estMobilier(inte({ origine: undefined })),
    "dans le doute on protège : le mauvais échec serait d'effacer ce qu'on n'a pas compris",
  );
  verdict(
    "V9B · et la colonne `origine` est enfin RELUE",
    PLAN9B.includes("etape_consommee_id, rang, origine, created_at")
      && PLAN9B.includes("origine: (r.origine as Origine | null) ?? null,"),
    "sans elle, le Guide ne peut pas distinguer le mobilier d'une séance posée à la main",
  );

  /* ── 3. DÉSIGNER UNE LIGNE : L'IDENTITÉ D'ABORD, LE TITRE ENSUITE ── */

  const SEMAINE = [RESERVATION, REGENEREE, SUPPLEMENT, FAITE];

  verdict(
    "V9B · « déplace Push » passe par l'ÉTAPE du cycle, pas par le titre",
    (() => {
      const r = resoudreCibles(SEMAINE, { nom: "Push" }, CYCLE);
      return r.length === 1 && r[0].id === "r1";
    })(),
    "le nom est traduit en identité d'étape, puis on cherche qui la porte",
  );
  verdict(
    "V9B · une séance du catalogue nommée « Push » n'est PAS l'étape Push",
    (() => {
      const sosie = inte({ id: "x1", title: "Push", origine: "utilisateur" });
      const r = resoudreCibles([RESERVATION, sosie], { nom: "Push" }, CYCLE);
      return r.length === 1 && r[0].id === "r1";
    })(),
    "la ressemblance des titres ne désigne rien quand une identité existe",
  );
  verdict(
    "V9B · le titre reste le repli pour ce qui ne porte aucune identité",
    resoudreCibles(SEMAINE, { nom: "HIIT" }, CYCLE).map((d) => d.id).join() === "s1",
    "une séance perso ou du catalogue ne se désigne QUE par son nom",
  );
  verdict(
    "V9B · si aucune ligne ne porte l'étape, on retombe sur le titre",
    (() => {
      const sosie = inte({ id: "x1", title: "Push", origine: "utilisateur" });
      return resoudreCibles([sosie], { nom: "Push" }, CYCLE).map((d) => d.id).join() === "x1";
    })(),
    "sinon une séance visible à l'écran deviendrait introuvable pour le Guide",
  );
  verdict(
    "V9B · une séance FAITE n'est jamais désignée",
    resoudreCibles(SEMAINE, { nom: "Bas du corps" }, CYCLE).length === 0,
    "on ne déplace pas un fait, et on ne le retire pas non plus",
  );
  verdict(
    "V9B · un jour de repos n'est pas une séance à déplacer",
    resoudreCibles([inte({ id: "z1", type: "Repos", title: "Repos", exerciseList: [] })], {}, CYCLE).length === 0,
    "`hasSeance` tient la règle ici comme partout",
  );
  verdict(
    "V9B · le jour dit filtre, et le résultat est ordonné par date",
    (() => {
      const tard = inte({ id: "t1", date: "2026-09-14", title: "Pull", programmeId: "p1", provenanceId: "e-pull" });
      const tous = resoudreCibles([tard, REGENEREE], {}, CYCLE).map((d) => d.id).join();
      const cible = resoudreCibles([tard, REGENEREE], { date: "2026-09-14" }, CYCLE).map((d) => d.id).join();
      return tous === "g1,t1" && cible === "t1";
    })(),
    "« ma séance » veut dire la prochaine : le tri par date est une décision, pas un hasard",
  );
  verdict(
    "V9B · PLUSIEURS correspondances remontent toutes : c'est ce qui déclenche la question",
    resoudreCibles(
      [REGENEREE, inte({ id: "g2", date: "2026-09-12", title: "Pull", programmeId: "p1", provenanceId: "e-pull" })],
      { nom: "Pull" }, CYCLE,
    ).length === 2,
    "on demande laquelle, on n'écrit rien, et on ne repasse pas par le modèle",
  );
  verdict(
    "V9B · sans cycle lisible, on désigne par le titre et rien ne casse",
    resoudreCibles(SEMAINE, { nom: "Pull" }, null).map((d) => d.id).join() === "g1",
    "un programme illisible ne doit pas rendre le Guide muet",
  );
  verdict(
    "V9B · `etapeParNom` ne sort jamais du cycle persisté",
    etapeParNom(CYCLE, "Push")?.id === "e-push"
      && etapeParNom(CYCLE, "bas du corps")?.id === "e-bas"
      && etapeParNom(CYCLE, "Yoga") === null
      && etapeParNom(null, "Push") === null,
    "c'est la seule traduction nom vers identité de la vague, et elle est bornée",
  );

  /* ── 4. CE QU'UN DÉPLACEMENT PRÉSERVE ── */

  const deplacee: PlanningDay = { ...RESERVATION, date: "2026-09-12", status: "planned" };
  verdict(
    "V9B · déplacer une réservation garde ses trois identités de programme",
    deplacee.programmeId === "p1" && deplacee.etapeId === "e-push" && deplacee.provenanceId === "e-push",
    "elle change de jour, elle ne change pas de nature",
  );
  verdict(
    "V9B · elle garde aussi son identité de ligne et son adaptation",
    deplacee.id === "r1" && deplacee.adaptationId === "a1",
    "même `id` = un UPDATE, donc aucun doublon et aucune seconde réservation",
  );
  verdict(
    "V9B · déplacer une séance régénérée garde sa provenance",
    (() => {
      const d: PlanningDay = { ...REGENEREE, date: "2026-09-12", status: "planned" };
      const l = lienProgramme(d);
      return l.programme_seance_id === "e-pull" && l.etape_consommee_id === null;
    })(),
    "sinon l'adaptation cesserait de voir le conflit dès qu'on bouge la séance d'un jour",
  );
  verdict(
    "V9B · déplacer vers un jour occupé n'écrase rien",
    GESTE.includes('case "deplacer":') && GESTE.includes("await saveDay(userId, geste.jour, origine)")
      && PLAN9B.includes("const cible = day.id"),
    "c'est un UPDATE par identité : ce qui est posé au jour d'arrivée reste, la journée en porte deux",
  );
  verdict(
    "V9B · et la seule suppression au jour d'arrivée reste la règle repos/séance",
    /* R2 · la règle vit dans `retirerContraires`, que `poser` appelle avec
       la nature de ce qu'il écrit. */
    PLAN9B.includes('i.status === "planned" && natureDe(i) !== nature')
      && PLAN9B.includes("await retirerContraires(userId, jour, ecrit.id ?? null, natureDe(day));"),
    "elle ne touche jamais une intention RÉSOLUE (V9C : faite OU sautée), ni une séance de même nature",
  );

  /* ── 5. CE QUE LE GESTE ANNONCE, AVANT LE CLIC ── */

  verdict(
    "V9B · déplacer une réservation le DIT",
    consequenceDeplacement(RESERVATION).includes("séance de programme")
      && consequenceDeplacement(REGENEREE).includes("ne change pas"),
    "la conséquence se déduit de la ligne, jamais du modèle",
  );
  verdict(
    "V9B · retirer une réservation dit que l'étape RESTE",
    consequenceRetrait(RESERVATION).includes("tape reste dans ton programme")
      && consequenceRetrait(RESERVATION).includes("ni faite ni saut"),
    "elle n'est ni consommée ni sautée : elle sera reproposée",
  );
  verdict(
    "V9B · retirer un supplément dit que le cycle ne bouge pas",
    consequenceRetrait(SUPPLEMENT).includes("Ton cycle ne change pas"),
    "il ne réservait rien, donc il ne libère rien",
  );
  verdict(
    "V9B · poser à côté d'une réservation le DIT avant le clic",
    consequencePose(null, RESERVATION).includes("reste réservée")
      && consequencePose(SUPPLEMENT, null).includes("ne change pas")
      && consequencePose(null, null).startsWith("Rien"),
    "c'est le contraire de `plan_set`, qui l'écrasait sans un mot",
  );
  verdict(
    "V9B · et à côté d'une séance RÉGÉNÉRÉE, le mot change avec la promesse",
    consequencePose(null, REGENEREE).includes("« Pull » reste prévue ce jour-là")
      && consequencePose(null, REGENEREE).includes("s’ajoute à côté")
      && !consequencePose(null, REGENEREE).includes("réservée"),
    "elle ne referme aucune étape : la dire « réservée » lui ferait tenir une promesse qu'elle n'a pas",
  );
  verdict(
    "V9B · la séance de programme est nommée même quand une autre ligne est remplacée",
    consequencePose(LIBRE, REGENEREE).includes("« Pull » reste prévue ce jour-là")
      && consequencePose(LIBRE, RESERVATION).includes("« Push » reste réservée ce jour-là"),
    "un jour peut porter les deux : ce qui reste doit se lire, pas seulement ce qui change",
  );
  verdict(
    "V9B · la semaine régénérée NOMME les jours qu'elle garde",
    consequenceSemaine([]).includes("posées automatiquement")
      && consequenceSemaine(["jeudi"]).includes("jeudi ne bouge pas")
      && consequenceSemaine(["jeudi", "vendredi"]).includes("jeudi et vendredi ne bougent pas"),
    "« refais ma semaine » ne veut pas dire « efface tout ce qui était prévu »",
  );

  /* ── 6. LES CONTRÔLES DE SOURCE : DES PROPRIÉTÉS DU CHEMIN ── */

  verdict(
    "V9B · `poser` passe par la règle unique de ciblage",
    PLAN9B.includes("cibleRemplacable(jour)?.id ?? null")
      && !PLAN9B.includes('ordonner(jour).find((i) => i.status !== "done")?.id'),
    "une seconde règle écrite ailleurs annoncerait autre chose que ce qui s'écrit",
  );
  verdict(
    "V9B · une mise à jour qui ne touche AUCUNE ligne échoue au lieu de se taire",
    PLAN9B.includes("if (!data || data.length === 0) throw new Error"),
    "le Guide déclare son identité à l'affichage et l'écrit au clic : entre les deux, elle peut disparaître",
  );
  verdict(
    "V9B · et une écriture ne réécrit jamais une séance FAITE",
    /\.update\(dayToRow\([\s\S]{0,900}?\.neq\(sc\.colStatut, sc\.versBase\.done\)[\s\S]{0,300}?\.select\("id"\)/.test(PLAN9B),
    "`retirerIntention` portait ce filtre depuis V8, `poser` ne l'avait pas",
  );
  verdict(
    "V9B · la libération du Guide ne vise QUE le mobilier",
    PLAN9B.includes('.eq("origine", "systeme")')
      && PLAN9B.includes('.is("etape_consommee_id", null)'),
    "les trois conditions d'`estMobilier`, appliquées en base et pas sur ce que l'écran a lu",
  );
  verdict(
    "V9B · `confirmPlan` n'écrit plus rien lui-même",
    CTX9B.includes("await appliquerGeste(user.id, pendingPlan.geste")
      && !CTX9B.includes("await libererJours(")
      && !/for \(const w of pendingPlan\.writes\)/.test(CTX9B),
    "il décidait de la portée d'une suppression : c'était le second moteur de planning",
  );
  verdict(
    "V9B · plus aucune libération à la journée entière depuis le Guide",
    !CTX9B.includes("libererJours"),
    "elle emportait réservations et suppléments, et la carte n'en disait rien",
  );
  verdict(
    "V9B · l'autorité d'application ne fait que ROUTER",
    GESTE.includes("await saveDay(") && GESTE.includes("await ajouterIntention(")
      && GESTE.includes("await retirerIntention(") && GESTE.includes("await libererMobilier(")
      && !GESTE.includes(".from("),
    "aucune requête à elle : ajouter un geste en V9C ne doit pas rouvrir un moteur ici",
  );
  verdict(
    "V9B · le retrait passe UNIQUEMENT par `retirerIntention`, et n'écrit aucun statut",
    GESTE.includes("await retirerIntention(userId, geste.intentionId)")
      && !GESTE.includes('"passee"') && !GESTE.includes('"skipped"') && !GESTE.includes('"done"'),
    "écrire un statut dirait qu'une séance a été écartée alors qu'elle n'a jamais eu lieu",
  );
  verdict(
    "V9B · préparer une carte n'écrit RIEN",
    (() => {
      const bloc = (CTX9B.match(/const preparerSurCible = useCallback\(async \([\s\S]*?\n  \}, \[idPlanning\]\);/) ?? [""])[0];
      return bloc.length > 400 && !/appliquerGeste\(|\.insert\(|\.update\(|\.delete\(|saveDay\(|retirerIntention\(/.test(bloc);
    })(),
    "aucune écriture sans clic : c'est le bouton violet qui écrit",
  );
  verdict(
    "V9B · le Guide DÉCLARE l'identité qu'il vise, il ne la laisse plus deviner",
    CTX9B.includes("const cible = cibleRemplacable(jourVise)")
      && CTX9B.includes("id: cible?.id ?? null")
      && CTX9B.includes('geste: cible ? { type: "remplacer", jour: day } : { type: "ajouter", jour: day }'),
    "sans `id`, la base choisissait, et elle choisissait justement la réservation",
  );
  verdict(
    "V9B · la régénération ne libère que les jours qu'elle a le droit de toucher",
    CTX9B.includes("const garde = (d: string) => (existing[d] ?? []).some((i) => !estMobilier(i))")
      && CTX9B.includes('geste: { type: "semaine", poser: writes, liberer: modifiables }'),
    "un jour qui porte autre chose que du mobilier n'est ni libéré ni réécrit",
  );
  verdict(
    "V9B · une ambiguïté se lève par un IDENTIFIANT, jamais en renvoyant la phrase au modèle",
    CTX9B.includes('genre: "cible"') && CTX9B.includes("void lireIntention(compte, trouve.id)"),
    "renvoyer « jeudi 10 » à l'aiguilleur rouvrirait l'ambiguïté qu'on vient de lever",
  );
  verdict(
    "V9B · changer le jour d'une carte relit la journée d'arrivée",
    CTX9B.includes("void lireJour(compte, ymd).then")
      && CTX9B.includes("recalerCarte(prev, ymd, cibleRemplacable(jour)"),
    "sinon la carte annonce un jour et l'écriture en vise un autre",
  );
  verdict(
    "V9B · l'aiguilleur a gagné `plan_retirer`",
    ASSISTANT_TOOLS.some((t) => t.function.name === "plan_retirer"),
    "V9B donnait enfin un appelant à `retirerIntention`, écrite en V8 et jamais appelée",
  );
  verdict(
    "V9B · le jour visé n'est plus lu par la seule réservation",
    CTX9B.includes("jourVise.find(vientDuProgramme)")
      && !CTX9B.includes("jourVise.find(reserveUneEtape)"),
    "une séance régénérée porte une identité elle aussi : la carte doit la nommer",
  );
  verdict(
    "V9B · le bouton dit AJOUTER quand quelque chose reste sur le jour",
    CTX9B.includes('return gardee ? "Ajouter" : "Programmer";')
      && CTX9B.includes("verbePose(gardee)"),
    "« Programmer vendredi » sur un jour occupé ne dit pas ce qui se passe",
  );

  /* ── 7. LE CAS RÉEL DU 2026-09-09, REJOUÉ TEL QUEL ──
     Vendredi 11 septembre portait « Haut du corps », écrite par le Guide
     avec sa provenance (étape 4 du cycle) mais SANS réservation. Louis a
     demandé une séance jambes pour ce jour-là ; la carte a proposé « à la
     place de Haut du corps », avec « Remplacer vendredi » en bouton et
     « ta progression de programme ne change pas » en conséquence. Trois
     affirmations, dont la dernière était fausse : la réécriture aurait mis
     `programme_id` et `programme_seance_id` à null. ── */

  const VENDREDI = inte({
    id: "02bb1440", date: "2026-09-11", title: "Haut du corps", origine: "guide",
    programmeId: "ae4c607f", provenanceId: "fa49f126", etapeId: null,
  });

  verdict(
    "V9B · cas réel · vendredi ne porte AUCUNE cible remplaçable",
    cibleRemplacable([VENDREDI]) === null,
    "c'est elle que la carte proposait de remplacer, sans jamais le dire au programme",
  );
  verdict(
    "V9B · cas réel · la ligne est bien une PROVENANCE, pas une réservation",
    !reserveUneEtape(VENDREDI) && vientDuProgramme(VENDREDI)
      && lienProgramme(VENDREDI).etape_consommee_id === null
      && lienProgramme(VENDREDI).programme_seance_id === "fa49f126",
    "la relire en base l'a montré : le filtre d'avant ne regardait que `etape_consommee_id`",
  );
  verdict(
    "V9B · cas réel · la carte annonce un AJOUT, et nomme ce qui reste",
    consequencePose(null, VENDREDI) === "« Haut du corps » reste prévue ce jour-là : celle-ci s’ajoute à côté.",
    "la phrase attendue par Louis, composée par le code et jamais par le modèle",
  );
  verdict(
    "V9B · cas réel · réécrire la ligne aurait effacé son lien au programme",
    (() => {
      const remplacee: PlanningDay = { ...VENDREDI, title: "Jambes Boost", programmeId: null, provenanceId: null, etapeId: null };
      const l = lienProgramme(remplacee);
      return l.programme_id === null && l.programme_seance_id === null;
    })(),
    "`lienProgramme` écrit ses trois colonnes MÊME à null : c'est ce qui rendait la destruction muette",
  );
  verdict(
    "V9B · cas réel · et l'adaptation aurait cessé de voir le conflit",
    (() => {
      const source = (d: PlanningDay) => d.etapeId ?? d.provenanceId ?? null;
      const remplacee: PlanningDay = { ...VENDREDI, programmeId: null, provenanceId: null };
      return source(VENDREDI) === "fa49f126" && source(remplacee) === null;
    })(),
    "`reservationsEnConflit` lit `etapeId ?? provenanceId` depuis V8 : la provenance n'est pas décorative",
  );

  verdict(
    "V9B · `plan_move` comprend enfin CE QU'ON déplace",
    (() => {
      const move = ASSISTANT_TOOLS.find((t) => t.function.name === "plan_move");
      const ret = ASSISTANT_TOOLS.find((t) => t.function.name === "plan_retirer");
      return !!move && "quoi" in move.function.parameters.properties
        && !!ret && "quoi" in ret.function.parameters.properties
        && !move.function.parameters.required && !ret.function.parameters.required;
    })(),
    "« mets Bas du corps à vendredi » nomme la séance, et le jour cesse d'être obligatoire",
  );
}

/* ════════════════════════════════════════════════════════════════════
   V9C · SUBSTITUER, SAUTER, AJOUTER — TROIS GESTES QU'ON NE PEUT PAS
   CONFONDRE.

   Ils se ressemblent à l'écran (même coquille de carte, même bouton
   violet) et ils ne font pas du tout la même chose au cycle :

     · SUBSTITUER referme l'étape, mais seulement quand la séance de
       remplacement aura été faite. Le clic n'avance rien.
     · SAUTER la referme TOUT DE SUITE et sans séance : aucun workout,
       aucune EXP, aucune mission, aucune journée validée.
     · AJOUTER n'y touche jamais, ni avant ni après.

   ⚠️ ET C'EST `lienProgramme` QUI RENDAIT LA SUBSTITUTION IMPOSSIBLE À
   REPRÉSENTER. Il écrivait `source = d.etapeId ?? d.provenanceId` : dès
   qu'une étape était refermée, la provenance valait cette étape, quoi
   que l'appelant ait déclaré. Refermer Pull avec un contenu venu
   d'ailleurs n'avait donc aucune forme en base. La déduction tombe, et
   les gestes qui voulaient les deux les déclarent tous les deux.

   Tout ce qui décide reste pur : quelle étape un geste a le droit de
   viser, ce qu'il écrit, ce qu'il change au curseur. Le reste est une
   propriété du CHEMIN (qui écrit, et qui n'écrit pas), donc des
   contrôles de SOURCE.
   ════════════════════════════════════════════════════════════════════ */
{
  const lire9C = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const PLAN9C = lire9C("src/lib/planning.ts");
  const PROG9C = lire9C("src/lib/programme.ts");
  const GESTE9C = lire9C("src/lib/gestePlanning.ts");
  const CIBLE9C = lire9C("src/lib/etapeCiblee.ts");
  const CTX9C = lire9C("src/context/AssistantContext.tsx");
  const JOURNEE9C = lire9C("src/lib/journee.ts");

  const ex9c = [{ name: "Pompes", sets: 3, reps: "12 reps", rest: 60, restAfter: 90, tip: "", benefit: "", muscles: [] }];
  const li = (over: Partial<PlanningDay> = {}): PlanningDay => ({
    id: "x1", date: "2026-09-14", type: "Force", title: "Pull",
    difficulty: "Intermédiaire", location: "salle", exerciseList: ex9c,
    sessionId: null, status: "planned", origine: "utilisateur", ...over,
  });

  /* Le cycle de référence des trois gestes, avec ses positions : c'est
     par elles que le curseur se dérive, jamais par les noms. */
  const CY = [
    { id: "e-push", nom: "Push", position: 1 },
    { id: "e-pull", nom: "Pull", position: 2 },
    { id: "e-bas", nom: "Bas du corps", position: 3 },
  ];
  const T9C = "2026-09-14T10:00:00.000Z";

  /* ── 1. `lienProgramme` NE DÉDUIT PLUS RIEN ─────────────────────────
     C'était le seul endroit du TypeScript qui empêchait une
     substitution : la moitié de la vague tient dans ces six lignes. ── */

  verdict(
    "V9C · lienProgramme · refermer une étape n'invente plus sa provenance",
    (() => {
      const l = lienProgramme({ programmeId: "p1", etapeId: "e-pull", provenanceId: null });
      return l.programme_id === "p1" && l.etape_consommee_id === "e-pull" && l.programme_seance_id === null;
    })(),
    "une substitution referme Pull avec un contenu venu d'ailleurs : la provenance DOIT pouvoir rester nulle",
  );
  verdict(
    "V9C · lienProgramme · un geste qui veut les deux les déclare tous les deux",
    (() => {
      const l = lienProgramme({ programmeId: "p1", etapeId: "e-pull", provenanceId: "e-pull" });
      return l.programme_seance_id === "e-pull" && l.etape_consommee_id === "e-pull";
    })(),
    "réserver la prochaine étape (V7A) : le contenu vient bien de l'étape, alors on l'écrit",
  );
  verdict(
    "V9C · lienProgramme · provenir n'est toujours pas réserver",
    (() => {
      const l = lienProgramme({ programmeId: "p1", etapeId: null, provenanceId: "e-pull" });
      return l.programme_seance_id === "e-pull" && l.etape_consommee_id === null;
    })(),
    "une semaine régénérée dit d'où venait son contenu, elle ne referme rien (V8)",
  );
  verdict(
    "V9C · lienProgramme · sans programme, les trois colonnes sont nulles",
    (() => {
      const l = lienProgramme({ programmeId: null, etapeId: "e-pull", provenanceId: "e-pull" });
      return l.programme_id === null && l.programme_seance_id === null && l.etape_consommee_id === null;
    })(),
    "les FK sont COMPOSITES : une étape sans son programme serait refusée par la base",
  );
  verdict(
    "V9C · lienProgramme · les trois colonnes s'écrivent TOUJOURS, même à null",
    ["programme_id", "programme_seance_id", "etape_consommee_id"]
      .every((c) => c in lienProgramme({ programmeId: null, etapeId: null, provenanceId: null })),
    "les omettre dans un `update` les laisserait en place : c'est ce qui rendait les destructions muettes",
  );
  verdict(
    "V9C · lienProgramme · la déduction a bien disparu du source",
    (() => {
      const corps = /export function lienProgramme[\s\S]*?\n}/.exec(PLAN9C)?.[0] ?? "";
      return corps.includes("const provenance = prog ? d.provenanceId ?? null : null;")
        && corps.includes("const consommee = prog ? d.etapeId ?? null : null;")
        && !corps.includes("d.etapeId ?? d.provenanceId");
    })(),
    "témoin de la vague : la remettre rendrait la substitution à nouveau impossible à écrire",
  );

  /* ── 2. LES ANCIENS APPELANTS N'ONT PAS CHANGÉ DE COMPORTEMENT ──
     Une déduction qui tombe, ce sont autant d'appelants qui perdent
     silencieusement une colonne. On les vérifie un par un. ── */

  verdict(
    "V9C · V7A · réserver une étape écrit toujours ses TROIS colonnes",
    (() => {
      const r = intentionDeLEtape({
        date: "2026-09-16", programmeId: "p1", etape: { id: "e-pull", nom: "Pull" },
        difficulty: "Intermédiaire", location: "salle", exerciseList: ex9c,
      });
      const l = lienProgramme(r);
      return r.provenanceId === "e-pull" && r.etapeId === "e-pull"
        && l.programme_id === "p1" && l.programme_seance_id === "e-pull" && l.etape_consommee_id === "e-pull";
    })(),
    "elle les obtenait par effet de bord ; elle les DÉCLARE, et le comportement en base est identique",
  );
  verdict(
    "V9C · V7A · la déclaration est bien dans le source, pas dans un hasard",
    JOURNEE9C.includes("provenanceId: input.etape.id"),
    "c'est la contrepartie exacte de la déduction retirée",
  );
  verdict(
    "V9C · V8 · une semaine régénérée porte toujours sa provenance et rien d'autre",
    (() => {
      /* Les noms du cycle sont ceux du split, sinon la provenance ne se
         résout sur rien : c'est `cycleDeReference` qui les donne, dans les
         deux chemins du produit. */
      const cyc: CycleSemaine = {
        programmeId: "p1",
        etapes: cycleDeReference(4).map((nom, i) => ({ id: "e" + i, nom })),
        masquees: [],
      };
      const jours = previewWeek({ ctx: "salle", sessions: 4, goals: [], level: null, variant: 0, seed: "u" }, weekDates(), cyc)
        .filter((d) => !!d.provenanceId);
      return jours.length > 0 && jours.every((d) => !d.etapeId && lienProgramme(d).etape_consommee_id === null);
    })(),
    "le correctif du 2026-09-08 tient : elle PROVIENT d'une étape, elle n'en RÉSERVE aucune",
  );
  verdict(
    "V9C · V9B · une provenance reste protégée, une séance libre reste remplaçable",
    cibleRemplacable([li({ id: "g1", programmeId: "p1", provenanceId: "e-pull" })]) === null
      && cibleRemplacable([li({ id: "l1", title: "Force Totale" })])?.id === "l1",
    "la règle de ciblage de V9B n'a pas bougé d'un mot",
  );

  /* ── 3. `verdictEtape` : CE QU'UN GESTE DE CYCLE A LE DROIT DE VISER ──
     L'ordre des questions EST la règle : « déjà refermée » d'abord (c'est
     le garde-fou du double saut, et il doit se reconnaître à son
     message), puis « masquée », puis « pas la prochaine ». ── */

  const V = (etape: { id: string; position: number } | null, compatible: string | null, masquee: boolean, pos: number | null) =>
    verdictEtape({ etape, compatible: compatible ? { id: compatible } : null, masquee, positionConsommee: pos });

  verdict(
    "V9C · viser · un nom qui ne désigne aucune étape est refusé",
    V(null, "e-pull", false, null).ok === false
      && (V(null, "e-pull", false, null) as { refus: string }).refus === "introuvable",
    "le titre désigne, il n'identifie jamais : la règle de V9B vaut aussi ici",
  );
  verdict(
    "V9C · viser · la prochaine étape compatible est acceptée",
    V({ id: "e-pull", position: 2 }, "e-pull", false, 1).ok === true,
    "Push refermée, Pull proposée : c'est elle et elle seule",
  );
  verdict(
    "V9C · viser · une étape plus loin dans le cycle est refusée",
    (V({ id: "e-bas", position: 3 }, "e-pull", false, 1) as { refus: string }).refus === "pas_la_prochaine",
    "décision 2 de V9 : sauter plus loin ferait avancer le curseur de plusieurs crans d'un coup",
  );
  verdict(
    "V9C · viser · une étape masquée par une adaptation est refusée EN TANT QUE TELLE",
    (V({ id: "e-push", position: 1 }, "e-pull", true, null) as { refus: string }).refus === "masquee",
    "l'adaptation se gère dans son écran, pas en la contournant depuis la conversation",
  );
  verdict(
    "V9C · viser · le DOUBLE SAUT est refusé, et il dit pourquoi",
    (V({ id: "e-pull", position: 2 }, "e-bas", false, 2) as { refus: string }).refus === "deja_resolue",
    "la base ne peut pas l'attraper : `uniq_intention_par_etape` ne couvre que les intentions PRÉVUES",
  );
  verdict(
    "V9C · viser · une étape déjà FAITE est refusée par le même chemin",
    (V({ id: "e-push", position: 1 }, "e-pull", false, 1) as { refus: string }).refus === "deja_resolue",
    "faite ou sautée, elle est refermée : le curseur est posé dessus",
  );
  verdict(
    "V9C · viser · tout le cycle masqué ne laisse rien viser",
    (V({ id: "e-pull", position: 2 }, null, false, null) as { refus: string }).refus === "pas_la_prochaine",
    "aucune étape compatible : on ne substitue ni ne saute quelque chose qui n'est pas proposé",
  );
  verdict(
    "V9C · viser · « déjà refermée » passe AVANT « masquée » et « pas la prochaine »",
    (V({ id: "e-pull", position: 2 }, "e-bas", true, 2) as { refus: string }).refus === "deja_resolue",
    "quand les trois sont vrais, c'est le message le plus utile qui sort",
  );

  /* ── 4. SUBSTITUER ──────────────────────────────────────────────────
     Ce que la ligne porte, et surtout QUAND le cycle avance. ── */

  /* La ligne telle que `preparerSubstitution` la compose : elle reprend
     la réservation existante, elle referme Pull, et son contenu vient
     d'ailleurs. */
  const SUBST = li({
    id: "r-pull", title: "HIIT 20/10", type: "HIIT",
    programmeId: "p1", etapeId: "e-pull", provenanceId: null, adaptationId: "a1",
  });

  verdict(
    "V9C · substituer · la ligne referme l'étape SANS prétendre en venir",
    (() => {
      const l = lienProgramme(SUBST);
      return l.etape_consommee_id === "e-pull" && l.programme_seance_id === null && l.programme_id === "p1";
    })(),
    "c'est la forme que `lienProgramme` refusait d'écrire avant cette vague",
  );
  verdict(
    "V9C · substituer · elle REPREND la réservation, elle n'en crée pas une seconde",
    SUBST.id === "r-pull" && CTX9C.includes("id: reservation?.id ?? depuis?.ligne.id ?? null"),
    "`uniq_intention_par_etape` refuserait la deuxième intention prévue portant la même étape ; et à défaut de réservation c'est la ligne du jour qui est réécrite, jamais une seconde (V9C ter)",
  );
  verdict(
    "V9C · substituer · le cycle NE BOUGE PAS à la confirmation",
    positionRefermee([{ etapeId: "e-pull", resolue: false, consommeeLe: null }], CY) === null,
    "la ligne naît « prévue » : refermer l'étape au clic créditerait une séance que personne n'a faite",
  );
  verdict(
    "V9C · substituer · le cycle avance quand la séance est TERMINÉE",
    (() => {
      const pos = positionRefermee([{ etapeId: "e-pull", resolue: true, consommeeLe: T9C }], CY);
      return pos === 2 && etapeSuivante(CY, pos, POSITION_INITIALE)?.id === "e-bas";
    })(),
    "et c'est l'autorité de fin de séance (V7A) qui le fait, pas la carte",
  );
  verdict(
    "V9C · substituer · aucune SECONDE intention sur la même étape",
    !CTX9C.includes("ajouterIntention(user.id, jour")
      && GESTE9C.includes("if (geste.jour.id) await saveDay(userId, geste.jour, origine);"),
    "la réservation reprise se MODIFIE, elle ne se double pas",
  );
  verdict(
    "V9C · substituer · la carte nomme l'étape et ce qu'elle devient",
    consequenceSubstitution("Pull", "Bas du corps")
      === "« Pull » ne sera pas faite : ta prochaine étape deviendra « Bas du corps », une fois cette séance terminée.",
    "la conséquence vient du CODE : le coach n'a plus d'outils et ne voit pas ce qu'on écrit",
  );
  verdict(
    "V9C · substituer · sans étape suivante connue, elle ne l'invente pas",
    consequenceSubstitution("Pull", null).includes("ton cycle avancera")
      && !consequenceSubstitution("Pull", null).includes("«  »"),
    "un cycle entièrement masqué ne doit pas produire une phrase à trou",
  );
  verdict(
    "V9C · substituer · le contenu ne vient JAMAIS d'une autre étape du cycle",
    CTX9C.includes("custom_sessions") && CTX9C.includes("resolveSessionId")
      && !/contenuSubstitution[\s\S]{0,2600}programme_seances/.test(CTX9C),
    "décision 5 de V9 : catalogue, bibliothèque, séance perso — et rien d'autre",
  );

  /* ── 5. SAUTER ──────────────────────────────────────────────────────
     Le geste qui referme sans séance. Tout l'enjeu est dans ce qu'il
     N'ÉCRIT PAS. ── */

  verdict(
    "V9C · sauter · le cycle avance IMMÉDIATEMENT",
    (() => {
      const pos = positionRefermee([{ etapeId: "e-pull", resolue: true, consommeeLe: T9C }], CY);
      return pos === 2 && etapeSuivante(CY, pos, POSITION_INITIALE)?.id === "e-bas";
    })(),
    "`positionConsommee` filtre déjà [faite, passee] depuis V6 : la base était prête",
  );
  verdict(
    "V9C · sauter · la ligne est `passee` et porte `consommee_le`",
    PROG9C.includes("[sc.colStatut]: sc.versBase.skipped")
      && /sauterEtape[\s\S]*consommee_le: maintenant/.test(PROG9C),
    "l'invariant V6 : `consommee_le` non nul si ET SEULEMENT SI l'intention est résolue",
  );
  verdict(
    "V9C · sauter · AUCUNE séance enregistrée",
    !/export async function sauterEtape[\s\S]*?\n}/.exec(PROG9C)?.[0].includes("workout_sessions"),
    "un saut qui écrirait un workout paierait quelqu'un pour ne pas s'entraîner",
  );
  verdict(
    "V9C · sauter · AUCUN gain secondaire",
    (() => {
      const bloc = /export async function sauterEtape[\s\S]*?\n}/.exec(PROG9C)?.[0] ?? "";
      return !/aura|mission|daily_stats|serie|crediter/i.test(bloc);
    })(),
    "ni EXP, ni mission, ni journée validée, ni série : c'est la liste qui définit le geste",
  );
  verdict(
    "V9C · sauter · la réservation existante est REPRISE",
    PROG9C.includes("if (reservationId)") && /sauterEtape[\s\S]*\.eq\("id", reservationId\)/.test(PROG9C),
    "sinon le journal porterait deux fermetures de la même étape, et la base l'accepterait",
  );
  verdict(
    "V9C · sauter · la reprise ne réécrit jamais un fait",
    /sauterEtape[\s\S]*\.eq\(sc\.colStatut, sc\.versBase\.planned\)/.test(PROG9C),
    "si la séance a été terminée entre la carte et le clic, zéro ligne touchée",
  );
  verdict(
    "V9C · sauter · les deux branches écrivent la MÊME chose",
    (() => {
      const bloc = /export async function sauterEtape[\s\S]*?\n}/.exec(PROG9C)?.[0] ?? "";
      return bloc.includes("programme_seance_id: null,") && (bloc.match(/programme_seance_id: null,/g) ?? []).length === 2;
    })(),
    "un saut ne produit aucun contenu : rien ne « vient » de l'étape, avec ou sans réservation",
  );
  verdict(
    "V9C · sauter · daté du jour où la décision est prise",
    (() => {
      const bloc = /export async function sauterEtape[\s\S]*?\n}/.exec(PROG9C)?.[0] ?? "";
      return (bloc.match(/date: aujourdhui,/g) ?? []).length === 2;
    })(),
    "laisser la ligne à mardi afficherait une séance « passée » un jour à venir (leçon V7A)",
  );
  verdict(
    "V9C · sauter · la carte dit ce que ça N'EST PAS",
    consequenceSaut("Pull", "Bas du corps")
      === "« Pull » sera passée, sans séance enregistrée ni EXP. Ta prochaine étape devient « Bas du corps » tout de suite.",
    "il n'y a pas d'annulation dans cette version : la carte tient lieu de garde-fou (décision 3 de V9)",
  );
  verdict(
    "V9C · sauter · une carte de saut n'a AUCUN contenu à montrer",
    CTX9C.includes("preview: null,"),
    "un saut n'est pas une séance : lui donner une liste de mouvements ferait croire qu'on va la faire",
  );

  /* ── 6. AJOUTER ─────────────────────────────────────────────────────
     Le geste qui ne touche à rien, avant comme après. ── */

  const SUPP9C = li({ id: "s9", title: "Cardio doux", type: "Cardio", programmeId: null, etapeId: null, provenanceId: null });

  verdict(
    "V9C · ajouter · un supplément ne referme jamais d'étape",
    lienProgramme(SUPP9C).etape_consommee_id === null && lienProgramme(SUPP9C).programme_id === null,
    "c'est ce qui le range après la principale et le laisse échapper à l'unicité par étape",
  );
  verdict(
    "V9C · ajouter · le cycle ne bouge pas, même une fois la séance faite",
    positionRefermee([{ etapeId: null, resolue: true, consommeeLe: T9C }], CY) === null,
    "une séance hors programme ne fait pas avancer le cycle : règle verrouillée depuis V4",
  );
  verdict(
    "V9C · ajouter · il ne passe JAMAIS par `cibleRemplacable`",
    CTX9C.includes("const cible = estAjout ? null : cibleRemplacable(jourVise);"),
    "s'ajouter, c'est s'ajouter : y compris sur une journée qui porte déjà une séance",
  );
  verdict(
    "V9C · ajouter · changer son jour ne le transforme pas en remplacement",
    CTX9C.includes("const vise = p.forcerAjout ? null : cible;"),
    "sans ce garde, `recalerCarte` rebasculait sur « remplacer » dès que la journée d'arrivée n'était pas vide",
  );
  verdict(
    "V9C · ajouter · un supplément est TOUJOURS daté",
    (() => {
      const t = ASSISTANT_TOOLS.find((x) => x.function.name === "plan_ajouter");
      return !!t && (t.function.parameters.required ?? []).includes("when");
    })(),
    "« aujourd'hui » par défaut conviendrait à `plan_set` ; pour un « en plus », ce serait choisir à la place de quelqu'un",
  );
  verdict(
    "V9C · ajouter · sans jour, on le DEMANDE, on ne reste pas muet",
    CTX9C.includes('say(voix(guideRef.current, "impasse.ajout_sans_jour"))'),
    "un `return` nu ici, c'est une demande sans réponse et sans explication",
  );
  verdict(
    "V9C · ajouter · sa conséquence dit exactement ce qu'il ne change pas",
    consequenceSupplement(null) === "Ta progression de programme ne change pas."
      && consequenceSupplement("Pull") === "« Pull » reste ta prochaine étape : celle-ci s’ajoute à côté.",
    "la carte de la brief : « En plus samedi » / « Ta progression de programme ne change pas. »",
  );

  /* ── 7. LA SECONDE SORTIE D'UNE SUBSTITUTION ────────────────────────
     Décision 1 de V9 : « autre chose que X » propose une substitution par
     DÉFAUT, jamais un saut, et la carte offre l'autre lecture en toutes
     lettres. Dans le doute, on demande. ── */

  verdict(
    "V9C · portée · le doute se pose en question, il ne se devine pas",
    CTX9C.includes('if (portee !== "a_la_place")') && CTX9C.includes('genre: "portee"'),
    "« je veux faire du cardio » ne dit pas si c'est à la place ou en plus, et les deux ne font pas la même chose",
  );
  verdict(
    "V9C · portée · la réponse ne repasse PAS par l'aiguilleur",
    CTX9C.includes("q.genre === \"portee\" && q.substitution"),
    "renvoyer « À la place » au modèle rouvrirait l'ambiguïté qu'on vient de lever (leçon V9B)",
  );
  verdict(
    "V9C · portée · « à la place » est le défaut, et c'est le premier choix",
    CHOIX_PORTEE[0] === "À la place" && CHOIX_PORTEE.length === 2,
    "décision 1 de V9, verrouillée avant le code",
  );
  verdict(
    "V9C · portée · basculer en « en plus » retire TOUTE l'identité de programme",
    CTX9C.includes("{ ...jour, id: null, programmeId: null, etapeId: null, provenanceId: null }"),
    "une ligne qui garderait `programmeId` sans étape serait un lien à moitié écrit",
  );

  /* ── 8. CONTRÔLES DE SOURCE : QUI ÉCRIT, ET QUI N'ÉCRIT PLUS ─────────
     Ce sont des propriétés du CHEMIN, donc exactement celles qui
     repasseraient inaperçues : elles ne cassent rien et ne se voient
     qu'en base. ── */

  verdict(
    "V9C · `programmerSeance` (ex-`confirmSeance`) n'est plus un écrivain caché",
    !CTX9C.includes("saveDay(") && CTX9C.includes("await appliquerGeste(user.id, cible ?"),
    "elle appelait l'autorité d'écriture en direct, donc elle décidait seule quelle ligne réécrire",
  );
  verdict(
    "V9C · l'autorité d'étape ne fait AUCUNE écriture",
    !/\.(insert|update|upsert|delete)\(/.test(CIBLE9C),
    "elle décide et elle lit : écrire ici, ce serait un troisième moteur de planning",
  );
  verdict(
    "V9C · l'autorité d'étape ne touche ni `programmes` ni `programme_seances`",
    !CIBLE9C.includes("programme_seances") && !/from\("programmes"\)/.test(CIBLE9C),
    "le programme de référence reste intact : un geste ne le modifie jamais",
  );
  verdict(
    "V9C · aucun geste de cycle ne modifie le programme de référence",
    !GESTE9C.includes("programme_seances") && !/from\("programmes"\)/.test(GESTE9C),
    "substituer, sauter et ajouter écrivent des INTENTIONS, jamais le cycle",
  );
  verdict(
    "V9C · aucune identité résolue par un titre dans l'autorité",
    !/\.(nom|titre|title)\s*===/.test(CIBLE9C) && CIBLE9C.includes("etapeParNom"),
    "le nom passe par la traduction unique et bornée au cycle persisté, ou il ne désigne rien",
  );
  verdict(
    "V9C · la réservation se cherche EN BASE, jamais dans la semaine chargée",
    CIBLE9C.includes("await reservationDeLOccurrence(userId,"),
    "une étape datée au-delà de la fenêtre affichée rendrait le geste intermittent (leçon V7A)",
  );
  verdict(
    "V9C · l'autorité relit, elle ne fait pas confiance au cache du Guide",
    !/from "@\/lib\/guideMoteur"/.test(CIBLE9C) && !/\betatMoteur\(/.test(CIBLE9C),
    "`etatMoteur` est mis en cache 30 s : décider une ÉCRITURE dessus rouvrirait le double-fermage",
  );
  verdict(
    "V9C · `appliquerGeste` reste un routeur : aucune requête à lui",
    !/\.from\(/.test(GESTE9C) && !GESTE9C.includes("createClient"),
    "ajouter un geste ne doit pas rouvrir un moteur de planning ici",
  );
  verdict(
    "V9C · préparer une carte n'écrit RIEN",
    (() => {
      const bloc = /const preparerSubstitution[\s\S]*?const preparerSaut[\s\S]*?\}, \[idPlanning\]\);/.exec(CTX9C)?.[0] ?? "";
      return bloc.length > 500 && !/\.(insert|update|upsert|delete)\(/.test(bloc) && !bloc.includes("appliquerGeste");
    })(),
    "aucune écriture sans clic : la règle produit ne bouge pas d'un mot",
  );
  verdict(
    "V9C · une écriture ne réécrit jamais une intention RÉSOLUE",
    /* R2 · la règle vit dans `retirerContraires`, que `poser` appelle avec
       la nature de ce qu'il écrit. */
    PLAN9C.includes('i.status === "planned" && natureDe(i) !== nature')
      && PLAN9C.includes("await retirerContraires(userId, jour, ecrit.id ?? null, natureDe(day));"),
    "le filtre disait `!== \"done\"` : poser un repos aurait supprimé un saut, donc fait RECULER le curseur",
  );
  verdict(
    "V9C · les trois gestes ont chacun leur outil",
    ["plan_ajouter", "etape_substituer", "etape_sauter"]
      .every((n) => ASSISTANT_TOOLS.some((t) => t.function.name === n)),
    "un seul outil « faire autre chose » aurait laissé le modèle arbitrer une conséquence qu'il ne voit pas",
  );
  verdict(
    "V9C · et l’adaptation, elle, n’a jamais eu de carte : c’est V9D qui ouvre l’écran",
    (() => {
      const t = ASSISTANT_TOOLS.find((x) => /adaptation/.test(x.function.name));
      return t?.function.name === "adaptation_ouvrir" && /ouvrir/i.test(t.function.description);
    })(),
    "une adaptation a une période, des axes et des conflits à résoudre un par un : c’est un écran",
  );
  verdict(
    "V9C · chaque nouvel intent a sa phrase de repli",
    ["plan_retirer", "plan_ajouter", "etape_substituer", "etape_sauter"]
      .every((i) => voixAction(null, { intent: i }) !== voixAction(null, { intent: "___inconnu___" })),
    "`plan_retirer` tombait sur `action.defaut` depuis V9B : repéré en ajoutant les trois gestes",
  );
  verdict(
    "V9C · chaque refus d'étape a sa phrase, et aucune n'est vide",
    (["impasse.etape_sans_programme", "impasse.etape_illisible", "impasse.etape_introuvable", "impasse.etape_deja_resolue",
      "impasse.etape_masquee", "impasse.etape_pas_la_prochaine", "impasse.substitution_sans_contenu",
      "impasse.ajout_sans_jour"] as CleVoix[])
      .every((c) => voix(null, c, { titre: "Pull", jour: "6 octobre", etape: "Bas du corps" }).length > 20),
    "aucune sortie muette : un geste refusé sans raison, c'est une demande sans réponse",
  );
  verdict(
    "V9C · une lecture ratée n'est jamais repliée sur une absence",
    CIBLE9C.includes('return { ok: false, refus: "illisible" };')
      && !CIBLE9C.includes('catch { return { ok: false, refus: "aucun_programme" }'),
    "« tu n'as pas de programme » à quelqu'un qui en a un, c'est la confusion `null` / `[]` de V9A ter",
  );
  verdict(
    "V9C · une réservation illisible refuse le geste au lieu de la croire absente",
    CIBLE9C.includes("réservation illisible"),
    "la croire absente ferait naître une SECONDE ligne sur la même étape : le double-fermage de V7A par un autre chemin",
  );
  verdict(
    "V9C · le refus « masquée » propose une sortie vers l'adaptation",
    voix(null, "impasse.etape_masquee", { titre: "Pull", jour: "6 octobre" }).includes("Entraînement"),
    "c'est là que ça se règle, jamais en la contournant depuis la conversation",
  );
  verdict(
    "V9C · le prompt de l'aiguilleur n'a pas bougé d'un caractère",
    (() => {
      const p = /const PROMPT = `([\s\S]*?)`;/.exec(lire9C("src/lib/assistantRouter.ts"))?.[1] ?? "";
      /* 316 caractères, nom de l'outil de secours compris, fins de ligne
         normalisées. C'est une MESURE, pas une estimation : la fiabilité
         de l'appel d'outil s'écroule avec la longueur du prompt (241 →
         6 fois sur 6, 5 371 → 1 fois sur 6). Trois outils de plus
         n'ajoutent pas un caractère ici. */
      return p.replace(/\r\n/g, "\n")
        .replace("${RIEN}", "rien_a_faire").length === 316;
    })(),
    "la fiabilité s'écroule avec la longueur : décision 7 de V9, l'aiguilleur reste aveugle et pauvre",
  );
}

/* ════════════════════════════════════════════════════════════════════
   V9C bis · UNE SÉANCE QU'ON NOMME EST CELLE-LÀ, PAS UNE QUI LUI
   RESSEMBLE.

   Cas réel, Louis, 2026-09-10 : « remplace ma séance d'aujourd'hui par
   Express 12 » a rendu une carte « Force Express Maison » de 6
   mouvements. Express 12 existe, elle en porte 5, dont un chronométré.

   ⚠️ ET LA CAUSE N'EST PAS UN MAUVAIS APPARIEMENT, C'EST L'ABSENCE
   D'APPARIEMENT : `plan_set` n'a jamais cherché à reconnaître une séance
   existante, il passe la demande à un générateur qui compose du neuf et
   invente un titre. Le nom n'est jamais devenu une identité.

   Ce que ce bloc tient : la reconnaissance (pure), la COPIE (pure, et
   c'est elle qui garantit que le contenu est bien celui de la source),
   et les propriétés du CHEMIN qu'aucune valeur ne peut prouver (qui
   génère, qui ne génère pas, qui écrit).
   ════════════════════════════════════════════════════════════════════ */
{
  const lire9D = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const CTX9D = lire9D("src/context/AssistantContext.tsx");
  const NOM9D = lire9D("src/lib/contenuNomme.ts");
  /* La table des titres et les exercices du catalogue vivent dans
     lib/exercicesCatalogue.ts depuis le 2026-10-27 (ils étaient dans le
     lecteur de séance, qui partait alors avec l'écran Entraînement). */
  const TUNNEL9D = lire9D("src/lib/exercicesCatalogue.ts");

  /* ⚠️ LA VRAIE SÉANCE, PAS UNE COPIE DE TEST. Le banc lit `express-12`
     dans le fichier du catalogue : c'est le seul moyen que « même
     contenu que la source » veuille dire quelque chose. */
  const EXPRESS = WAVE_1_EXERCISES["express-12"];

  const SRC9D: SourcesCatalogue = {
    fiches: [
      { id: "express-12", title: "Express 12", category: "fullbody", difficulty: "Débutant", access: "free" },
      { id: "reprise-douce", title: "Reprendre en douceur", category: "fullbody", difficulty: "Débutant", access: "free" },
      { id: "fullbody-inter", title: "Full Body Intermédiaire", category: "fullbody", difficulty: "Intermédiaire", access: "premium" },
      { id: "lecture-x", title: "Bien récupérer", category: "fullbody", difficulty: "Débutant", contentType: "article" },
      { id: "vide-x", title: "Séance sans contenu", category: "force", difficulty: "Débutant" },
    ],
    slugs: {
      "Express 12": "express-12",
      "Reprendre en douceur": "reprise-douce",
      "Full Body Intermédiaire": "fullbody-inter",
      /* Un alias historique : le titre a changé, l'ancien reste reconnu. */
      "Reprise en douceur": "reprise-douce",
    },
    exos: {
      "express-12": EXPRESS,
      "reprise-douce": WAVE_1_EXERCISES["reprise-douce"],
      "fullbody-inter": WAVE_1_EXERCISES["fullbody-inter"],
    },
  };

  const CAT9D = entreesCatalogue(SRC9D, false);
  const CAT9D_PREMIUM = entreesCatalogue(SRC9D, true);

  /* Une séance perso qui porte EXACTEMENT le nom d'une séance du
     catalogue : c'est le seul cas d'ambiguïté que le produit peut
     vraiment rencontrer. */
  const PERSO_EXPRESS = entreeBibliotheque({
    id: "u-1", title: "Express 12", category: "force", difficulty: "Avancé",
    exercise_list: [{ name: "Burpees", sets: 4, reps: "10 reps", rest: 45, tip: "", benefit: "", muscles: ["Cardio"] }],
  });
  const PERSO_POMPES = entreeBibliotheque({
    id: "u-2", title: "Pompes du lundi", category: "force", difficulty: "Intermédiaire",
    exercise_list: [{ name: "Pompes", sets: 3, reps: "12 reps", rest: 60, tip: "", benefit: "", muscles: ["Pectoraux"] }],
  });

  /* Comparaison champ par champ : `JSON.stringify` dépend de l'ORDRE des
     clés, or la source déclare `auto` au milieu de l'objet et la copie
     l'ajoute à la fin. Ce serait un faux échec, et surtout ça ne dirait
     rien de ce qui compte. */
  const CHAMPS9D = ["name", "sets", "reps", "rest", "restAfter", "auto", "hiit", "tip", "benefit"] as const;
  const memeExo = (a: Record<string, unknown>, b: Record<string, unknown>) =>
    CHAMPS9D.every((c) => a[c] === b[c])
    && JSON.stringify(a.muscles ?? []) === JSON.stringify(b.muscles ?? []);
  const memeListe = (a: unknown[], b: unknown[]) =>
    a.length === b.length
    && a.every((x, i) => memeExo(x as Record<string, unknown>, b[i] as Record<string, unknown>));

  const expressCat = CAT9D.find((e) => e.contenu.ref === "cat:express-12")?.contenu;

  /* ── 1. LE CAS RÉEL, REJOUÉ TEL QUEL ────────────────────────────── */

  verdict(
    "V9C bis · « Express 12 » désigne UNE séance, et sans ambiguïté",
    (() => {
      const t = candidatsParNom("Express 12", CAT9D, "exacte");
      return t.length === 1 && t[0].contenu.ref === "cat:express-12";
    })(),
    "c'est le point exact où l'identité se perdait : le nom n'était comparé à rien",
  );
  verdict(
    "V9C bis · elle porte SON titre, pas les mots de la demande",
    candidatsParNom("express 12", CAT9D, "exacte")[0]?.contenu.title === "Express 12",
    "« express 12 » écrit en minuscules dans le planning ne retrouve plus ses animations",
  );
  verdict(
    "V9C bis · elle porte SES 5 mouvements, pas 6",
    expressCat?.exerciseList.length === 5 && EXPRESS.length === 5,
    "la carte fautive en annonçait 6 : c'est le signe qu'elle avait été composée, pas reprise",
  );
  verdict(
    "V9C bis · même liste, même ORDRE, mêmes paramètres que la source",
    !!expressCat && memeListe(expressCat.exerciseList as unknown[], EXPRESS as unknown[]),
    "« utiliser exactement cette séance » n'a de sens que si rien n'est recomposé en chemin",
  );
  verdict(
    "V9C bis · son mouvement chronométré garde son chrono",
    expressCat?.exerciseList.find((e) => e.name === "Mountain climbers")?.auto === 30,
    "sans `auto`, le compte à rebours ne part plus et l'exercice attend un geste qui ne vient pas",
  );
  verdict(
    "V9C bis · sa catégorie et sa difficulté sont les VRAIES",
    expressCat?.category === "fullbody" && expressCat?.difficulty === "Débutant",
    "elle était étiquetée « Force · Intermédiaire » par défaut, faute de lire sa fiche",
  );
  verdict(
    "V9C bis · une séance du catalogue ne prétend pas venir de la bibliothèque",
    expressCat?.sessionId === null,
    "`session_id` est une clé étrangère vers `custom_sessions` : un slug y est refusé par la base (défaut V6b)",
  );

  /* ── 2. LA COPIE N'INVENTE RIEN, ET C'EST TOUT LE SUJET ─────────── */

  verdict(
    "V9C bis · copier n'ajoute pas de transition qui n'existe pas",
    copierExercices(EXPRESS).every((e) => e.restAfter === undefined),
    "aucune des 53 séances du catalogue ne déclare `restAfter` : en inventer 90 ajoute six minutes à une séance de douze",
  );
  verdict(
    "V9C bis · TÉMOIN · la normalisation d'usage, elle, aurait inventé",
    (() => {
      const n = normalizeExercises(EXPRESS as unknown[]);
      const mc = n.find((e) => e.name === "Mountain climbers") as { auto?: number } | undefined;
      return n.every((e) => e.restAfter === 90) && mc?.auto === undefined;
    })(),
    "elle COMBLE une forme inconnue, c'est son métier : passer une séance existante dedans la modifie",
  );
  verdict(
    "V9C bis · copier garde un repos nul au lieu d'en fabriquer un",
    copierExercices([{ name: "Planche, le record", sets: 1, reps: "Max", rest: 0, tip: "", benefit: "", muscles: [] }])[0].rest === 0,
    "`Number(0) || 60` rend 60 : le dernier exercice d'un défi gagnait une minute de repos que personne n'a écrite",
  );
  verdict(
    "V9C bis · copier ne garde rien qui n'ait de nom",
    copierExercices([{ name: "" }, { sets: 3 }, { name: "Squat", sets: 2, reps: "15", rest: 30, tip: "", benefit: "", muscles: [] }]).length === 1,
    "une ligne sans mouvement n'est pas un mouvement",
  );
  verdict(
    "V9C bis · copier ne renvoie pas les objets de la source",
    copierExercices(EXPRESS)[0] !== (EXPRESS as unknown[])[0],
    "une intention qui partagerait ses objets avec le catalogue le modifierait en se modifiant",
  );

  /* ── 3. DÉCRIRE N'EST PAS DÉSIGNER ──────────────────────────────── */

  verdict(
    "V9C bis · une demande DESCRIPTIVE continue de générer",
    candidatsParNom("du dos", CAT9D, "exacte").length === 0
      && candidatsParNom("une séance jambes de 30 min", CAT9D, "exacte").length === 0,
    "composer est le métier de `plan_set` : seule une demande qui EST un nom a le droit de le lui retirer",
  );
  verdict(
    "V9C bis · un geste qui DÉSIGNE reconnaît largement",
    (() => {
      const t = candidatsParNom("ma séance Pompes", [PERSO_POMPES, ...CAT9D], "large");
      return t.length === 1 && t[0].contenu.ref === "lib:u-2";
    })(),
    "« ma séance Pompes » désigne la sienne, et générer n'a jamais été une option sur ce geste",
  );
  verdict(
    "V9C bis · ce qui présente la séance n'est pas ce qui la nomme",
    clefDeNom("ma séance Express 12") === "express 12" && clefDeNom("séance") === "",
    "chercher « ma séance Pompes » tel quel dans les titres ne trouve jamais rien",
  );
  verdict(
    "V9C bis · un nom exact l'emporte sur tous les à-peu-près",
    (() => {
      const t = candidatsParNom("Express 12", [PERSO_POMPES, ...CAT9D], "large");
      return t.length === 1 && t[0].contenu.ref === "cat:express-12";
    })(),
    "sinon un titre qui en contient un autre rendrait ambigu un nom pourtant écrit mot pour mot",
  );
  verdict(
    "V9C bis · un alias historique désigne toujours la séance, sous son titre d'aujourd'hui",
    (() => {
      const t = candidatsParNom("Reprise en douceur", CAT9D, "exacte");
      return t.length === 1 && t[0].contenu.title === "Reprendre en douceur";
    })(),
    "même règle que « Refaire » : renommer une séance ne doit pas la rendre introuvable",
  );
  verdict(
    "V9C bis · un nom vide ne désigne rien",
    candidatsParNom("", CAT9D, "large").length === 0 && candidatsParNom("   ", CAT9D, "exacte").length === 0,
    "sans nom il n'y a rien à reconnaître, et surtout rien à choisir au hasard",
  );

  /* ── 4. ON NE TRANCHE PAS UNE AMBIGUÏTÉ TOUT SEUL ───────────────── */

  verdict(
    "V9C bis · deux séances du même nom rendent DEUX candidates",
    candidatsParNom("Express 12", [PERSO_EXPRESS, ...CAT9D], "exacte").length === 2,
    "l'ancien chemin faisait `.limit(1)` sur la plus récemment modifiée : il choisissait en silence",
  );
  verdict(
    "V9C bis · la sienne est proposée en premier",
    candidatsParNom("Express 12", [PERSO_EXPRESS, ...CAT9D], "exacte")[0].contenu.source === "bibliotheque",
    "quand on nomme une séance qu'on a écrite soi-même, c'est d'elle qu'on parle d'abord",
  );
  verdict(
    "V9C bis · les deux candidates se distinguent à l'écran",
    (() => {
      const t = candidatsParNom("Express 12", [PERSO_EXPRESS, ...CAT9D], "exacte");
      return libelleContenu(t[0].contenu) !== libelleContenu(t[1].contenu);
    })(),
    "une question dont les deux réponses portent le même mot ne lève aucune ambiguïté",
  );
  verdict(
    "V9C bis · une même séance ne se propose jamais deux fois",
    candidatsParNom("Reprendre en douceur", CAT9D, "large").length === 1,
    "elle porte deux titres reconnus : les compter tous les deux inventerait un choix à faire",
  );

  /* ── 5. CE QUE LE CATALOGUE NE PROPOSE PAS ──────────────────────── */

  verdict(
    "V9C bis · une séance Premium n'est pas proposable à qui ne l'a pas",
    CAT9D.every((e) => e.contenu.ref !== "cat:fullbody-inter")
      && candidatsParNom("Full Body Intermédiaire", CAT9D, "exacte").length === 0,
    "la poser depuis la conversation ouvrirait en la NOMMANT ce que le catalogue ferme à l'écran",
  );
  verdict(
    "V9C bis · et elle l'est pour qui l'a",
    CAT9D_PREMIUM.some((e) => e.contenu.ref === "cat:fullbody-inter"),
    "chez un abonné, une séance Premium est simplement une séance",
  );
  verdict(
    "V9C bis · un mini-cours ne se pose pas sur un jour",
    CAT9D_PREMIUM.every((e) => e.contenu.ref !== "cat:lecture-x"),
    "c'est une lecture : elle n'a aucun mouvement à mettre dans une intention",
  );
  verdict(
    "V9C bis · une séance sans mouvement n'est pas proposable",
    CAT9D_PREMIUM.every((e) => e.contenu.ref !== "cat:vide-x"),
    "proposer une séance vide, c'est promettre un contenu qu'on n'a pas",
  );

  /* ── 6. CE QUI EST UNE PROPRIÉTÉ DU CHEMIN ──────────────────────── */

  verdict(
    "V9C bis · SOURCE · une séance nommée est reconnue AVANT toute génération",
    (() => {
      const i = CTX9D.indexOf('resoudreContenu(baseDesc, "exacte", action)');
      const g = CTX9D.indexOf('aiFetch("/api/workout/generate"');
      return i > 0 && g > i;
    })(),
    "c'est LE défaut : « Express 12 » partait au générateur sans avoir jamais été comparé à quoi que ce soit",
  );
  verdict(
    "V9C bis · SOURCE · `plan_location` reste hors de cette reconnaissance",
    CTX9D.includes('const nomme = (action.intent === "plan_set" || estAjout)'),
    "sa description EST le titre de la séance déjà posée : la reconnaître reposerait la même au lieu de la recomposer pour le nouveau lieu",
  );
  verdict(
    "V9C bis · SOURCE · la substitution ne normalise plus le contenu qu'elle recopie",
    (() => {
      const i = CTX9D.indexOf("V9C · SUBSTITUER");
      const j = CTX9D.indexOf("V9C · SAUTER");
      return i > 0 && j > i && !CTX9D.slice(i, j).includes("normalizeExercises(");
    })(),
    "elle y perdait `auto` et y gagnait 90 secondes de transition par mouvement",
  );
  verdict(
    "V9C bis · SOURCE · poser une séance de sa bibliothèque passe par la même autorité",
    CTX9D.includes('resoudreContenu(title, "large", action)')
      && !CTX9D.includes('.ilike("title", `%${title}%`)'),
    "trois reconnaissances écrites à trois endroits donneraient trois réponses au même mot",
  );
  verdict(
    "V9C bis · SOURCE · la reconnaissance ne compose JAMAIS de séance",
    ["aiFetch(", "fetch(", "assembleSeance(", "toExercise("].every((m) => !NOM9D.includes(m)),
    "une identité choisie donne un contenu exact, ou rien : il n'y a pas de troisième issue",
  );
  verdict(
    "V9C bis · SOURCE · elle n'écrit rien",
    [".insert(", ".update(", ".upsert(", ".delete("].every((m) => !NOM9D.includes(m)),
    "reconnaître une séance est une LECTURE ; ce qui écrit, c'est le bouton violet de la carte",
  );
  verdict(
    "V9C bis · SOURCE · la source est relue au clic, jamais gardée en mémoire",
    CTX9D.includes("contenuParRef(compte, trouve.ref, premium)")
      && NOM9D.includes('.eq("id", ref.slice(4))'),
    "une question qui survit à un rechargement, c'est la leçon du « laquelle ? » de V9B",
  );
  verdict(
    "V9C bis · SOURCE · une seule table de titres de séances dans tout le produit",
    (() => {
      const n = TUNNEL9D.split("SESSION_SLUGS: Record<string, string> = {").length - 1;
      return n === 1
        && TUNNEL9D.includes("if (SESSION_SLUGS[title]) return SESSION_SLUGS[title];")
        && NOM9D.includes("exercices.SESSION_SLUGS")
        && !NOM9D.includes("express-12");
    })(),
    "en recopier une seconde, c'est garantir qu'une séance existe pour un écran et pas pour l'autre",
  );
  verdict(
    "V9C bis · SOURCE · le catalogue n'a plus qu'une adresse",
    (() => {
      const page = lire9D("src/app/progression/page.tsx");
      return page.includes("@/lib/catalogueSeances")
        && !page.includes("const workoutSessions: WorkoutSession[] = [");
    })(),
    "il vivait dans l'écran Entraînement, donc il n'existait que pour lui",
  );
}

/* ════════════════════════════════════════════════════════════════════
   V9C ter · UN REMPLACEMENT DEMANDÉ EST UN REMPLACEMENT, ET IL EXISTE
   UNE SEMAINE PROCHAINE.

   Deux cas réels, Louis, 2026-09-11.

   A · La journée portait « Haut du corps », liée au programme.
       « Remplace ma séance d'aujourd'hui par Express 12 » a rendu
       « En plus · Express 12 » et laissé les deux séances. L'objet était
       enfin le bon (V9C bis) ; la SÉMANTIQUE du geste ne l'était pas.

       ⚠️ LA CAUSE N'EST PAS LE GARDE-FOU DE V9B, C'EST CE QUI LUI
       MANQUAIT. `plan_set` ne portait aucune trace du VERBE employé :
       poser une séance sur un jour et remplacer celle qui s'y trouve
       arrivaient sous exactement la même forme, donc on s'écartait dans
       les deux cas.

   B · « Fais ma prochaine semaine » répondait « Plus de jour modifiable
       cette semaine. Redemande-moi lundi. » `plan_regen` n'avait aucun
       paramètre de période : les deux demandes visaient la semaine
       civile en cours, donc la sortie ne s'ouvrait jamais.

   Tout ce qui décide ici est PUR (quelle voie un geste prend, quelle
   semaine il vise, comment on la nomme), donc vérifiable hors ligne sur
   une app pourtant auth-gated. Le reste est une propriété du CHEMIN.
   ════════════════════════════════════════════════════════════════════ */
{
  const lire9E = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const CTX9E = lire9E("src/context/AssistantContext.tsx");
  const PLAN9E = lire9E("src/lib/planning.ts");
  const GESTE9E = lire9E("src/lib/gestePlanning.ts");

  const ex9e = [{ name: "Squat", sets: 3, reps: "12 reps", rest: 60, tip: "", benefit: "", muscles: [] }];
  const l9e = (over: Partial<PlanningDay> = {}): PlanningDay => ({
    id: "i-haut", date: "2026-09-11", type: "Force", title: "Haut du corps",
    difficulty: "Intermédiaire", location: "salle", exerciseList: ex9e,
    sessionId: null, status: "planned", origine: "systeme",
    programmeId: "p1", etapeId: null, provenanceId: "e-haut", ...over,
  });

  /* ─────────────── A · le cas réel, rejoué tel quel ─────────────── */

  /* La journée de Louis : une seule ligne, venue du programme (semaine
     régénérée), et l'étape « Haut du corps » est bien la prochaine. */
  const journeeLouis = [l9e()];

  verdict(
    "V9C ter · CAS RÉEL · la journée n'offre aucune cible remplaçable",
    cibleRemplacable(journeeLouis) === null && vientDuProgramme(journeeLouis[0]),
    "V9B bis protège la ligne : c'est juste, et c'est ce qui la transformait en supplément",
  );
  verdict(
    "V9C ter · CAS RÉEL · sans « remplace » dit, on ajoute toujours à côté",
    voieDeLaPose({
      explicite: false, cible: null, programme: journeeLouis[0],
      compatibleId: "e-haut", reservationId: null,
    }) === "ajouter",
    "le garde-fou V9B ne bouge pas d'un cran pour les demandes ordinaires",
  );
  verdict(
    "V9C ter · CAS RÉEL · « remplace ma séance d’aujourd’hui » devient une SUBSTITUTION",
    voieDeLaPose({
      explicite: true, cible: null, programme: journeeLouis[0],
      compatibleId: "e-haut", reservationId: null,
    }) === "substituer",
    "le geste demandé en toutes lettres n'est plus retourné en « En plus »",
  );

  /* ─────────────── Les cinq voies, une par une ─────────────── */

  verdict(
    "V9C ter · une cible ordinaire l'emporte, même sur un remplacement explicite",
    voieDeLaPose({
      explicite: true, cible: { id: "i-libre" }, programme: l9e(),
      compatibleId: "e-haut", reservationId: null,
    }) === "remplacer",
    "on ne touche au programme que s'il n'y a rien d'autre à réécrire",
  );
  verdict(
    "V9C ter · journée vide : on programme, rien à arbitrer",
    voieDeLaPose({ explicite: true, cible: null, programme: null, compatibleId: "e-haut", reservationId: null })
      === "ajouter",
    "pas de ligne de programme, pas de question de cycle",
  );
  verdict(
    "V9C ter · une étape qui n'est PAS la prochaine ne bascule pas",
    voieDeLaPose({
      explicite: true, cible: null, programme: l9e({ provenanceId: "e-bas" }),
      compatibleId: "e-haut", reservationId: null,
    }) === "conflit_etape",
    "sauter plus loin ferait avancer le cycle de plusieurs crans (décision 2 de V9)",
  );
  verdict(
    "V9C ter · l'étape réservée par une AUTRE ligne bloque",
    voieDeLaPose({
      explicite: true, cible: null, programme: l9e({ id: "i-haut" }),
      compatibleId: "e-haut", reservationId: "i-ailleurs",
    }) === "conflit_reservation",
    "l'écrire refermerait l'étape deux fois : uniq_intention_par_etape refuserait la seconde",
  );
  verdict(
    "V9C ter · la réservation du jour MÊME se reprend, elle ne bloque pas",
    voieDeLaPose({
      explicite: true, cible: null, programme: l9e({ id: "i-haut", etapeId: "e-haut" }),
      compatibleId: "e-haut", reservationId: "i-haut",
    }) === "substituer",
    "c'est le cas normal d'une étape déjà datée : une seule ligne, réécrite",
  );

  /* ⚠️ JAMAIS PAR LE TITRE, ET C'EST LA RÈGLE VERROUILLÉE DEPUIS V4. */
  verdict(
    "V9C ter · IDENTITÉ · une séance qui s'appelle comme l'étape n'est pas l'étape",
    voieDeLaPose({
      explicite: true, cible: null,
      programme: { id: "i-cat", etapeId: null, provenanceId: null },
      compatibleId: "e-haut", reservationId: null,
    }) === "conflit_etape"
      && voieDeLaPose({
        explicite: true, cible: { id: "i-cat" },
        programme: null, compatibleId: "e-haut", reservationId: null,
      }) === "remplacer",
    "une séance du catalogue intitulée « Haut du corps » reste une séance du catalogue",
  );
  verdict(
    "V9C ter · IDENTITÉ · sans prochaine étape connue, on n'invente pas",
    voieDeLaPose({
      explicite: true, cible: null, programme: l9e(), compatibleId: null, reservationId: null,
    }) === "conflit_etape",
    "une lecture qui n'a rien rendu n'autorise aucune écriture de cycle",
  );

  /* `etapeLiee` : une seule définition du lien au programme, et l'ordre
     des deux colonnes est la règle. */
  verdict(
    "V9C ter · etapeLiee · la fermeture l'emporte sur la provenance",
    etapeLiee({ etapeId: "e-pull", provenanceId: "e-haut" }) === "e-pull"
      && etapeLiee({ etapeId: null, provenanceId: "e-haut" }) === "e-haut"
      && etapeLiee({ etapeId: null, provenanceId: null }) === null
      && etapeLiee(null) === null,
    "etapeId dit QUELLE étape la ligne referme ; provenanceId dit seulement d'où venait son contenu",
  );

  /* ─────────────── B · la semaine prochaine ─────────────── */

  const lundi = (d: string) => new Date(d + "T12:00:00");

  verdict(
    "V9C ter · SEMAINE · « cette semaine » reste la semaine civile en cours",
    (() => {
      const s = semaineVisee("cette_semaine", lundi("2026-09-11"));
      return s.length === 7 && s[0] === "2026-09-07" && s[6] === "2026-09-13";
    })(),
    "aucun changement pour « refais ma semaine »",
  );
  verdict(
    "V9C ter · SEMAINE · « semaine prochaine » vise bien la suivante",
    (() => {
      const s = semaineVisee("semaine_prochaine", lundi("2026-09-11"));
      return s.length === 7 && s[0] === "2026-09-14" && s[6] === "2026-09-20";
    })(),
    "du lundi 14 au dimanche 20, exactement ce que Louis demandait",
  );

  /* ⚠️ LE DIMANCHE EST LE JOUR OÙ LE DÉFAUT SE VOIT LE MIEUX : la semaine
     en cours n'offre plus rien, donc c'est là que « fais ma prochaine
     semaine » est le plus légitime, et c'est là qu'il échouait. */
  verdict(
    "V9C ter · SEMAINE · un DIMANCHE, la suivante commence bien le lendemain",
    (() => {
      const s = semaineVisee("semaine_prochaine", lundi("2026-09-13"));
      const c = semaineVisee("cette_semaine", lundi("2026-09-13"));
      return c[6] === "2026-09-13" && s[0] === "2026-09-14" && s[6] === "2026-09-20";
    })(),
    "le dimanche appartient à la semaine en cours, jamais à la suivante",
  );
  verdict(
    "V9C ter · SEMAINE · les sept jours donnent tous la même semaine suivante",
    ["2026-09-07", "2026-09-08", "2026-09-09", "2026-09-10", "2026-09-11", "2026-09-12", "2026-09-13"]
      .every((j) => {
        const s = semaineVisee("semaine_prochaine", lundi(j));
        return s[0] === "2026-09-14" && s[6] === "2026-09-20";
      }),
    "la fenêtre ne dépend pas du jour où l'on parle",
  );
  verdict(
    "V9C ter · SEMAINE · elle ne recoupe JAMAIS la semaine en cours",
    ["2026-09-07", "2026-09-10", "2026-09-13", "2026-12-28", "2027-02-25"].every((j) => {
      const c = semaineVisee("cette_semaine", lundi(j));
      const s = semaineVisee("semaine_prochaine", lundi(j));
      return s[0] > c[6];
    }),
    "sinon une régénération écraserait des jours qu'on vient de poser",
  );
  verdict(
    "V9C ter · SEMAINE · changement de MOIS",
    (() => {
      const s = semaineVisee("semaine_prochaine", lundi("2026-09-28"));
      return s[0] === "2026-10-05" && s[6] === "2026-10-11";
    })(),
    "l'arithmétique de dates ne se vérifie qu'en choisissant son jour",
  );
  verdict(
    "V9C ter · SEMAINE · une semaine À CHEVAL sur deux mois",
    (() => {
      const s = semaineVisee("semaine_prochaine", lundi("2026-09-24"));
      return s[0] === "2026-09-28" && s[3] === "2026-10-01" && s[6] === "2026-10-04";
    })(),
    "lundi 28 septembre → dimanche 4 octobre",
  );
  verdict(
    "V9C ter · SEMAINE · changement d'ANNÉE",
    (() => {
      const s = semaineVisee("semaine_prochaine", lundi("2026-12-30"));
      return s[0] === "2027-01-04" && s[6] === "2027-01-10";
    })(),
    "le 30 décembre 2026 est un mercredi : la suivante est celle du 4 janvier 2027",
  );
  verdict(
    "V9C ter · SEMAINE · une semaine À CHEVAL sur deux années",
    (() => {
      const s = semaineVisee("semaine_prochaine", lundi("2026-12-23"));
      return s[0] === "2026-12-28" && s[6] === "2027-01-03";
    })(),
    "lundi 28 décembre 2026 → dimanche 3 janvier 2027",
  );

  /* ─────────────── La période se LIT avant le clic ─────────────── */

  verdict(
    "V9C ter · LIBELLÉ · même mois, le mois ne s'écrit qu'une fois",
    libelleFenetre(["2026-09-14", "2026-09-20"]) === "du lundi 14 au dimanche 20 septembre",
    "c'est la phrase que Louis attend sur la carte",
  );
  verdict(
    "V9C ter · LIBELLÉ · la fenêtre RÉELLE, pas la semaine civile",
    libelleFenetre(["2026-09-11", "2026-09-12", "2026-09-13"]) === "du vendredi 11 au dimanche 13 septembre",
    "une régénération de la semaine en cours ne refait jamais les jours déjà vécus",
  );
  verdict(
    "V9C ter · LIBELLÉ · à cheval sur deux mois, les deux s'écrivent",
    libelleFenetre(["2026-09-28", "2026-10-04"]) === "du lundi 28 septembre au dimanche 4 octobre",
    "sans le premier mois, la borne de départ devient ambiguë",
  );
  verdict(
    "V9C ter · LIBELLÉ · à cheval sur deux années",
    libelleFenetre(["2026-12-28", "2027-01-03"]) === "du lundi 28 décembre au dimanche 3 janvier",
    "deux années partagent le même couple de mois : c'est le jour qui tranche",
  );
  verdict(
    "V9C ter · LIBELLÉ · un seul jour ne s'écrit pas « du … au … »",
    libelleFenetre(["2026-09-13"]) === "le dimanche 13 septembre" && libelleFenetre([]) === "",
    "un dimanche, la fenêtre de la semaine en cours n'a plus qu'une case",
  );

  /* ─────────────── Les contrôles de SOURCE ───────────────
     Ce sont des propriétés du CHEMIN (quel signal on lit, qui décide,
     qui écrit), donc exactement celles qu'aucune valeur ne prouve et
     qui repasseraient inaperçues. */

  verdict(
    "V9C ter · SOURCE · `plan_set` rapporte le VERBE employé",
    (() => {
      const t = ASSISTANT_TOOLS.find((x) => x.function.name === "plan_set");
      const p = t?.function.parameters.properties as Record<string, { enum?: string[] }> | undefined;
      return !!p?.remplacement
        && JSON.stringify(p.remplacement.enum) === JSON.stringify(["explicite", "pas_dit"])
        && !(t?.function.parameters.required ?? []).includes("remplacement");
    })(),
    "un paramètre PAUVRE et facultatif : l'aiguilleur rapporte un mot, il ne lit pas le moteur",
  );
  verdict(
    "V9C ter · SOURCE · `plan_regen` sait quelle SEMAINE on lui demande",
    (() => {
      const t = ASSISTANT_TOOLS.find((x) => x.function.name === "plan_regen");
      const p = t?.function.parameters.properties as Record<string, { enum?: string[] }> | undefined;
      return !!p?.periode
        && JSON.stringify(p.periode.enum) === JSON.stringify(["cette_semaine", "semaine_prochaine"])
        && /prochaine semaine|semaine prochaine/i.test(t?.function.description ?? "");
    })(),
    "le trou était là : deux demandes différentes arrivaient sous la même forme",
  );
  verdict(
    "V9C ter · SOURCE · l'aiguilleur n'a rien appris du moteur",
    (() => {
      const p = /const PROMPT = `([\s\S]*?)`;/.exec(lire9E("src/lib/assistantRouter.ts"))?.[1] ?? "";
      return p.replace(/\r/g, "").replace("${RIEN}", "rien_a_faire").length === 316
        && ASSISTANT_TOOLS.length === 17;
    })(),
    "316 caractères, 17 outils : la décision 7 de V9 ne bouge pas d'un signe",
  );
  verdict(
    "V9C ter · SOURCE · la voie d'une pose se décide par la règle unique",
    CTX9E.includes("const voie = voieDeLaPose({")
      && CTX9E.includes('const explicite = action.intent === "plan_set" && (action.remplacement ?? "") === "explicite";'),
    "recopier la règle ailleurs, c'est garantir deux réponses à la même question",
  );
  verdict(
    "V9C ter · SOURCE · l'étape se résout par `viserEtape`, jamais par un titre",
    CTX9E.includes("await viserEtape(user.id, null)")
      && !GESTE9E.includes("etapeParNom(cycle, nom)\n  const compatible")
      && GESTE9E.includes("const lien = etapeLiee(input.programme);"),
    "la seule autorité d'étape reste `etapeCiblee`, et la comparaison porte sur des clés",
  );
  verdict(
    "V9C ter · SOURCE · on ne lit le moteur QUE si la question se pose",
    CTX9E.includes("if (explicite && !cible && gardee) {"),
    "un « mets du pecs jeudi » ne paie pas les requêtes d'un geste de cycle",
  );
  verdict(
    "V9C ter · SOURCE · la substitution reprend la réservation, sinon la ligne du jour",
    CTX9E.includes("id: reservation?.id ?? depuis?.ligne.id ?? null,"),
    "sans ça, une séance venue d'une étape sans la réserver resterait à côté : le supplément revient",
  );
  verdict(
    "V9C ter · SOURCE · la visée voyage, elle ne se relit pas une seconde fois",
    CTX9E.includes("depuis?: { visee: EtapeVisee; ligne: PlanningDay },")
      && CTX9E.includes("if (depuis) {") && CTX9E.includes("visee = depuis.visee;"),
    "deux lectures de la même question à quelques millisecondes, c'est deux réponses possibles",
  );
  verdict(
    "V9C ter · SOURCE · chaque refus a sa phrase, aucune sortie muette",
    (["impasse.remplacement_pas_la_prochaine", "impasse.remplacement_reserve_ailleurs",
      "impasse.regen_semaine_prochaine_pleine"] as CleVoix[])
      .every((c) => voix(null, c, { titre: "Haut du corps", etape: "Pull", jour: "lundi 14" }).length > 20),
    "un `return` nu, c'est une demande sans réponse : la règle de V9B ne bouge pas",
  );
  verdict(
    "V9C ter · SOURCE · la régénération ne vise plus la semaine civile en dur",
    CTX9E.includes("const dates = semaineVisee(periode);")
      && !CTX9E.includes("const dates = weekDates();"),
    "c'était la cause exacte : une seule fenêtre possible, quoi qu'on demande",
  );
  verdict(
    "V9C ter · SOURCE · les protections V9B tiennent sur la semaine visée",
    CTX9E.includes("const garde = (d: string) => (existing[d] ?? []).some((i) => !estMobilier(i));")
      && CTX9E.includes("geste: { type: \"semaine\", poser: writes, liberer: modifiables },")
      && PLAN9E.includes("export function estMobilier(")
      && PLAN9E.includes("d.origine === \"systeme\" && !reserveUneEtape(d)"),
    "réservation, supplément et séance posée à la main ne bougent pas, quelle que soit la semaine",
  );
  verdict(
    "V9C ter · SOURCE · la carte NOMME la période avant le clic",
    CTX9E.includes("kicker: prochaine ? \"Semaine prochaine\" : \"Cette semaine\",")
      && CTX9E.includes("${CAP(libelleFenetre(aVenir))}")
      && CTX9E.includes("cta: prochaine ? \"Préparer la semaine\" : \"Remplacer ma semaine\","),
    "on ne prépare pas sept jours de quelqu'un sans lui dire lesquels",
  );
  verdict(
    "V9C ter · SOURCE · l'impasse ne renvoie plus à lundi quand c'est lundi",
    CTX9E.includes("? \"impasse.regen_semaine_prochaine_pleine\"")
      && CTX9E.includes(": \"impasse.regen_semaine_finie\"))"),
    "« redemande-moi lundi » n'a aucun sens quand c'est justement lundi qu'on prépare",
  );
  verdict(
    "V9C ter · SOURCE · préparer une carte n'écrit toujours RIEN",
    (() => {
      const i = CTX9E.indexOf("const preparePlanAction = useCallback(");
      const j = CTX9E.indexOf("const extractMemory = useCallback(", i);
      const bloc = CTX9E.slice(i, j);
      return i > 0 && j > i
        && [".insert(", ".update(", ".upsert(", ".delete(", "appliquerGeste("].every((m) => !bloc.includes(m));
    })(),
    "aucune écriture avant le bouton violet, règle verrouillée du produit",
  );
  verdict(
    "V9C ter · SOURCE · une seule définition du lien au programme",
    PLAN9E.includes("export function etapeLiee(")
      && lire9E("src/lib/adaptation.ts").includes("const source = etapeLiee(i);")
      && GESTE9E.includes("etapeLiee(input.programme)")
      && !PLAN9E.includes("!!(d?.etapeId || d?.provenanceId)"),
    "ce qui vaut identité pour bloquer une adaptation vaut identité pour refuser un écrasement",
  );
}

/* ════════════════════════════════════════════════════════════════════
   V9C quater · UNE RÉFÉRENCE N’EST PAS UN NOM.

   Cas réel, Louis, 2026-09-12 : « Saute ma prochaine étape »
   → « « ? » n’est pas dans ton cycle. Dis « autre chose que ma prochaine séance ». »

   `viserEtape` n’avait qu’UN signal : un nom présent ou absent. Absent →
   la prochaine étape compatible ; présent → il DEVAIT se résoudre dans
   le cycle. Une référence (« ma prochaine étape ») et un remplissage
   (« ? ») tombent dans ce champ-là exactement comme un vrai nom : ils
   devenaient donc des noms inconnus.

   Tout ce qui décide ici est PUR, donc vérifiable hors ligne sur une app
   pourtant auth-gated. Le reste est une propriété du CHEMIN.
   ════════════════════════════════════════════════════════════════════ */
{
  const lire9F = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const CTX9F = lire9F("src/context/AssistantContext.tsx");
  const CIBLE9F = lire9F("src/lib/etapeCiblee.ts");
  const PROG9F = lire9F("src/lib/programme.ts");

  /* Le cycle de Louis, cinq étapes, tel que `buildSplit` le compose. */
  const cycle9f = cycleDeReference(5).map((nom, i) => ({ id: "e" + (i + 1), nom }));
  const nomDe9f = (r: ReturnType<typeof cibleDemandee>) =>
    r.mode === "nommee" ? cycle9f.find((e) => e.id === r.id)?.nom ?? "?" : r.mode;

  /* ─────────────── LE TÉMOIN EXACT DU « ? » ─────────────── */

  verdict(
    "V9C quater · LE CAS RÉEL · « ? » ne se cherche plus dans le cycle",
    cibleDemandee({ nom: "?" }, cycle9f).mode === "prochaine",
    "c’est le remplissage de l’aiguilleur, pas un nom : il désigne la prochaine",
  );
  verdict(
    "V9C quater · LE CAS RÉEL · témoin : la résolution par nom échouait bien",
    etapeParNom(cycle9f, "?") === null,
    "c’est elle qu’on court-circuite, et c’est elle qui produisait le message",
  );
  verdict(
    "V9C quater · LE CAS RÉEL · la demande complète vise la prochaine étape",
    cibleDemandee({ designation: "prochaine", nom: "ma prochaine étape" }, cycle9f).mode === "prochaine",
    "« Saute ma prochaine étape » : plus aucun nom à résoudre",
  );

  /* ─────────────── LES EXPRESSIONS QUI DOIVENT TOUTES MARCHER ─────────────── */

  for (const dit of [
    "ma prochaine étape", "ma prochaine séance", "la prochaine", "la suivante",
    "passe à la suivante", "celle-là", "je veux sauter celle-là", "celle qui vient",
    "mon prochain entraînement", "la prochaine étape de mon programme",
    "?", "-", "…", "n/a", "",
  ]) {
    verdict(
      "V9C quater · référence · " + (dit || "(vide)"),
      cibleDemandee({ nom: dit }, cycle9f).mode === "prochaine",
      "ça DÉSIGNE, ça ne nomme pas : aucune résolution par nom",
    );
  }

  /* ─────────────── UN NOM CITÉ RESTE UN NOM ─────────────── */

  for (const [dit, attendu] of [
    ["Pull", "Pull"],
    ["pull", "Pull"],
    ["Bas du corps", "Bas du corps"],
    ["bas du corps", "Bas du corps"],
    ["Cardio / HIIT", "Cardio / HIIT"],
    ["Haut du corps", "Haut du corps"],
  ] as [string, string][]) {
    verdict(
      "V9C quater · nom cité · " + dit,
      nomDe9f(cibleDemandee({ nom: dit }, cycle9f)) === attendu,
      "« saute " + dit + " » se résout par IDENTITÉ dans le cycle persisté",
    );
  }
  verdict(
    "V9C quater · nom cité · « nommee » ne change rien à la résolution",
    nomDe9f(cibleDemandee({ designation: "nommee", nom: "Pull" }, cycle9f)) === "Pull",
    "le paramètre confirme ce que le nom dit déjà, il ne le remplace pas",
  );

  /* ─────────────── ON NE DEVINE TOUJOURS PAS ─────────────── */

  verdict(
    "V9C quater · un vrai nom inconnu reste introuvable",
    (() => {
      const r = cibleDemandee({ nom: "Express 12" }, cycle9f);
      return r.mode === "introuvable" && r.nom === "Express 12";
    })(),
    "une séance du catalogue n’est pas une étape : on le DIT, on ne bascule pas en douce",
  );
  verdict(
    "V9C quater · le filtre ne mord sur AUCUN nom d’étape, de 1 à 14 séances",
    (() => {
      for (let n = 1; n <= 14; n++) {
        for (const nom of cycleDeReference(n)) {
          if (estReferenceProchaine(nom)) return false;
        }
      }
      return true;
    })(),
    "le vivier de `buildSplit` est fermé : aucun de ses noms ne se lit comme une référence",
  );
  verdict(
    "V9C quater · et le nom passe AVANT le filtre, jamais après",
    CIBLE9F.indexOf("const parNom = etapeParNom(cycle, nom);")
      < CIBLE9F.indexOf("if (estReferenceProchaine(nom)) return { mode: \"prochaine\" };"),
    "l’ordre EST le garde-fou : un nom qui se résout gagne toujours",
  );

  /* ─────────────── LA DÉSIGNATION EXPLICITE COURT-CIRCUITE LE NOM ─────────────── */

  verdict(
    "V9C quater · « prochaine » l’emporte sur un nom mal rempli",
    cibleDemandee({ designation: "prochaine", nom: "?" }, cycle9f).mode === "prochaine",
    "sans ça, le défaut revenait par la porte qu’on est en train de fermer",
  );
  verdict(
    "V9C quater · « prochaine » l’emporte même sur un nom qui se résout",
    cibleDemandee({ designation: "prochaine", nom: "Pull" }, cycle9f).mode === "prochaine",
    "règle de Louis : aucune résolution par nom. Rien ne s’écrit, et la carte NOMME l’étape visée",
  );

  /* ─────────────── CE QUE LE VERDICT REFUSE TOUJOURS ─────────────── */

  const e1_9f = { id: "e1", position: 1 };
  const e2_9f = { id: "e2", position: 2 };
  verdict(
    "V9C quater · adaptation active · une étape masquée ne se saute pas",
    (() => {
      const v = verdictEtape({ etape: e1_9f, compatible: e1_9f, masquee: true, positionConsommee: null });
      return !v.ok && v.refus === "masquee";
    })(),
    "contourner une adaptation depuis la conversation ferait deux autorités sur la même couche",
  );
  verdict(
    "V9C quater · double saut · la même étape ne se referme pas deux fois",
    (() => {
      const v = verdictEtape({ etape: e1_9f, compatible: e1_9f, masquee: false, positionConsommee: 1 });
      return !v.ok && v.refus === "deja_resolue";
    })(),
    "`uniq_intention_par_etape` est PARTIEL : deux lignes `passee` y passeraient, le refus est côté code",
  );
  verdict(
    "V9C quater · étape déjà résolue · le message la reconnaît à SON motif",
    (() => {
      const v = verdictEtape({ etape: e1_9f, compatible: e2_9f, masquee: false, positionConsommee: 1 });
      return !v.ok && v.refus === "deja_resolue";
    })(),
    "il passe avant « pas la prochaine », sinon le double saut se cacherait derrière une erreur de désignation",
  );
  verdict(
    "V9C quater · on ne saute que la PROCHAINE étape compatible",
    (() => {
      const v = verdictEtape({ etape: e2_9f, compatible: e1_9f, masquee: false, positionConsommee: null });
      return !v.ok && v.refus === "pas_la_prochaine";
    })(),
    "décision 2 de V9 : plus loin, le cycle avancerait de plusieurs crans d’un coup",
  );
  verdict(
    "V9C quater · et la prochaine compatible, elle, passe",
    verdictEtape({ etape: e1_9f, compatible: e1_9f, masquee: false, positionConsommee: null }).ok,
    "le geste normal n’est bloqué par rien",
  );

  /* ─────────────── L’ADAPTATION QUI MASQUE TOUT SE NOMME ─────────────── */

  verdict(
    "V9C quater · tout le cycle masqué · ce n’est pas « introuvable »",
    CIBLE9F.includes('if (demande.mode === "prochaine" && !compatible) {')
      && CIBLE9F.includes('refus: "aucune_compatible",'),
    "reprocher une étape inexistante à quelqu’un qui n’en a cité aucune était un mensonge",
  );
  verdict(
    "V9C quater · tout le cycle masqué · la phrase nomme la COUCHE, pas une étape",
    (() => {
      const t = voix(null, "impasse.etape_aucune_compatible" as CleVoix, { jour: "6 octobre" });
      return t.includes("adaptation") && t.includes("6 octobre") && !t.includes("«  »");
    })(),
    "elle dit ce qui bloque, et elle propose la sortie",
  );
  verdict(
    "V9C quater · SOURCE · chaque refus a toujours sa phrase",
    (() => {
      const refus = [...CIBLE9F.matchAll(/^\s*\| "([a-z_]+)"/gm)].map((m) => m[1]);
      const i = CTX9F.indexOf("function phraseRefus(");
      const bloc = CTX9F.slice(i, CTX9F.indexOf("\n}", i));
      return refus.length >= 7 && refus.every((r) => bloc.includes('case "' + r + '"'));
    })(),
    "un `return` nu, c’est une demande sans réponse : V9B a passé une vague à fermer ça",
  );

  /* ─────────────── UN SAUT NE CRÉDITE TOUJOURS RIEN ─────────────── */

  const saut9f = (() => {
    const i = PROG9F.indexOf("export async function sauterEtape(");
    const j = PROG9F.indexOf("\nexport ", i + 10);
    return i > 0 ? PROG9F.slice(i, j > i ? j : undefined) : "";
  })();
  verdict(
    "V9C quater · un saut n’écrit ni séance, ni EXP, ni mission",
    !!saut9f
      && !saut9f.includes("workout_sessions")
      && !saut9f.includes("aura_mission_credits")
      && !saut9f.includes("daily_stats")
      && !saut9f.includes("crediter")
      && saut9f.includes("etape_consommee_id: etape.id")
      && saut9f.includes("consommee_le: maintenant"),
    "payer quelqu’un pour ne pas s’entraîner serait le pire des barèmes",
  );
  verdict(
    "V9C quater · un saut ne prétend jamais PROVENIR de l’étape",
    (saut9f.match(/programme_seance_id: null/g) ?? []).length === 2,
    "rien ne « vient » d’une étape qu’on passe : les deux branches écrivent la même chose",
  );

  /* ─────────────── SOURCE · LE CHEMIN ─────────────── */

  verdict(
    "V9C quater · SOURCE · le paramètre est PAUVRE et facultatif",
    (() => {
      const t = ASSISTANT_TOOLS.find((o) => o.function.name === "etape_sauter");
      const p = t?.function.parameters as { properties?: Record<string, { enum?: string[] }>; required?: string[] } | undefined;
      const d = p?.properties?.designation;
      return !!d
        && JSON.stringify(d.enum) === JSON.stringify(["prochaine", "nommee"])
        && (p?.required ?? []).length === 0;
    })(),
    "deux valeurs, aucune connaissance du moteur : c’est la décision 7 de V9",
  );
  verdict(
    "V9C quater · SOURCE · il ne s’appelle pas `cible`",
    (() => {
      const t = ASSISTANT_TOOLS.find((o) => o.function.name === "etape_sauter");
      const p = t?.function.parameters as { properties?: Record<string, unknown> } | undefined;
      const nav = ASSISTANT_TOOLS.find((o) => o.function.name === "open_page");
      const np = nav?.function.parameters as { properties?: Record<string, unknown> } | undefined;
      return !p?.properties?.cible && !!np?.properties?.cible;
    })(),
    "`cible` est déjà pris par open_page : deux sens pour un champ finiraient par diverger",
  );
  verdict(
    "V9C quater · SOURCE · l’aiguilleur n’a toujours rien appris du moteur",
    (() => {
      const p = /const PROMPT = `([\s\S]*?)`;/.exec(lire9F("src/lib/assistantRouter.ts"))?.[1] ?? "";
      return p.replace(/\r/g, "").replace("${RIEN}", "rien_a_faire").length === 316
        && ASSISTANT_TOOLS.length === 17;
    })(),
    "316 caractères, 17 outils : un paramètre de plus ne rallonge pas le prompt",
  );
  verdict(
    "V9C quater · SOURCE · la désignation voyage jusqu’à l’autorité",
    CTX9F.includes("void preparerSaut(action.etape ?? action.quoi ?? null, action.designation ?? null);")
      && CTX9F.includes("const res = await viserEtape(compte, nom ?? null, designation ?? null);"),
    "la lire sans la transmettre, c’était un paramètre décoratif",
  );
  verdict(
    "V9C quater · SOURCE · la décision est PURE, la lecture est à côté",
    (() => {
      const i = CIBLE9F.indexOf("export function cibleDemandee(");
      const j = CIBLE9F.indexOf("\n}", i);
      const bloc = CIBLE9F.slice(i, j);
      return i > 0 && !/await|supabase|fetch\(/.test(bloc);
    })(),
    "c’est ce qui rend la règle vérifiable hors ligne sur une app auth-gated",
  );
  verdict(
    "V9C quater · SOURCE · l’étape visée se relit fraîche, jamais dans `etatMoteur`",
    !CIBLE9F.includes("etatMoteur(") && CIBLE9F.includes("const occurrences = await lireOccurrences(userId, actif);"),
    "décider une écriture sur un cache de 30 s rouvrirait le double-fermage par un autre chemin",
  );
  verdict(
    "V9C quater · SOURCE · préparer un saut n’écrit RIEN",
    (() => {
      const i = CTX9F.indexOf("const preparerSaut = useCallback(");
      const j = CTX9F.indexOf("}, [idPlanning]);", i);
      const bloc = CTX9F.slice(i, j);
      return i > 0 && j > i
        && [".insert(", ".update(", ".upsert(", ".delete(", "sauterEtape(", "appliquerGeste("]
          .every((m) => !bloc.includes(m));
    })(),
    "aucune écriture avant le bouton violet : la carte est le seul garde-fou d’un saut (décision 3 de V9)",
  );
  verdict(
    "V9C quater · la carte dit ce qu’un saut n’est PAS",
    (() => {
      const t = consequenceSaut("Haut du corps", "Cardio / HIIT");
      return t.includes("Haut du corps") && t.includes("Cardio / HIIT")
        && /sans séance enregistrée ni EXP/.test(t) && /tout de suite/.test(t);
    })(),
    "l’étape n’est pas comptée comme faite, et la prochaine devient l’autre immédiatement",
  );
}

/* ════════════════════════════════════════════════════════════════════
   V9D · LE GUIDE OUVRE L’ADAPTATION, IL NE LA DÉCLARE JAMAIS.

   Dernière vague du chantier. Le Guide comprend une demande
   d’adaptation, la traduit en IDENTITÉS, et ouvre la feuille V8 avec ce
   qu’il a compris déjà posé dedans. Il n’écrit rien, ne ferme rien, ne
   modifie rien : c’est la décision 4 de V9, et une adaptation reste un
   ÉCRAN (une période, des axes, des conflits à résoudre un par un).

   Tout ce qui décide est PUR, donc vérifiable hors ligne sur une app
   pourtant auth-gated ; le reste est une propriété du CHEMIN.
   ════════════════════════════════════════════════════════════════════ */
{
  const lire9G = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const DEM9G = lire9G("src/lib/adaptationDemandee.ts");
  const CTX9G = lire9G("src/context/AssistantContext.tsx");
  const FEUILLE9G = lire9G("src/components/entrainement/AdaptationSheet.tsx");
  const ENTR9G = lire9G("src/app/progression/page.tsx");

  /* Le cycle réel de `buildSplit`, celui que la feuille affiche. */
  const cycle9g = cycleDeReference(5).map((nom, i) => ({ id: "e" + (i + 1), nom }));
  const idDe9g = (nom: string) => cycle9g.find((e) => e.nom === nom)?.id ?? "?";

  /* ─────────────── LE CAS DE LOUIS, DE BOUT EN BOUT ─────────────── */

  {
    const d = normaliserDemande({ mode: "creer", etapes: ["Push"], duree_jours: 10 });
    const r = resoudreEtapesCitees(cycle9g, d.etapes);
    const pre = composerPreremplissage({
      aujourdhui: "2026-09-12", etapes: r.retenues, dureeJours: d.dureeJours, motif: d.motif,
    });
    verdict(
      "V9D · « évite Push pendant 10 jours » · Push est cochée, par son IDENTITÉ",
      JSON.stringify(pre.eviter) === JSON.stringify([idDe9g("Push")]),
      "le formulaire porte un identifiant du cycle, jamais un titre : c’est la règle de V4",
    );
    verdict(
      "V9D · « évite Push pendant 10 jours » · la fenêtre va du 12 au 21",
      pre.debut === "2026-09-12" && pre.fin === "2026-09-21",
      "les deux bornes sont INCLUSES (`daterange … '[]'`) : dix jours finissent à J+9, pas à J+10",
    );
    verdict(
      "V9D · « évite Push pendant 10 jours » · rien d’autre n’est décidé",
      pre.motif === null && r.ambigu === null && r.incertains.length === 0,
      "aucun motif inventé, aucune question à poser : la feuille fait le reste",
    );
  }

  /* ─────────────── DEUX ÉTAPES NOMMÉES, DEUX IDENTITÉS ─────────────── */

  {
    const r = resoudreEtapesCitees(cycle9g, ["Push", "Pull"]);
    verdict(
      "V9D · deux étapes citées · deux vraies identités, dans l’ordre dit",
      JSON.stringify(r.retenues.map((e) => e.id)) === JSON.stringify([idDe9g("Push"), idDe9g("Pull")]),
      "on coche ce qui a été demandé, et seulement ça",
    );
    verdict(
      "V9D · deux étapes citées · la casse et les accents ne comptent pas",
      JSON.stringify(resoudreEtapesCitees(cycle9g, ["haut du corps"]).retenues.map((e) => e.nom))
        === JSON.stringify(["Haut du corps"]),
      "la reconnaissance normalise, exactement comme `etapeParNom` depuis V9B",
    );
    verdict(
      "V9D · la même étape citée deux fois ne se coche qu’une",
      resoudreEtapesCitees(cycle9g, ["Push", "push"]).retenues.length === 1,
      "`validerAxes` refuse les doublons : les laisser passer ferait échouer l’activation sans rien expliquer",
    );
  }

  /* ─────────────── L’AMBIGUÏTÉ SE DEMANDE, ELLE NE SE TRANCHE PAS ─────────────── */

  {
    const r = resoudreEtapesCitees(cycle9g, ["du corps"]);
    verdict(
      "V9D · « du corps » désigne DEUX étapes : on demande laquelle",
      !!r.ambigu && r.ambigu.candidats.length === 2 && r.retenues.length === 0,
      "cocher la première trouvée écarterait une séance que personne n’a demandé d’écarter",
    );
    verdict(
      "V9D · et les candidats sont les vraies étapes, avec leurs identités",
      JSON.stringify((r.ambigu?.candidats ?? []).map((c) => c.nom))
        === JSON.stringify(["Bas du corps", "Haut du corps"]),
      "la réponse désignera un IDENTIFIANT, jamais un mot qui repartirait à l’aiguilleur",
    );
    const r2 = resoudreEtapesCitees(cycle9g, ["Push", "du corps"]);
    verdict(
      "V9D · une ambiguïté n’annule pas ce qui était clair",
      r2.retenues.length === 1 && r2.retenues[0].nom === "Push" && !!r2.ambigu,
      "Push reste cochée pendant qu’on demande l’autre : la question porte les identités déjà retenues",
    );
    const r3 = resoudreEtapesCitees(cycle9g, ["du corps", "corps"]);
    verdict(
      "V9D · on ne pose QU’UNE question, et le reste est nommé, jamais deviné",
      !!r3.ambigu && r3.incertains.length === 1,
      "enchaîner deux questions pour ouvrir un formulaire qui porte déjà la liste coûterait plus que ça ne rapporte",
    );
  }

  /* ─────────────── UN NOM INCONNU NE DEVIENT JAMAIS UNE ÉTAPE ─────────────── */

  {
    const r = resoudreEtapesCitees(cycle9g, ["Express 12"]);
    verdict(
      "V9D · un nom qui n’est pas une étape ne coche rien",
      r.retenues.length === 0 && r.incertains.length === 1 && r.incertains[0] === "Express 12",
      "une séance du catalogue n’est pas une étape de cycle : on le DIT, on n’invente pas",
    );
    verdict(
      "V9D · et on le rend entre guillemets, comme un mot qu’on n’a pas reconnu",
      citer(["Express 12"]).includes("Express 12") && citer(["Express 12"]).includes("«"),
      "le redonner nu le ferait passer pour le nom d’une vraie étape",
    );
    verdict(
      "V9D · plusieurs mots inconnus se citent en une seule phrase",
      citer(["A", "B", "C"]).includes(" et "),
      "trois phrases d’impasse pour une demande, c’est trois fois la même réponse",
    );
  }

  /* ─────────────── LA DURÉE, ET SES BORNES ─────────────── */

  for (const [jours, attendu] of [
    [1, "2026-09-12"],
    [7, "2026-09-18"],
    [10, "2026-09-21"],
    [14, "2026-09-25"],
    [30, "2026-10-11"],
  ] as [number, string][]) {
    verdict(
      "V9D · durée · " + jours + " jours finissent le " + attendu,
      finDemandee("2026-09-12", jours) === attendu,
      "bornes incluses des deux côtés, comme la base et comme `reservationsEnConflit`",
    );
  }
  verdict(
    "V9D · durée · le changement de mois passe",
    finDemandee("2026-09-28", 10) === "2026-10-07",
    "l’arithmétique se fait en UTC depuis la chaîne, jamais par le fuseau du navigateur",
  );
  verdict(
    "V9D · durée · le changement d’année aussi",
    finDemandee("2026-12-28", 10) === "2027-01-06",
    "un défaut qui ne se voit qu’une fois par an est un défaut qu’un banc doit voir",
  );
  verdict(
    "V9D · « jusqu’à nouvel ordre » · sans durée, c’est la réévaluation à 4 semaines",
    finDemandee("2026-09-12", null) === finParDefaut("2026-09-12")
      && REEVALUATION_SEMAINES === 4,
    "une adaptation sans fin est une modification permanente qui ne dit pas son nom (V8)",
  );
  verdict(
    "V9D · une durée hors bornes est IGNORÉE, jamais rognée en silence",
    normaliserDemande({ duree_jours: 400 }).dureeJours === null
      && normaliserDemande({ duree_jours: 0 }).dureeJours === null
      && normaliserDemande({ duree_jours: DUREE_MAX_JOURS }).dureeJours === DUREE_MAX_JOURS,
    "au-delà d’un trimestre ce n’est plus une adaptation : on retombe sur les 4 semaines, et l’écran montre la date",
  );
  verdict(
    "V9D · une durée illisible n’existe pas",
    normaliserDemande({ duree_jours: "bientôt" }).dureeJours === null
      && normaliserDemande({ duree_jours: "10" }).dureeJours === 10,
    "un modèle remplit ce qu’on lui donne : ce qui n’est pas un nombre ne devient pas une période",
  );
  verdict(
    "V9D · la durée se dit dans les mots qu’on a employés",
    libelleDuree(14) === "2 semaines" && libelleDuree(7) === "une semaine"
      && libelleDuree(10) === "10 jours" && libelleDuree(null) === null,
    "« deux semaines » se redit en semaines : c’est comme ça qu’on l’a demandé",
  );

  /* ─────────────── LE MOTIF EST DESCRIPTIF, ET IL LE RESTE ─────────────── */

  {
    const d = normaliserDemande({ motif: "gêne à l’épaule" });
    const pre = composerPreremplissage({
      aujourdhui: "2026-09-12", etapes: [], dureeJours: d.dureeJours, motif: d.motif,
    });
    verdict(
      "V9D · motif seul · AUCUNE étape n’est inventée",
      pre.eviter.length === 0 && pre.motif === "gêne à l’épaule",
      "règle 3 de la vague : une gêne n’est pas une règle métier, c’est un texte qu’on recopie",
    );
    verdict(
      "V9D · motif seul · la période reste celle du produit",
      pre.debut === "2026-09-12" && pre.fin === finParDefaut("2026-09-12"),
      "sans durée dite, la feuille propose sa réévaluation : on ne décide pas à sa place",
    );
    verdict(
      "V9D · le motif est borné, comme le champ de la feuille",
      (normaliserDemande({ motif: "x".repeat(400) }).motif ?? "").length === 120,
      "120 caractères, exactement le `maxLength` de l’écran",
    );
  }

  /* ─────────────── CE QUE LA DEMANDE DIT, ET RIEN DE PLUS ─────────────── */

  verdict(
    "V9D · les trois modes se distinguent",
    normaliserDemande({ mode: "arreter" }).mode === "arreter"
      && normaliserDemande({ mode: "gerer" }).mode === "gerer"
      && normaliserDemande({ mode: "creer" }).mode === "creer",
    "l’aiguilleur rapporte un verbe ; c’est le CODE qui décide ensuite ce qui est possible",
  );
  verdict(
    "V9D · un mode inconnu vaut « creer », le cas courant",
    normaliserDemande({ mode: "n’importe quoi" }).mode === "creer"
      && normaliserDemande({}).mode === "creer",
    "un modèle remplit ce qu’on lui donne : une valeur hors vocabulaire ne doit pas bloquer la demande",
  );
  verdict(
    "V9D · les noms cités sont bornés à quatre",
    normaliserDemande({ etapes: ["a", "b", "c", "d", "e", "f"] }).etapes.length === 4,
    "un cycle en compte six au maximum : un modèle qui recopie la phrase ne doit pas cocher la moitié d’un programme",
  );
  verdict(
    "V9D · un nom vide ou non textuel disparaît",
    normaliserDemande({ etapes: ["  ", "Push", 42, null] }).etapes.length === 1,
    "on nettoie avant de résoudre, plutôt que de faire échouer la résolution sur du vide",
  );
  verdict(
    "V9D · une liste jointe se lit comme une phrase",
    libelleEtapes(["Push"]) === "Push" && libelleEtapes(["Push", "Pull"]) === "Push et Pull",
    "l’accord se fait une fois, dans le module, pas dans chaque variante de voix",
  );

  /* ─────────────── UNE SEULE RÈGLE DE RECONNAISSANCE ─────────────── */

  verdict(
    "V9D · `etapeParNom` DÉRIVE de `candidatsEtape`, sur tout le vivier",
    (() => {
      for (let n = 1; n <= 14; n++) {
        const c = cycleDeReference(n).map((nom, i) => ({ id: "x" + i, nom }));
        for (const mot of [...c.map((e) => e.nom), "push", "corps", "cardio", "inconnu", "", "hiit"]) {
          const a = etapeParNom(c, mot);
          const b = candidatsEtape(c, mot)[0] ?? null;
          if ((a?.id ?? null) !== (b?.id ?? null)) return false;
        }
      }
      return true;
    })(),
    "deux règles de reconnaissance auraient donné deux réponses au même mot",
  );
  verdict(
    "V9D · un nom EXACT ne laisse aucune ambiguïté, même s’il est contenu ailleurs",
    candidatsEtape(cycle9g, "Bas du corps").length === 1,
    "l’égalité passe avant l’inclusion : sinon nommer précisément une étape poserait une question",
  );

  /* ─────────────── CONTRÔLES DE SOURCE ─────────────── */

  verdict(
    "V9D · SOURCE · l’outil est PAUVRE, et tous ses paramètres sont facultatifs",
    (() => {
      const t = ASSISTANT_TOOLS.find((x) => x.function.name === "adaptation_ouvrir");
      const p = t?.function.parameters.properties as Record<string, { enum?: string[] }> | undefined;
      return !!p && !t?.function.parameters.required
        && JSON.stringify(p.mode?.enum) === JSON.stringify(["creer", "gerer", "arreter"])
        && !!p.etapes && !!p.duree_jours && !!p.motif
        && Object.keys(p).length === 4;
    })(),
    "quatre paramètres, aucun obligatoire : l’aiguilleur rapporte ce qu’il a entendu, il ne compose rien",
  );
  verdict(
    "V9D · SOURCE · l’outil ne connaît toujours rien du moteur",
    (() => {
      const t = ASSISTANT_TOOLS.find((x) => x.function.name === "adaptation_ouvrir");
      const j = JSON.stringify(t);
      return !/programme_seance_id|etape_consommee|cycle actuel|adaptation_id/.test(j);
    })(),
    "décision 7 de V9 : il rend des mots, le code résout les identités",
  );
  verdict(
    "V9D · SOURCE · le module de décision n’écrit RIEN",
    !/\.insert\(|\.update\(|\.delete\(|\.upsert\(|createClient/.test(DEM9G),
    "il traduit une demande en formulaire : la seule écriture d’adaptation reste celle de la feuille",
  );
  verdict(
    "V9D · SOURCE · et il ne touche ni au programme ni au cycle",
    !/from\("programmes"\)|from\("programme_seances"\)|programme_seances/.test(DEM9G),
    "le programme de référence ne bouge jamais : c’est la promesse de V8, et V9D ne l’entame pas",
  );
  verdict(
    "V9D · SOURCE · le Guide n’a aucun moyen de déclarer une adaptation",
    /* ⚠️ ON CHERCHE UN APPEL, PAS UN NOM, ET C’EST LA MÊME LEÇON QU’EN
       V9C QUATER : un contrôle qui cherche un mot attrape aussi le
       commentaire qui explique pourquoi ce mot est absent. Le
       contre-exemple est trois lignes plus haut dans le fichier visé. */
    !/creerAdaptation\(|fermerAdaptations\(/.test(CTX9G),
    "les deux écritures n’ont qu’un appelant, la feuille : le chat propose, l’écran dispose",
  );
  verdict(
    "V9D · SOURCE · et il ne résout AUCUN conflit de planning lui-même",
    !/chargerConflits|reservationsEnConflit/.test(CTX9G),
    "« Décaler » et « Retirer » vivent dans la feuille V8, avec les autorités qui écrivent",
  );
  verdict(
    "V9D · SOURCE · préparer une adaptation n’écrit rien non plus",
    (() => {
      const i = CTX9G.indexOf("const preparerAdaptation = useCallback");
      const j = CTX9G.indexOf("const preparePlanAction = useCallback");
      const bloc = i >= 0 && j > i ? CTX9G.slice(i, j) : "";
      return bloc.length > 0
        && !/\.insert\(|\.update\(|\.delete\(|\.upsert\(/.test(bloc)
        && bloc.includes("normaliserDemande(")
        && bloc.includes("resoudreEtapesCitees(");
    })(),
    "il lit, il traduit, il ouvre : la feuille est la confirmation, puisque rien n’est parti en base",
  );
  verdict(
    "V9D · SOURCE · une identité ne se décide jamais par un titre",
    (() => {
      const i = CTX9G.indexOf("const preparerAdaptation = useCallback");
      const j = CTX9G.indexOf("const preparePlanAction = useCallback");
      const bloc = i >= 0 && j > i ? CTX9G.slice(i, j) : "";
      return !/\.nom ===|\.titre ===|title ===/.test(bloc);
    })(),
    "`eviter_etapes` porte des identifiants, la base les revérifie, et un renommage ne casse rien",
  );
  verdict(
    "V9D · SOURCE · une adaptation active ouvre la GESTION, jamais une seconde déclaration",
    CTX9G.includes("impasse.adaptation_deja_active")
      && CTX9G.includes('if (demande.mode === "arreter" && !active)'),
    "l’`EXCLUDE` de la base refuse deux adaptations qui partagent un jour : préparer la seconde, c’est préparer un refus",
  );
  verdict(
    "V9D · SOURCE · chaque refus a sa phrase, et elle nomme une suite",
    ["impasse.adaptation_sans_programme", "impasse.adaptation_aucune",
     "impasse.adaptation_deja_active", "impasse.adaptation_etapes_incertaines"]
      .every((c) => {
        const p = voix(null, c as CleVoix, { jour: "6 octobre", etapes: "« Pects »" });
        return p.length > 20 && p !== c;
      }),
    "une impasse muette est le symptôme que ce chantier chasse depuis le début",
  );
  verdict(
    "V9D · la phrase d’ouverture dit ce que l’écran va montrer",
    (() => {
      const p = voix(null, "adaptation.ouvre", { etapes: "Push", duree: "10 jours" });
      return p.includes("Push") && p.includes("10 jours");
    })(),
    "c’est le seul moment où l’on vérifie que le Guide a compris sans lire un formulaire",
  );
  verdict(
    "V9D · et elle se tait sur ce qu’elle ne sait pas",
    (() => {
      const p = voix(null, "adaptation.ouvre", { etapes: "", duree: "" });
      return !p.includes("avec ") && !p.includes("pour ");
    })(),
    "une phrase à trous se lit comme un bug : sans étape ni durée, l’écran parle tout seul",
  );
  verdict(
    "V9D bis · SOURCE · la phrase d’ouverture sort TOUJOURS",
    /* ⚠️ ELLE ÉTAIT CONDITIONNÉE À « il y a une étape ou une durée »,
       pour ne pas répéter la bulle du coach. Le premier essai réel a
       montré ce que ça coûte : c’est AUSSI la seule trace à l’écran que
       cet outil-là a bien été appelé, donc sans elle « le Guide n’a pas
       compris » et « la feuille s’est ouverte ailleurs » se
       ressemblent trait pour trait. */
    !CTX9G.includes("if (retenues.length > 0 || duree) {")
      && /say\(voix\(guide, "adaptation\.ouvre"/.test(CTX9G),
    "une phrase de trop coûte une ligne ; une phrase manquante coûte un diagnostic",
  );
  verdict(
    "V9D bis · SOURCE · ouvrir l’adaptation FERME la conversation",
    /setIsOpen\(false\);[\s\S]{0,900}?ouvrir=adaptation/.test(CTX9G),
    "sans ça l’écran s’ouvre DERRIÈRE la feuille de l’✦, et personne ne le voit jamais",
  );
  verdict(
    "V9D bis · SOURCE · et c’est nécessaire : l’écran vit SOUS la conversation",
    (() => {
      /* ⚠️ ⚠️ LE CONTRÔLE QUI AURAIT ATTRAPÉ LE DÉFAUT DU PREMIER ESSAI.
         La feuille de l’✦ est opaque, pleine largeur et posée plus haut
         que l’écran d’adaptation : la fermer n’est donc pas une politesse,
         c’est la condition pour que cet écran soit visible. Le jour où
         l’un des deux étages bouge, c’est ici qu’on l’apprendra. */
      const haut = (t: string) => Math.max(0, ...(t.match(/z-\[\d+\]/g) ?? []).map((z) => Number(z.replace(/\D/g, ""))));
      return haut(lire9G("src/components/AssistantSheet.tsx")) > haut(FEUILLE9G);
    })(),
    "deux surfaces plein écran, et la plus haute gagne : c’est de l’arithmétique, pas du réglage",
  );
  verdict(
    "V9D bis · SOURCE · les deux chemins d’ouverture sont EXCLUSIFS",
    (() => {
      /* L’évènement pour l’écran déjà affiché, l’adresse pour celui qui
         n’existe pas encore. Les jouer tous les deux, c’est émettre dans
         le vide PUIS naviguer : la moitié du geste ne sert alors jamais
         à rien, et on ne sait plus lequel des deux a ouvert l’écran. */
      const i = CTX9G.indexOf("const ouvrirAdaptation");
      const corps = CTX9G.slice(i, CTX9G.indexOf("const preparerAdaptation", i));
      return /pathname === "\/progression"[\s\S]{0,200}?dispatchEvent[\s\S]{0,80}?return;/.test(corps)
        && (corps.match(/router\.push\(/g) ?? []).length === 1;
    })(),
    "on émet là où quelqu’un écoute, et on navigue là où il n’y a encore personne",
  );
  verdict(
    "V9D bis · SOURCE · le coach sait qu’un ÉCRAN s’ouvre, pas une carte",
    (() => {
      /* ⚠️ SANS CETTE BRANCHE, `adaptation_ouvrir` tombait dans le
         fourre-tout de `set_theme` et d’`open_page`, qui ne dit ni qu’un
         écran arrive ni qu’il ne faut rien demander : le coach annonçait
         donc « valide juste en dessous » alors qu’il n’y a pas de carte,
         puis posait une question que personne n’avait appelée. Une
         consigne absente, c’est un modèle qui improvise. */
      const r = lire9G("src/lib/assistantRouter.ts");
      const cartes = /const CARTES[\s\S]*?\n\};/.exec(r)?.[0] ?? "";
      const cadre = /if \(action\.intent === "adaptation_ouvrir"\) \{[\s\S]*?\n  \}/.exec(r)?.[0] ?? "";
      return !cartes.includes("adaptation_ouvrir")
        && /écran d’adaptation/.test(cadre)
        && /AUCUNE question/.test(cadre)
        && /en dessous/.test(cadre);
    })(),
    "un écran prérempli n’est ni une carte à valider, ni un simple « c’est fait »",
  );
  verdict(
    "V9D · SOURCE · l’outil a sa phrase de repli, et elle ne promet aucune carte",
    (() => {
      const p = voixAction(null, { intent: "adaptation_ouvrir" });
      return p !== voixAction(null, { intent: "___inconnu___" }) && !/en dessous/.test(p);
    })(),
    "il ouvre un écran : « valide juste en dessous » désignerait quelque chose qui n’existe pas",
  );
  verdict(
    "V9D · SOURCE · le préremplissage voyage dans la session, pas dans l’adresse",
    !/ouvrir=adaptation&|eviter=|motif=/.test(CTX9G)
      && DEM9G.includes("sessionStorage")
      && DEM9G.includes("PEREMPTION_MS"),
    "des identifiants et un motif écrit à la main n’ont rien à faire dans un historique de navigateur",
  );
  verdict(
    "V9D · SOURCE · le témoin se CONSOMME et se PÉRIME",
    DEM9G.includes("sessionStorage.removeItem(CLE_DEMANDE)")
      && DEM9G.includes("Date.now() - parse.a > PEREMPTION_MS"),
    "sans ça, un formulaire ouvert à la main une heure plus tard hériterait d’une demande abandonnée",
  );
  verdict(
    "V9D · SOURCE · la feuille lit le témoin une seule fois, à son ouverture",
    FEUILLE9G.includes("useState(prendreAdaptationDemandee)"),
    "une lecture par rendu reposerait les cases à chaque frappe dans le champ du motif",
  );
  verdict(
    "V9D · SOURCE · et elle filtre le préremplissage contre le cycle RÉEL",
    FEUILLE9G.includes("(prerempli?.eviter ?? []).filter((id) => cycle.some((e) => e.id === id))"),
    "une étape d’une autre version ferait refuser l’activation sans que personne comprenne pourquoi",
  );
  verdict(
    "V9D · SOURCE · rien ne s’active sans le clic de la feuille",
    (() => {
      /* `activer` n’est RÉFÉRENCÉE que par le bouton : jamais appelée
         depuis un effet, jamais depuis le préremplissage. */
      const appels = (FEUILLE9G.match(/activer\(\)/g) ?? []).length;
      return appels === 0 && FEUILLE9G.includes("onClick={peutActiver ? activer : () => setRefuse(true)}");
    })(),
    "le bouton violet reste le seul chemin vers `creerAdaptation`, prérempli ou pas",
  );
  verdict(
    "V9D · SOURCE · l’écran d’entraînement écoute aussi l’évènement",
    /* ⚠️ ON VÉRIFIE L’ÉCOUTE ENTIÈRE, PAS LE MOT. `setSheet("adaptation")`
       existe déjà ailleurs dans cet écran (la ligne d’adaptation du
       héros) : un contrôle qui se contente de le chercher passe même
       quand l’écoute est débranchée. Mesuré avec le témoin. */
    ENTR9G.includes('const ouvrir = () => setSheet("adaptation");')
      && ENTR9G.includes("window.addEventListener(EVT_ADAPTATION, ouvrir)")
      && ENTR9G.includes("window.removeEventListener(EVT_ADAPTATION, ouvrir)"),
    "depuis cet écran, changer la requête de l’adresse ne remonte pas la page : il ne se passerait rien",
  );
  /* ══════════ V9D ter · LE MOTIF ET LE BOUTON QUI REFUSE ══════════ */

  for (const remplissage of ["?", "??", "-", "…", "n/a", "N/A", "aucun", "RAS", "  ", "null"]) {
    verdict(
      `V9D ter · un remplissage ne devient jamais un motif : ${JSON.stringify(remplissage)}`,
      normaliserDemande({ motif: remplissage }).motif === null,
      "un modèle REMPLIT ce qu’on lui donne, et « ? » s’affichait dans « Pour t’en souvenir »",
    );
  }
  verdict(
    "V9D ter · un motif absent reste absent",
    normaliserDemande({}).motif === null && normaliserDemande({ motif: "" }).motif === null,
    "un champ vide n’est pas une information, et il ne doit pas en devenir une",
  );
  verdict(
    "V9D ter · un VRAI motif est gardé tel quel, sans une retouche",
    normaliserDemande({ motif: "épaule sensible" }).motif === "épaule sensible"
      && normaliserDemande({ motif: "  déplacement pro  " }).motif === "déplacement pro",
    "le motif est purement descriptif depuis V8 : on le recopie, on ne l’interprète jamais",
  );
  verdict(
    "V9D ter · un motif qui contient un mot creux n’est pas un motif creux",
    normaliserDemande({ motif: "aucun matériel cette semaine" }).motif === "aucun matériel cette semaine",
    "on rejette une valeur qui ne dit RIEN, pas une phrase qui commence par « aucun »",
  );
  verdict(
    "V9D ter · SOURCE · le nettoyage est à la FRONTIÈRE, pas au rendu",
    (() => {
      /* ⚠️ RÉPARER DANS LA FEUILLE AURAIT LAISSÉ LE « ? » VIVANT dans
         le préremplissage, donc prêt à ressortir au premier autre
         lecteur. Il meurt là où les paramètres pauvres deviennent une
         demande, et la feuille recopie sans se méfier. */
      return DEM9G.includes("motif: motifDit(input.motif)")
        && FEUILLE9G.includes("useState(prerempli?.motif ?? \"\")");
    })(),
    "un paramètre pauvre se nettoie une fois, à l’entrée, jamais à chaque endroit qui le lit",
  );
  verdict(
    "V9D ter · SOURCE · un seul découpeur de paramètre pauvre dans tout le produit",
    (() => {
      /* Le même « ? » avait déjà été rendu dans `etape` la veille
         (V9C quater). Deux découpages du même genre de valeur
         finiraient par ne pas être d’accord sur ce qu’est un mot. */
      const e = lire9G("src/lib/etapeCiblee.ts");
      return /export function motsDe\(/.test(e)
        && DEM9G.includes('import { motsDe } from "@/lib/etapeCiblee"')
        && !/\.normalize\("NFD"\)/.test(DEM9G);
    })(),
    "V9C quater avait déjà payé cette leçon sur le champ d’à côté",
  );

  verdict(
    "V9D ter · le blocage nomme l’étape quand c’est LA MÊME",
    blocageConflits(["Push", "Push"]) === "2 séances prévues utilisent « Push ». Décale-les ou retire-les ci-dessus."
      && blocageConflits(["Push"]) === "Une séance prévue utilise « Push ». Décale-la ou retire-la ci-dessus.",
    "nommer la ligne à corriger vaut mieux que la faire chercher",
  );
  verdict(
    "V9D ter · et il ne nomme RIEN quand les étapes diffèrent",
    (() => {
      /* ⚠️ DEUX SÉANCES QUI GÊNENT POUR DEUX RAISONS N’ONT PAS UN
         COUPABLE UNIQUE. Écrire « utilisent Push » alors que l’une
         porte Pull, ce serait envoyer quelqu’un chercher la mauvaise
         ligne : dans le doute on compte, on ne désigne pas. */
      const p = blocageConflits(["Push", "Pull"]);
      return !p.includes("Push") && !p.includes("Pull")
        && p === "2 séances prévues entrent en conflit avec cette adaptation. Décale-les ou retire-les ci-dessus.";
    })(),
    "un message qui désigne la mauvaise séance est pire qu’un message qui compte",
  );
  verdict(
    "V9D ter · une étape qu’on n’a pas su nommer ne se devine pas",
    !blocageConflits([null, null]).includes("utilisent")
      && !blocageConflits(["Push", null]).includes("Push"),
    "on ne remplit pas un trou de lecture par le premier nom qui passe",
  );
  verdict(
    "V9D ter · l’accord suit le nombre, des deux côtés de la phrase",
    (() => {
      const un = blocageConflits(["Push"]);
      const deux = blocageConflits(["Push", "Pull"]);
      return un.startsWith("Une séance prévue") && un.includes("Décale-la ou retire-la")
        && deux.startsWith("2 séances prévues") && deux.includes("Décale-les ou retire-les");
    })(),
    "un pluriel faux se lit comme un bug, et il coûte la confiance dans le reste du message",
  );

  verdict(
    "V9D ter · SOURCE · le bouton bloqué CAPTE le clic et répond",
    /onClick=\{peutActiver \? activer : \(\) => setRefuse\(true\)\}/.test(FEUILLE9G),
    "un bouton qui ne répond pas est un bouton cassé : il refusait sans dire pourquoi",
  );
  verdict(
    "V9D ter · SOURCE · et il refuse SANS jamais écrire",
    (() => {
      /* `activer` reste le seul chemin vers `creerAdaptation`, et le
         refus ne fait que poser un drapeau d’affichage. */
      const refus = /: \(\) => setRefuse\(true\)/.test(FEUILLE9G);
      const bloc = /const blocage = useMemo\([\s\S]*?\n  \}, \[/.exec(FEUILLE9G)?.[0] ?? "";
      return refus && !/creerAdaptation|setOccupe|await /.test(bloc)
        && (FEUILLE9G.match(/creerAdaptation\(/g) ?? []).length === 1;
    })(),
    "l’état bloqué ne doit JAMAIS toucher la base, c’est toute la raison d’être du blocage",
  );
  verdict(
    "V9D ter · SOURCE · `aria-disabled`, jamais l’attribut natif",
    (() => {
      /* ⚠️ UN BOUTON NATIF DÉSACTIVÉ N’ÉMET AUCUN CLIC et sort du
         parcours au clavier : il serait donc incapable de dire pourquoi
         il refuse. En le laissant vivant, Entrée et Espace passent par
         le même `onClick` que le doigt. */
      const i = FEUILLE9G.indexOf("aria-disabled={!peutActiver}");
      const btn = FEUILLE9G.slice(FEUILLE9G.lastIndexOf("<motion.button", i), FEUILLE9G.indexOf(">", i) + 1);
      return i > 0 && !/(?<!-)\bdisabled(=|\s|>)/.test(btn);
    })(),
    "un bouton mort ne dit pas s’il est refusé ou cassé",
  );
  verdict(
    "V9D ter · SOURCE · le message est INLINE, et il se dérive",
    (() => {
      /* Pas de bannière globale pour une raison locale ; et une phrase
         figée au clic survivrait à la résolution du dernier conflit. */
      return /\{refuse && blocage && \(/.test(FEUILLE9G)
        && FEUILLE9G.includes("const blocage = useMemo(")
        && !/setBlocage|toast/i.test(FEUILLE9G);
    })(),
    "le message vit à côté de ce qu’on vient de toucher, et il s’efface quand la raison disparaît",
  );

  /* ══════════ CLÔTURE · LES ARMES CHARGÉES QUI DORMAIENT ══════════

     Trois fonctions exportées n'avaient plus AUCUN appelant à la fin du
     chantier, et deux d'entre elles portaient exactement le défaut que
     la vague d'avant avait corrigé. Un contrôle qui vérifie une ABSENCE
     ne sert que si quelqu'un peut la rompre : ces trois-là ont un nom
     qu'on choisirait spontanément, donc elles reviendraient. */

  verdict(
    "CLÔTURE · SOURCE · plus rien ne peut vider une journée entière",
    (() => {
      /* ⚠️ `libererJours` SUPPRIMAIT TOUT CE QUI N'ÉTAIT PAS FAIT sur les
         dates données : suppléments, séances posées à la main et
         réservations d'étape comprises. C'est la destruction silencieuse
         de V9B, et elle n'avait plus d'appelant depuis. Ce qui reste vise
         juste : `libererMobilier` (origine + statut + pas de réservation)
         et `retirerIntention` (UNE ligne, par son identité). */
      const p = lire9G("src/lib/planning.ts");
      return !/export async function libererJours/.test(p)
        && /export async function libererMobilier/.test(p)
        && /export async function retirerIntention/.test(p);
    })(),
    "une suppression large sans appelant est une suppression large qui attend le sien",
  );
  verdict(
    "CLÔTURE · SOURCE · la prochaine étape ne se lit jamais sans son filtre",
    (() => {
      /* ⚠️ `prochaineEtape(userId)` APPELAIT `etapeSuivanteDe` SANS
         `masquee` : elle rendait l'étape brute, donc celle qu'une
         adaptation vient justement d'écarter. Le seul chemin restant
         prend le filtre en ARGUMENT, donc on ne peut pas l'oublier sans
         l'avoir écrit. */
      const p = lire9G("src/lib/programme.ts");
      return !/export async function prochaineEtape\(/.test(p)
        && /export async function etapeSuivanteDe\(/.test(p)
        && /masquee\?: \(etape: EtapeCycle\) => boolean/.test(p);
    })(),
    "V8 tient parce que le filtre voyage, pas parce qu'on pense à le passer",
  );
  verdict(
    "CLÔTURE · SOURCE · toute feuille du bas masque la barre de navigation",
    (() => {
      /* ⚠️ C'EST LA LEÇON DE V8, RESTÉE OUVERTE SUR UN ÉCRAN. La feuille
         « Quel jour ? » du héros recopiait la coquille des autres sans
         recopier leur verrou : la barre du bas restait montée sous le
         voile, visible en transparence, et le fond continuait de
         défiler. Le contrôle vise les DEUX feuilles du chantier, parce
         que la prochaine sera écrite en recopiant l'une des deux. */
      const paires: [string, RegExp][] = [
        ["src/components/entrainement/HeroJournee.tsx", /lockBodyModal\(\)/],
        ["src/components/entrainement/AdaptationSheet.tsx", /lockBodyModal\(\)/],
      ];
      return paires.every(([f, re]) => {
        const src = lire9G(f);
        return /fixed inset-0/.test(src) && re.test(src);
      });
    })(),
    "une feuille qui recopie la coquille recopie aussi le verrou, sinon la nav revient par-dessous",
  );

  verdict(
    "CLÔTURE · la carte du saut dit ce qui n'est PAS crédité",
    (() => {
      /* Elle décrivait un statut (« ni comme une séance »), ce qui
         suppose de connaître le modèle. Elle nomme maintenant les deux
         choses qui se voient : la séance au journal, et l'EXP. */
      const t = consequenceSaut("Pull", "Bas du corps");
      return t.includes("sans séance enregistrée ni EXP")
        && !t.includes("ni comme une séance")
        && t.includes("Bas du corps");
    })(),
    "on dit ce que ça coûte, pas dans quelle case ça range",
  );

  verdict(
    "V9D · SOURCE · l’aiguilleur n’a toujours pas grandi",
    (() => {
      const p = /const PROMPT = `([\s\S]*?)`;/.exec(lire9G("src/lib/assistantRouter.ts"))?.[1] ?? "";
      return p.replace(/\r/g, "").replace("${RIEN}", "rien_a_faire").length === 316
        && ASSISTANT_TOOLS.length === 17;
    })(),
    "316 caractères, 17 outils : un outil de plus ne rallonge pas le prompt d’un signe",
  );
}

/* ═══════════════════ R1 · LE JOURNAL DIT LA VÉRITÉ ═══════════════════ */
{
  const lire1 = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");

  /* ── La clé stable de chaque exercice ── */
  const cles = Object.values(CLES_EXERCICES);
  verdict(
    "R1 · chaque exercice de la bibliothèque a une clé stable",
    EXERCISE_LIBRARY.every((e) => cleExercice(e.name) !== null),
    EXERCISE_LIBRARY.filter((e) => cleExercice(e.name) === null).map((e) => e.name).join(", ") || "102 / 102",
  );
  verdict(
    "R1 · les clés sont uniques",
    new Set(cles).size === cles.length,
    cles.length + " clés",
  );
  verdict(
    "R1 · la table figée est d'accord avec les personnages-guides",
    EXERCISE_LIBRARY.every((e) => resolveGuide(e.name)?.key === cleExercice(e.name)),
    "une règle d'animation modifiée doit se voir ici avant de déplacer un historique",
  );
  verdict(
    "R1 · la clé ne dépend ni de la casse ni des accents",
    cleExercice("developpe couche") !== null && cleExercice("DÉVELOPPÉ COUCHÉ") === cleExercice("Développé couché"),
    String(cleExercice("Développé couché")),
  );
  verdict(
    "R1 · un nom inconnu ne reçoit aucune clé devinée",
    cleExercice("Squat sumo de mon coach") === null && cleExercice("Mon échauffement") === null,
    "pas d'équivalence inventée",
  );

  /* ── Ce que le journal écrit ── */
  const ex = (name: string, sets: number, reps: string, over: Record<string, unknown> = {}) =>
    ({ name, sets, reps, rest: 60, tip: "", benefit: "", muscles: [], ...over });
  const seance = [
    ex("Hip thrust", 3, "10 reps"),
    ex("Planche latérale", 2, "40 s", { auto: 40 }),
    ex("Squat bulgare", 3, "10 par jambe"),
  ];
  const marques: MarquesSeance = {
    0: {
      0: { statut: "terminee", validation: "bouton", dureeS: null },
      1: { statut: "terminee", validation: "bouton", dureeS: null },
      2: { statut: "terminee", validation: "bouton", dureeS: null },
    },
    1: {
      0: { statut: "terminee", validation: "minuteur_fini", dureeS: 40 },
      1: { statut: "terminee", validation: "minuteur_abrege", dureeS: 25 },
    },
    2: { 0: { statut: "terminee", validation: "bouton", dureeS: null }, 1: { statut: "passee" }, 2: { statut: "passee" } },
  };
  const lignes = lignesDuJournal(seance, marques);
  verdict("R1 · une ligne par série PRÉVUE", lignes.length === 8, lignes.length + " lignes");
  verdict(
    "R1 · le récapitulatif compte les séries faites, pas les séries prévues",
    seriesConfirmees(marques) === 6 && exercicesFaits(marques) === 3,
    seriesConfirmees(marques) + " séries sur 8",
  );
  verdict(
    "R1 · aucune répétition supposée exacte avant R3",
    lignes.every((l) => l.reps_declarees === null),
    "la prescription est gardée à côté, la valeur déclarée reste vide",
  );
  verdict(
    "R1 · la prescription accompagne chaque série",
    lignes[0].reps_prescrites === 10 && lignes[0].mesure === "reps"
      && lignes[3].mesure === "duree" && lignes[3].duree_prescrite_s === 40
      && repsPrescrites("10 par jambe") === 10 && repsPrescrites("au max") === null,
    "10 reps, 40 s",
  );
  verdict(
    "R1 · un minuteur abrégé n'est pas un minuteur fini",
    lignes[3].validation === "minuteur_fini" && lignes[3].duree_s === 40
      && lignes[4].validation === "minuteur_abrege" && lignes[4].duree_s === 25,
    "40 s tenues, puis 25 s",
  );
  verdict(
    "R1 · passer est un geste, ne pas atteindre n'en est pas un",
    lignes[6].statut === "passee" && lignes[6].validation === null
      && lignesDuJournal([ex("Hip thrust", 2, "10")], {})[0].statut === "non_atteinte",
    "passee ≠ non_atteinte",
  );
  verdict(
    "R1 · deux passages du même exercice gardent deux emplacements",
    (() => {
      const l = lignesDuJournal([ex("Squat", 1, "10"), ex("Pompes", 1, "10"), ex("Squat", 1, "10")], {});
      return l[0].exercice_cle === l[2].exercice_cle && l[0].emplacement !== l[2].emplacement;
    })(),
    "clé identique, emplacement différent",
  );
  verdict(
    "R1 · un exercice perso garde son nom, sans clé",
    (() => { const l = lignesDuJournal([ex("Mon circuit maison", 1, "10")], {})[0]; return l.exercice_cle === null && l.exercice_nom === "Mon circuit maison"; })(),
    "enregistrable, pas comparable",
  );

  /* ── R1 bis · LE COMPORTEMENT, PAS LA PRÉSENCE D'UNE CHAÎNE ──
     Codex (tour 9) : « retirer l'attente après l'appel » ne prouve pas que
     la fermeture a réussi. On joue donc la VRAIE finalisation et la VRAIE
     fermeture contre une base et un stockage en mémoire, avec leurs
     pannes : fermeture ratée, rejeu le lendemain, changement de compte,
     relais récupéré, migration absente, stockage plein. */
  const A = "aaaaaaaa-0000-4000-8000-00000000000a";
  const B = "bbbbbbbb-0000-4000-8000-00000000000b";
  let nLancement = 0;
  const unJournal = (proprietaire = A, finIso = "2026-10-03T08:40:00.000Z") => journalDe({
    lancementId: `00000000-0000-4000-8000-${String(++nLancement).padStart(12, "0")}`,
    proprietaire, titre: "Push", categorie: "force",
    debutMs: Date.parse(finIso) - 40 * 60_000, dureeS: 2400,
    exercices: seance, marques, finMs: Date.parse(finIso),
  });
  const cibleIntention: CibleSeance = { genre: "intention", intentionId: "i-push" };

  /** Un monde en mémoire : la session, la base, le stockage, et des pannes à la demande. */
  const monde = () => {
    const m = {
      session: A as string | null,
      seances: new Map<string, { id: string; proprietaire: string; series: number }>(),
      appelsEcriture: 0,
      fermetures: [] as { userId: string; fait: FaitSeance }[],
      maillons: [] as { runId: string; seanceId: string }[],
      affiches: new Set<string>(),
      migration: true,
      panne: { fermer: 0, maillon: 0, stockage: false },
      /** Appelé pendant une requête : de quoi changer de compte en plein vol. */
      pendant: null as null | ((quoi: string) => void),
      disque: new Map<string, string>(),
    };
    const deps: Dependances = {
      compteConnecte: async () => m.session,
      async enregistrer(j) {
        m.appelsEcriture++;
        m.pendant?.("enregistrer");
        if (!m.migration) return { etat: "migration_absente" };
        /* Ce que fait `enregistrer_seance` : le propriétaire vient de la
           SESSION, et la base refuse un journal qui n'est pas le sien. */
        if (!m.session) return { etat: "echec" };
        if (j.proprietaire !== m.session) return { etat: "compte_different" };
        const cle = m.session + ":" + j.lancement_id;
        const deja = m.seances.get(cle);
        if (deja) return { etat: "ok", id: deja.id, deja: true };
        const id = "s" + (m.seances.size + 1);
        m.seances.set(cle, { id, proprietaire: m.session, series: j.series.length });
        return { etat: "ok", id, deja: false };
      },
      async fermer(userId, _cible, fait) {
        m.pendant?.("fermer");
        if (m.panne.fermer > 0) { m.panne.fermer--; return "echec"; }
        m.fermetures.push({ userId, fait });
        return "fermee";
      },
      async validerMaillon(_u, runId, seanceId) {
        if (m.panne.maillon > 0) { m.panne.maillon--; return { etat: "echec" }; }
        if (m.maillons.some((x) => x.seanceId === seanceId)) return { etat: "refuse", raison: "deja_valide" };
        m.maillons.push({ runId, seanceId });
        return { etat: "franchi", maillon: { serie: "sillage", objectif: 4, maillon: m.maillons.length, mine: 1, partner: 1, min: 1, bloque: false, reussi: false, conversationId: null, equipier: null, enGroupe: false } };
      },
      async garderAffiche(_u, seanceId) { m.affiches.add(seanceId); return "ok"; },
      stockage: {
        lire: (c) => m.disque.get(c) ?? null,
        ecrire: (c, v) => { if (m.panne.stockage) throw new Error("quota"); m.disque.set(c, v); },
        retirer: (c) => { if (m.panne.stockage) throw new Error("quota"); m.disque.delete(c); },
      },
    };
    return { m, deps, attente: (u = A) => lireAttente(deps.stockage, u) };
  };

  /* 1 · Une fermeture ratée ne disparaît pas de la file. */
  {
    const { m, deps, attente } = monde();
    m.panne.fermer = 1;
    const r = await finaliserSeance(deps, nouvelleAttente({ journal: unJournal(), cible: cibleIntention }));
    const reste = attente();
    verdict(
      "R1 bis · une fermeture ratée garde son travail en attente",
      r.journal === "enregistre" && !r.finalisee && reste.length === 1
        && reste[0].fermeture === "a_faire" && reste[0].seanceId === r.seanceId,
      `journal ${r.journal}, finalisée ${r.finalisee}, ${reste.length} en attente`,
    );
    await rejouerJournalEnAttente(deps, A);
    verdict(
      "R1 bis · le rejeu referme le planning sans réécrire le journal",
      attente().length === 0 && m.fermetures.length === 1 && m.appelsEcriture === 1,
      `${m.fermetures.length} fermeture, ${m.appelsEcriture} écriture du journal`,
    );
  }

  /* 2 · Une séance rejouée le lendemain reste faite le jour où elle l'a été. */
  {
    const fermes: FaitSeance[] = [];
    let marquages = 0;
    const base = new Map<string, { resolue: boolean; lancement: string | null }>([["i-push", { resolue: false, lancement: null }]]);
    const store: StoreFermeture = {
      async parLancement(_u, l) { for (const [id, x] of base) if (x.lancement === l) return { ok: true, id }; return { ok: true, id: null }; },
      async intention(_u, id) { const x = base.get(id); return { ok: true, resolue: x ? x.resolue : null }; },
      async reservation() { return { ok: true, id: null }; },
      async marquer(_u, id, fait) {
        marquages++;
        const x = base.get(id);
        if (!x || x.resolue) return { ok: true, touchees: 0 };
        x.resolue = true; x.lancement = fait.lancementId; fermes.push(fait);
        return { ok: true, touchees: 1 };
      },
      async inserer() { return "ok"; },
    };
    /* 23 h 50 à Paris le samedi 3, rejouée le dimanche 4. */
    const j = unJournal(A, "2026-10-03T21:50:00.000Z");
    const r1 = await fermerCible(store, A, cibleIntention, faitDeLaSeance(j));
    const r2 = await fermerCible(store, A, cibleIntention, faitDeLaSeance(j));
    verdict(
      "R1 bis · une séance rejouée le lendemain garde son jour et son heure",
      r1 === "fermee" && fermes[0].date === "2026-10-03" && fermes[0].consommeeLe === j.fin,
      `${fermes[0]?.date}, ${fermes[0]?.consommeeLe}`,
    );
    verdict(
      "R1 bis · le jour du fait est le jour PARISIEN de la fin",
      faitDeLaSeance({ lancement_id: "x", fin: "2026-10-03T22:30:00.000Z" }).date === "2026-10-04",
      "00 h 30 à Paris, c'est déjà dimanche",
    );
    verdict(
      "R1 bis · une intention déjà refermée est rendue sans nouvelle écriture",
      r2 === "deja" && marquages === 1,
      `${r2}, ${marquages} écriture`,
    );
    /* Résolue autrement (passée, faite ailleurs) : on ne la réécrit pas. */
    base.set("i-autre", { resolue: true, lancement: null });
    const r3 = await fermerCible(store, A, { genre: "intention", intentionId: "i-autre" }, faitDeLaSeance(unJournal()));
    const r4 = await fermerCible(store, A, { genre: "intention", intentionId: "i-disparue" }, faitDeLaSeance(unJournal()));
    verdict(
      "R1 bis · une intention résolue ailleurs n'est pas réécrite, une disparue n'est pas une panne",
      r3 === "deja" && r4 === "introuvable" && marquages === 1 && fermetureTerminee(r4),
      `${r3}, ${r4}`,
    );
    /* Aucune ligne touchée et rien de résolu : on ne déclare pas une fermeture. */
    const panne: StoreFermeture = { ...store, async marquer() { return { ok: true, touchees: 0 }; } };
    base.set("i-fantome", { resolue: false, lancement: null });
    const r5 = await fermerCible(panne, A, { genre: "intention", intentionId: "i-fantome" }, faitDeLaSeance(unJournal()));
    const r6 = await fermerCible({ ...store, async marquer() { return { ok: false }; } }, A,
      { genre: "intention", intentionId: "i-fantome" }, faitDeLaSeance(unJournal()));
    verdict(
      "R1 bis · une mise à jour sans ligne touchée ou en erreur reste un échec",
      r5 === "echec" && r6 === "echec" && !fermetureTerminee(r5),
      `${r5}, ${r6}`,
    );
  }

  /* 3 · Une étape se referme une fois, même rejouée après une coupure. */
  {
    const lignes: { lancement: string; etape: string }[] = [];
    let insertions = 0;
    const store: StoreFermeture = {
      async parLancement(_u, l) { const x = lignes.find((y) => y.lancement === l); return { ok: true, id: x ? "e1" : null }; },
      async intention() { return { ok: true, resolue: null }; },
      async reservation() { return { ok: true, id: null }; },
      async marquer() { return { ok: true, touchees: 0 }; },
      async inserer(_u, c, fait) {
        insertions++;
        if (lignes.some((y) => y.lancement === fait.lancementId)) return "doublon";
        lignes.push({ lancement: fait.lancementId, etape: c.etapeId });
        return "ok";
      },
    };
    const etape: CibleSeance = { genre: "etape", programmeId: "p", etapeId: "pull", type: "Force", title: "Pull", difficulty: "Moyen", location: null, exerciseList: [] };
    const fait = faitDeLaSeance(unJournal());
    const r1 = await fermerCible(store, A, etape, fait);
    /* L'app s'est fermée avant de le noter : le rejeu repasse. */
    const r2 = await fermerCible(store, A, etape, fait);
    /* Et même si la lecture préalable rate la ligne, la base refuse le doublon. */
    const r3 = await fermerCible({ ...store, async parLancement() { return { ok: true, id: null }; } }, A, etape, fait);
    verdict(
      "R1 bis · une étape rejouée n'est jamais refermée deux fois",
      r1 === "fermee" && r2 === "deja" && r3 === "deja" && lignes.length === 1 && insertions === 2,
      `${r1}, ${r2}, ${r3} · ${lignes.length} ligne`,
    );
    /* `deja` côté journal ne vide plus la file : l'étape est reprise. */
    const { m, deps, attente } = monde();
    const e = nouvelleAttente({ journal: unJournal(), cible: etape });
    await deps.enregistrer(e.journal);              // le journal est déjà en base
    m.panne.fermer = 1;
    const r = await finaliserSeance(deps, e);
    verdict(
      "R1 bis · « déjà enregistrée » ne vaut pas « déjà refermée »",
      r.journal === "enregistre" && attente().length === 1 && attente()[0].fermeture === "a_faire",
      "l'étape reste à refermer",
    );
    await rejouerJournalEnAttente(deps, A);
    verdict(
      "R1 bis · l'étape d'une séance déjà enregistrée est refermée au rejeu",
      attente().length === 0 && m.fermetures.length === 1,
      `${m.fermetures.length} fermeture`,
    );
  }

  /* 4 · Le compte change : rien de A ne s'écrit chez B. */
  {
    const { m, deps, attente } = monde();
    m.migration = false;
    await finaliserSeance(deps, nouvelleAttente({ journal: unJournal(), cible: null }));
    await finaliserSeance(deps, nouvelleAttente({ journal: unJournal(), cible: null }));
    m.migration = true;
    /* Le compte bascule sur B pendant la première requête. */
    m.pendant = (quoi) => { if (quoi === "enregistrer") m.session = B; };
    await rejouerJournalEnAttente(deps, A);
    const chezB = [...m.seances.values()].filter((x) => x.proprietaire === B).length;
    verdict(
      "R1 bis · un changement de compte arrête le rejeu, et rien de A n'arrive chez B",
      chezB === 0 && attente(A).length === 2 && m.appelsEcriture === 3,
      `${chezB} séance chez B, ${attente(A).length} toujours en attente pour A`,
    );
    /* Même si le contrôle local est contourné, la base refuse. */
    m.pendant = null;
    const r = await deps.enregistrer(unJournal(A));
    verdict(
      "R1 bis · la base refuse le journal d'un autre compte",
      r.etat === "compte_different",
      r.etat,
    );
    /* Changement pendant la fermeture : sa réponse n'est pas crue. */
    const w = monde();
    w.m.pendant = (quoi) => { if (quoi === "fermer") w.m.session = B; };
    const f = await finaliserSeance(w.deps, nouvelleAttente({ journal: unJournal(), cible: cibleIntention }));
    verdict(
      "R1 bis · une réponse reçue sous un autre compte ne referme rien",
      f.raison === "compte_different" && w.attente(A)[0]?.fermeture === "a_faire",
      String(f.raison),
    );
    /* Deux comptes, deux rejeux : l'un n'attend pas l'autre. */
    const x = monde();
    let lacheA: () => void = () => {};
    const bloqueA = new Promise<void>((ok) => { lacheA = ok; });
    x.m.migration = false;
    await finaliserSeance(x.deps, nouvelleAttente({ journal: unJournal(A), cible: null }));
    x.m.session = B;
    await finaliserSeance(x.deps, nouvelleAttente({ journal: unJournal(B), cible: null }));
    x.m.migration = true;
    const deps2: Dependances = { ...x.deps, compteConnecte: async () => x.m.session };
    const depsA: Dependances = { ...deps2, compteConnecte: async () => { await bloqueA; return A; } };
    const pA = rejouerJournalEnAttente(depsA, A);
    await rejouerJournalEnAttente(deps2, B);
    const bFini = x.attente(B).length === 0;
    lacheA(); await pA;
    verdict(
      "R1 bis · le rejeu de A ne bloque pas celui de B",
      bFini,
      bFini ? "B rejoué pendant que A attendait" : "B attendait A",
    );
  }

  /* 5 · Un maillon de relais se récupère depuis la file. */
  {
    const { m, deps, attente } = monde();
    m.panne.maillon = 1;
    const r1 = await finaliserSeance(deps, nouvelleAttente({ journal: unJournal(), cible: null, relaisRunId: "run-1" }));
    verdict(
      "R1 bis · le relais est gardé avec la séance",
      r1.journal === "enregistre" && !r1.finalisee && attente()[0]?.relaisRunId === "run-1" && attente()[0]?.maillon === "a_faire",
      "le maillon reste à valider",
    );
    await rejouerJournalEnAttente(deps, A);
    verdict(
      "R1 bis · le rejeu valide le maillon, une seule fois",
      m.maillons.length === 1 && m.maillons[0].runId === "run-1" && m.maillons[0].seanceId === r1.seanceId
        && attente().length === 0,
      `${m.maillons.length} maillon`,
    );
    verdict(
      "R1 bis · l'affiche se récupère aussi, une par séance",
      m.affiches.size === 1 && r1.afficheGardee,
      `${m.affiches.size} affiche`,
    );
  }

  /* 6 · Sans la migration, la séance reste ENTIÈRE sur l'appareil. */
  {
    const { m, deps, attente } = monde();
    m.migration = false;
    const j = unJournal();
    const r = await finaliserSeance(deps, nouvelleAttente({ journal: j, cible: cibleIntention }));
    const gardee = attente()[0];
    verdict(
      "R1 bis · migration absente : rien n'est déclaré réussi, rien ne s'écrit à moitié",
      r.journal === "en_attente" && r.raison === "migration_absente" && m.seances.size === 0
        && m.fermetures.length === 0 && gardee?.journal.series.length === j.series.length,
      `${gardee?.journal.series.length} séries gardées`,
    );
    m.migration = true;
    await rejouerJournalEnAttente(deps, A);
    await rejouerJournalEnAttente(deps, A);
    verdict(
      "R1 bis · après la migration, la séance part une fois, avec ses séries",
      m.seances.size === 1 && [...m.seances.values()][0].series === j.series.length && attente().length === 0,
      `${m.seances.size} séance`,
    );
  }

  /* 7 · Ce que l'écran affirme est vrai, et le journal ne bouge plus. */
  {
    const { m, deps } = monde();
    m.migration = false;
    m.panne.stockage = true;
    const r = await finaliserSeance(deps, nouvelleAttente({ journal: unJournal(), cible: null }));
    verdict(
      "R1 bis · « gardée sur ce téléphone » seulement si le stockage l'a gardée",
      r.journal === "en_attente" && r.gardeeSurAppareil === false,
      "le stockage a refusé, l'écran le sait",
    );
    const w = monde();
    w.m.migration = false;
    const j1 = unJournal(A, "2026-10-03T08:40:00.000Z");
    await finaliserSeance(w.deps, nouvelleAttente({ journal: j1, cible: null }));
    /* Un second essai avec un journal reconstruit plus tard : c'est le
       journal GARDÉ qui part, son heure de fin ne bouge pas. */
    w.m.migration = true;
    const capte: string[] = [];
    const deps2: Dependances = { ...w.deps, enregistrer: async (j) => { capte.push(j.fin); return w.deps.enregistrer(j); } };
    await finaliserSeance(deps2, nouvelleAttente({ journal: { ...j1, fin: "2026-10-03T09:15:00.000Z" }, cible: null }));
    verdict(
      "R1 bis · réessayer renvoie le même journal, pas une heure de fin nouvelle",
      capte[0] === j1.fin,
      capte[0] ?? "rien",
    );
    /* Deux finalisations simultanées du même lancement : une écriture. */
    const y = monde();
    const e = nouvelleAttente({ journal: unJournal(), cible: null });
    await Promise.all([finaliserSeance(y.deps, e), finaliserSeance(y.deps, e)]);
    verdict(
      "R1 bis · deux finalisations simultanées n'écrivent qu'une fois",
      y.m.appelsEcriture === 1,
      `${y.m.appelsEcriture} écriture`,
    );
  }

  /* ── Tour 10 · le propriétaire se fixe au départ, une suite qui traîne se voit ── */
  {
    /* A commence, B est connecté à la fin : la séance reste celle de A. */
    const proprio = proprietaireDeLaSeance(A, B);
    const w = monde();
    w.m.session = B;
    const r = await finaliserSeance(w.deps, nouvelleAttente({ journal: unJournal(proprio ?? B), cible: cibleIntention }));
    const rienChezB = [...w.m.seances.values()].every((x) => x.proprietaire !== B);
    verdict(
      "Tour 10 · A commence, B est connecté à la fin : le journal appartient à A",
      proprio === A && r.raison === "compte_different" && rienChezB
        && w.attente(A).length === 1 && w.attente(B).length === 0,
      `propriétaire ${proprio === A ? "A" : "B"}, ${w.attente(A).length} en attente chez A`,
    );
    /* … et la séance attend le retour de A, puis part sous A. */
    w.m.session = A;
    await rejouerJournalEnAttente(w.deps, A);
    const chezA = [...w.m.seances.values()].filter((x) => x.proprietaire === A).length;
    verdict(
      "Tour 10 · au retour de A, sa séance part sous A et se referme",
      chezA === 1 && w.attente(A).length === 0 && w.m.fermetures[0]?.userId === A,
      `${chezA} séance chez A`,
    );
    verdict(
      "Tour 10 · sans compte au départ, on prend celui de la fin",
      proprietaireDeLaSeance(null, B) === B && proprietaireDeLaSeance(null, null) === null,
      "personne n'était connecté au départ",
    );

    /* Le parcours complet : journal enregistré, fermeture en échec, état
       de reprise visible, puis finalisation réussie. */
    const p = monde();
    p.m.panne.fermer = 1;
    const e = nouvelleAttente({ journal: unJournal(), cible: cibleIntention, relaisRunId: "run-1" });
    const r1 = await finaliserSeance(p.deps, e);
    const etat1 = etatFinDeSeance(r1);
    verdict(
      "Tour 10 · journal enregistré, fermeture ratée : la séance reste une réussite, la suite se voit",
      r1.journal === "enregistre" && !r1.finalisee && r1.reste.join() === "fermeture"
        && etat1.genre === "suites" && etat1.texte.startsWith("Séance enregistrée.")
        && etat1.texte.includes("ton planning") && etat1.texte.includes("tout seul"),
      etat1.genre === "ok" ? "aucune ligne" : etat1.texte,
    );
    const r2 = await finaliserSeance(p.deps, e);
    verdict(
      "Tour 10 · « Réessayer » termine la suite, sans réécrire le journal ni le maillon",
      r2.finalisee && etatFinDeSeance(r2).genre === "ok" && p.m.appelsEcriture === 1
        && p.m.maillons.length === 1 && p.m.fermetures.length === 1 && p.attente().length === 0,
      `${p.m.appelsEcriture} écriture, ${p.m.maillons.length} maillon, ${p.m.fermetures.length} fermeture`,
    );
    /* Le stockage refuse : la ligne ne promet pas une reprise automatique. */
    const q = monde();
    q.m.panne.fermer = 1;
    q.m.panne.stockage = true;
    const r3 = await finaliserSeance(q.deps, nouvelleAttente({ journal: unJournal(), cible: cibleIntention }));
    const etat3 = etatFinDeSeance(r3);
    verdict(
      "Tour 10 · stockage refusé : « réessaie avant de quitter », jamais « tout seul »",
      etat3.genre === "suites" && !etat3.texte.includes("tout seul") && etat3.texte.includes("réessaie"),
      etat3.genre === "ok" ? "aucune ligne" : etat3.texte,
    );
    /* Plusieurs suites : nommées dans l'ordre où elles se font. */
    const z = monde();
    z.m.panne.fermer = 1;
    z.m.panne.maillon = 1;
    const r4 = await finaliserSeance(z.deps, nouvelleAttente({ journal: unJournal(), cible: cibleIntention, relaisRunId: "run-2" }));
    const etat4 = etatFinDeSeance(r4);
    verdict(
      "Tour 10 · plusieurs suites se nomment toutes, dans l'ordre",
      etat4.genre === "suites" && etat4.texte.includes("ton planning et le maillon du relais"),
      etat4.genre === "ok" ? "aucune ligne" : etat4.texte,
    );
    /* Changement de compte ET stockage plein : aucune promesse d'attente. */
    const v = monde();
    v.m.session = B;
    v.m.panne.stockage = true;
    const r5 = await finaliserSeance(v.deps, nouvelleAttente({ journal: unJournal(A), cible: null }));
    const etat5 = etatFinDeSeance(r5);
    verdict(
      "Tour 11 · compte changé et stockage plein : « laisse cet écran ouvert », jamais « elle attend »",
      r5.raison === "compte_different" && !r5.gardeeSurAppareil && etat5.genre === "journal"
        && !etat5.texte.includes("attend son retour") && etat5.texte.includes("Laisse cet écran ouvert"),
      etat5.genre === "ok" ? "aucune ligne" : etat5.texte,
    );
    verdict(
      "Tour 11 · compte changé, stockage disponible : la séance attend sur ce téléphone",
      etatFinDeSeance(r).genre === "journal" && (etatFinDeSeance(r) as { texte: string }).texte.includes("attend son retour sur ce téléphone"),
      "la promesse ne vaut que si l'appareil l'a gardée",
    );
    verdict(
      "Tour 10 · journal pas enregistré : c'est le journal qui se dit, pas les suites",
      etatFinDeSeance(r).genre === "journal" && etatFinDeSeance(r).genre !== "suites",
      "compte différent au départ",
    );
  }

  /* ── Le chemin, ce qu'aucune simulation ne voit ── */
  const sources = (dir: string): string[] => readdirSync(new URL("../" + dir, import.meta.url), { withFileTypes: true })
    .flatMap((d) => d.isDirectory() ? sources(dir + "/" + d.name) : /\.tsx?$/.test(d.name) ? [dir + "/" + d.name] : []);
  const appelants = sources("src").filter((f) => /terminerSeance\(|:\s*terminerSeance\b/.test(lire1(f)) && !f.endsWith("finSeance.ts"));
  verdict(
    "R1 · SOURCE · seule la finalisation du journal referme la cible",
    appelants.length === 1 && appelants[0] === "src/lib/journalSeance.ts",
    appelants.join(", "),
  );
  const tunnel = lire1("src/components/WorkoutGuideModal.tsx");
  /* Une LECTURE de la table reste permise (le compte de séances qui ouvre
     l'invitation à l'avis, 2026-10-17) : ce que la règle interdit, c'est
     que le tunnel ÉCRIVE la séance lui-même, à côté de la finalisation. */
  const accesSeances = [...tunnel.matchAll(/from\("workout_sessions"\)\s*\.(\w+)\(/g)].map((m) => m[1]);
  verdict(
    "R1 · SOURCE · le tunnel n'a plus de onComplete, il enregistre par finaliserSeance",
    !/onComplete/.test(tunnel) && tunnel.includes("finaliserSeance(") && accesSeances.every((m) => m === "select")
      && !tunnel.includes('from("posts")') && !tunnel.includes("validerMaillon("),
    "séance, maillon et affiche passent tous par la finalisation ; la table ne s'y lit qu'en select",
  );
  verdict(
    "R1 · SOURCE · started_at reçoit l'heure du DÉBUT",
    !/started_at:\s*new Date\(\)/.test(tunnel) && tunnel.includes("debutRef.current = Date.now()"),
    "plus l'heure de la fin",
  );
  verdict(
    "R1 bis · SOURCE · le tunnel construit le journal une seule fois et garde le relais",
    tunnel.includes("journalRef.current ??= journalDe(") && tunnel.includes("relaisRunId: relaisRunId ?? null"),
    "« Réessayer » réutilise le même journal",
  );
  verdict(
    "Tour 10 · SOURCE · le propriétaire se fige dans startWorkout, jamais à l'enregistrement",
    /const startWorkout = \(\) => \{[^}]*proprietaireRef\.current = user\?\.id/.test(tunnel)
      && tunnel.includes("proprietaireDeLaSeance(proprietaireRef.current")
      && !/proprietaire:\s*user\.id/.test(tunnel),
    "le compte du départ, pas celui de la fin",
  );
  verdict(
    "Tour 10 · SOURCE · le tunnel montre aussi une finalisation partielle",
    tunnel.includes("etatFinDeSeance(r)") && tunnel.includes("finIncomplete.texte")
      && !/r\.journal !== "enregistre"\) \{\s*set/.test(tunnel),
    "la phrase vient de etatFinDeSeance, « Réessayer » reste là",
  );
  const presence = lire1("src/components/PresenceDuJour.tsx");
  verdict(
    "Tour 10 · SOURCE · le rejeu repart au retour au premier plan et au retour du réseau",
    presence.includes('addEventListener("visibilitychange"') && presence.includes('addEventListener("online"')
      && presence.includes('removeEventListener("online"'),
    "une PWA restée ouverte se reprend aussi",
  );
  const journalSrc = lire1("src/lib/journalSeance.ts");
  verdict(
    "R1 bis · SOURCE · plus aucun repli vers l'ancienne écriture",
    !journalSrc.includes('from("workout_sessions")') && journalSrc.includes('"PGRST202") return { etat: "migration_absente" }'),
    "sans la fonction en base, la séance attend",
  );
  verdict(
    "R1 · SOURCE · les séances en attente se rejouent au retour dans l'app",
    lire1("src/components/PresenceDuJour.tsx").includes("rejouerJournalEnAttente(dependancesReelles("),
    "monté dans le layout",
  );
  const sql = lire1("supabase/migrations/20261003_r1_journal_series.sql");
  verdict(
    "R1 · SQL · un lancement ne s'enregistre qu'une fois, séance et séries en une transaction",
    sql.includes("uniq_workout_lancement") && sql.includes("'deja', true")
      && sql.includes("on conflict (user_id, lancement_id)") && /security definer/i.test(sql),
    "idempotent sur le lancement",
  );
  verdict(
    "R1 bis · SQL · la base vérifie le propriétaire du journal",
    sql.indexOf("proprietaire_different") > 0
      && sql.indexOf("proprietaire_different") < sql.indexOf("insert into public.workout_sessions"),
    "avant toute écriture",
  );
  verdict(
    "R1 bis · SQL · fermeture, maillon et affiche sont uniques par lancement ou par séance",
    sql.includes("uniq_intention_lancement unique (user_id, lancement_id)")
      && sql.includes("uniq_action_par_seance") && sql.includes("'deja_valide'")
      && sql.includes("uniq_affiche_par_seance"),
    "chaque suite se rejoue sans doublon",
  );
  verdict(
    "R1 · SQL · aucune écriture directe sur les séries, lecture de ses seules lignes",
    sql.includes('for select') && !/for (insert|update|delete)/i.test(sql) && sql.includes("auth.uid() = user_id"),
    "on écrit par enregistrer_seance",
  );
}

/* ════════════════════════════════════════════════════════════════════
   R6 · LES OCCURRENCES (critères de Codex, tours 11 et 12)
   1. C₁ fait avant B₁ laisse B₁ proposée.
   2. Déplacer une occurrence garde son identité.
   3. Rejouer une finalisation ne consomme rien une seconde fois.
   4. Refaire une séance crée un journal sans refermer l'occurrence.
   Plus : aucune dette, l'historique repris sans changer de sens, et une
   finalisation R1 restée en attente reste récupérable.
   ════════════════════════════════════════════════════════════════════ */
{
  const lire1 = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const cyc = (n: number) => Array.from({ length: n }, (_, i) => ({ id: "e" + (i + 1), position: i + 1, nom: "E" + (i + 1) }));
  const fe = (...rangs: number[]) => rangs.map((rang, i) => ({
    rang, etapeId: "e" + (((rang - 1) % 3) + 1), consommeeLe: `2026-10-0${1 + i}T10:00:00Z`,
  }));
  const C3 = cyc(3); // A, B, C

  /* 1 · C avant B */
  {
    const etat = { depart: 1, fermes: fe(1, 3), reserves: [] };
    const s = occurrenceSuivante(C3, etat);
    verdict("R6 · C₁ fait avant B₁ laisse B₁ proposée", s?.rang === 2 && s.etape.id === "e2", `→ rang ${s?.rang} (${s?.etape.nom})`);
    const apres = occurrenceSuivante(C3, { depart: 1, fermes: fe(1, 3, 2), reserves: [] });
    verdict("R6 · B₁ faite ensuite, le cycle reprend après C₁", apres?.rang === 4 && apres.etape.id === "e1", `→ rang ${apres?.rang}`);
    const ancien = etapeSuivante(C3, 3, 1);
    verdict("R6 · témoin : l'ancien curseur aurait fait disparaître B", ancien?.id === "e1", "l'ancien curseur proposait " + ancien?.nom);
    verdict("R6 · une B prévue sans rang reçoit B₁, pas B₂",
      rangPourEtape(C3, etat, "e2", [1, 3]) === 2, "rang " + rangPourEtape(C3, etat, "e2", [1, 3]));
    verdict("R6 · B₁ déjà réservée : la suivante libre est B₂",
      rangPourEtape(C3, etat, "e2", [1, 2, 3]) === 5, "rang " + rangPourEtape(C3, etat, "e2", [1, 2, 3]));
  }

  /* Une étape a au plus une occurrence en attente (décision 35, tour 14).
     Les fermetures sont datées dans l'ordre où elles sont données. */
  const jour = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString();
  const ferme = (k: number, rangs: number[]) => rangs.map((rang, i) => ({
    rang, etapeId: "e" + (((rang - 1) % k) + 1), consommeeLe: jour(i),
  }));
  {
    /* Le contre-exemple de Codex : A₁, C₁, A₂, C₂ fermées, sans adaptation. */
    const etat = { depart: 1, fermes: ferme(3, [1, 3, 4, 6]), reserves: [] };
    const s = occurrenceSuivante(C3, etat);
    verdict("R6 · sans adaptation, B₁ reste proposée au-delà d'un tour",
      s?.rang === 2 && s.etape.id === "e2", `→ rang ${s?.rang} (${s?.etape.nom})`);
    const res = occurrenceSuivante(C3, { ...etat, reserves: [{ rang: 2, etapeId: "e2" }] });
    verdict("R6 · B₁ réservée garde sa place dans la suite",
      res?.rang === 2 && res.etape.id === "e2", `→ rang ${res?.rang}`);
    const apres = occurrenceSuivante(C3, { ...etat, fermes: [...etat.fermes, { rang: 2, etapeId: "e2", consommeeLe: jour(9) }] });
    verdict("R6 · B₁ faite en retard : B rejoint la suite, pas de B₂ à rattraper",
      apres?.rang === 7 && apres.etape.id === "e1" && baseEtape({ ...etat, fermes: [...etat.fermes, { rang: 2, etapeId: "e2", consommeeLe: jour(9) }] }, 3, "e2") === 7,
      `→ rang ${apres?.rang} (${apres?.etape.nom})`);
    /* Une occurrence passée au choix reste due, même quand la suite a avancé. */
    const avance = occurrenceSuivante(C3, { depart: 1, fermes: ferme(3, [1, 2, 3, 6]), reserves: [] });
    verdict("R6 · A₂ laissée de côté (C₂ faite avant) reste proposée",
      avance?.rang === 4, `→ rang ${avance?.rang}`);
  }
  {
    /* L'adaptation : Push masquée pendant quatre tours (cycle de 5). */
    const C5 = cyc(5);
    const masque = (e: { id: string }) => e.id === "e1";
    const nonPush: number[] = [];
    for (let r = 1; r <= 20; r++) if ((r - 1) % 5 !== 0) nonPush.push(r);
    const etat = { depart: 1, fermes: ferme(5, nonPush), reserves: [] };
    const pendant = occurrenceSuivante(C5, etat, masque);
    verdict("R6 · pendant l'adaptation, l'étape masquée est traversée", pendant?.rang === 22, `→ rang ${pendant?.rang} (${pendant?.etape.nom})`);
    const s = occurrenceSuivante(C5, etat);
    verdict("R6 · quatre Push masquées n'en laissent qu'une à faire", s?.rang === 1 && s.etape.id === "e1", `→ rang ${s?.rang}`);
    const fait = { ...etat, fermes: [...etat.fermes, { rang: 1, etapeId: "e1", consommeeLe: jour(30) }] };
    const ensuite = occurrenceSuivante(C5, fait);
    verdict("R6 · elle faite, le cycle reprend sans rattrapage", ensuite?.rang === 21 && ensuite.etape.id === "e1",
      `→ rang ${ensuite?.rang} (${ensuite?.etape.nom}, au tour courant)`);
    /* Push faite AVANT l'adaptation, puis masquée trois tours. */
    const avantPush: number[] = [1];
    for (let r = 2; r <= 20; r++) if ((r - 1) % 5 !== 0) avantPush.push(r);
    const e2 = { depart: 1, fermes: ferme(5, avantPush), reserves: [] };
    const s2 = occurrenceSuivante(C5, e2);
    const f2 = { ...e2, fermes: [...e2.fermes, { rang: s2?.rang ?? 0, etapeId: "e1", consommeeLe: jour(30) }] };
    const n2 = occurrenceSuivante(C5, f2);
    verdict("R6 · Push masquée après avoir été faite : due une fois, puis à sa place",
      s2?.rang === 6 && n2?.rang === 21, `→ ${s2?.rang}, puis ${n2?.rang}`);
    const tout = occurrenceSuivante(C5, etat, () => true);
    verdict("R6 · tout masqué : rien d'inventé", tout === null, "→ null");
    verdict("R6 · cycle vide : rien", occurrenceSuivante([], { depart: 1, fermes: [], reserves: [] }) === null, "→ null");
  }
  {
    /* Tour 15 · une date inconnue ne fait pas un retard, comme en SQL. */
    const etat = { depart: 1, reserves: [], fermes: [
      { rang: 1, etapeId: "e1", consommeeLe: jour(0) },
      { rang: 3, etapeId: "e3", consommeeLe: jour(1) },
      { rang: 4, etapeId: "e1", consommeeLe: jour(2) },
      { rang: 6, etapeId: "e3", consommeeLe: jour(3) },
      { rang: 2, etapeId: "e2", consommeeLe: null },
    ] };
    verdict("R6 · une fermeture sans date n'est jamais déclarée en retard (≡ SQL)",
      baseEtape(etat, 3, "e2") === 3, `base de B ${baseEtape(etat, 3, "e2")} (SQL : 3)`);
    const apercu = occurrenceSuivante(C3, { depart: 1, reserves: [], fermes: ferme(3, [1, 3, 4, 6]) }, undefined, [2]);
    verdict("R6 · l'aperçu « et après ? » reste une fermeture à l'instant",
      apercu?.rang === 7, `→ rang ${apercu?.rang}`);
  }
  {
    /* Tours 15 et 16 · affichage conservé ≠ contexte vérifié. Le
       contexte relu passe par les VRAIES fonctions : l'interprétation de
       la réponse de la base pour les adaptations, le masquage, la suite. */
    type Ctx = import("@/lib/journee").ContexteEtape;
    const ligneAdapt = (id: string, masque: string[]) => ({
      id, user_id: "u", programme_id: "p", debut: "2026-10-01", fin: "2026-10-31", statut: "active",
      motif: null, axes: { eviter_etapes: masque }, axes_version: 1, origine: "utilisateur", fermee_le: null,
    });
    const contexte = (
      etat: Parameters<typeof occurrenceSuivante>[1],
      reponse: { data: unknown; error: { message: string } | null },
      mode: "souple" | "stricte",
      noms: Record<string, string> = {},
    ): Ctx | null => {
      const cycle = C3.map((e) => ({ ...e, nom: noms[e.id] ?? e.nom }));
      const couche = adaptationActive(interpreterLectureAdaptations(reponse, mode), "2026-10-04");
      const occ = occurrenceSuivante(cycle, etat, (e) => etapeMasquee(e.id, couche));
      if (!occ) return null;
      return { programmeId: "p", etapeId: occ.etape.id, rang: occ.rang, nom: occ.etape.nom,
        adaptationId: couche?.id ?? null, masquees: idsMasques(cycle, couche) };
    };
    const etat = { depart: 1, reserves: [], fermes: ferme(3, [1, 3]) };
    const ok = { data: [], error: null };
    const affiche = contexte(etat, ok, "stricte") as Ctx;
    let ecritures = 0;
    let adaptationEcrite: string | null | undefined;
    const ecrire = (c: Ctx) => { ecritures++; adaptationEcrite = c.adaptationId; };

    /* Une adaptation masquant B a été créée ailleurs ; sa lecture échoue. */
    const panne = { data: null, error: { message: "timeout" } };
    const souple = contexte(etat, panne, "souple");
    verdict("R6 · témoin : en lecture souple, la panne passe pour « aucune adaptation »",
      souple?.etapeId === "e2", "c'est le défaut que la lecture stricte ferme");
    const r1 = await avecEtapeVerifiee(affiche, async () => contexte(etat, panne, "stricte"), ecrire);
    verdict("R6 · adaptation illisible : aucune réservation ni lancement",
      !r1.ok && r1.raison === "illisible" && ecritures === 0, `${JSON.stringify(r1)} · ${ecritures} écriture`);

    /* B₁ fermée ailleurs, rafraîchissement raté : le relire lève. */
    const r2 = await avecEtapeVerifiee(affiche, async () => { throw new Error("occurrences_indisponibles"); }, ecrire);
    verdict("R6 · occurrences illisibles : refus", !r2.ok && r2.raison === "illisible" && ecritures === 0, JSON.stringify(r2));

    /* Une adaptation qui ne masque pas B apparaît : même étape, même rang,
       mais l'adaptation tracée change. */
    const autre = { data: [ligneAdapt("a2", ["e3"])], error: null };
    const r3 = await avecEtapeVerifiee(affiche, async () => contexte(etat, autre, "stricte"), ecrire);
    verdict("R6 · même occurrence, autre adaptation : refus, rien ne s'écrit",
      !r3.ok && r3.raison === "changee" && ecritures === 0, JSON.stringify(r3));

    /* L'étape est renommée en gardant son identité. */
    const r4 = await avecEtapeVerifiee(affiche, async () => contexte(etat, ok, "stricte", { e2: "Dos" }), ecrire);
    verdict("R6 · étape renommée : refus", !r4.ok && r4.raison === "changee" && ecritures === 0, JSON.stringify(r4));

    /* B₁ fermée ailleurs, lecture réussie : la suite a changé. */
    const r5 = await avecEtapeVerifiee(affiche, async () => contexte({ ...etat, fermes: ferme(3, [1, 3, 2]) }, ok, "stricte"), ecrire);
    verdict("R6 · B₁ fermée ailleurs : refus", !r5.ok && r5.raison === "changee" && ecritures === 0, JSON.stringify(r5));

    /* Contexte confirmé, avec une adaptation : l'action reçoit le contexte RELU. */
    const avecA = { data: [ligneAdapt("a1", ["e3"])], error: null };
    const afficheA = contexte(etat, avecA, "stricte") as Ctx;
    const r6 = await avecEtapeVerifiee(afficheA, async () => contexte(etat, avecA, "stricte"), ecrire);
    verdict("R6 · contexte confirmé : l'action part une fois, avec l'adaptation relue",
      r6.ok && ecritures === 1 && adaptationEcrite === "a1", `${ecritures} écriture · adaptation ${adaptationEcrite}`);

    /* Tour 17 · la panne du SONDAGE de la table ne vaut pas une absence.
       Faux client : il sert le sondage ET la lecture, par le vrai chemin. */
    {
      type Rep = { data: unknown; error: { code?: string; message: string } | null };
      let sondages = 0;
      let reponseSondage: Rep = { data: null, error: { message: "timeout" } };
      const lecture: Rep = { data: [ligneAdapt("a1", ["e2"])], error: null };
      const chaine = (rep: () => Rep): unknown => {
        const p: Record<string, unknown> = {};
        for (const m of ["select", "eq", "order"]) p[m] = () => p;
        p.limit = () => { sondages++; return Promise.resolve(rep()); };
        p.then = (ok: (v: Rep) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(lecture).then(ok, ko);
        return p;
      };
      const faux = { from: () => chaine(() => reponseSondage) } as unknown as Parameters<typeof lireAdaptations>[3];
      const relire = async () => {
        const liste = await lireAdaptations("u", "p", "stricte", faux);
        const couche = adaptationActive(liste, "2026-10-04");
        const occ = occurrenceSuivante(C3, etat, (e) => etapeMasquee(e.id, couche));
        return occ ? { programmeId: "p", etapeId: occ.etape.id, rang: occ.rang, nom: occ.etape.nom,
          adaptationId: couche?.id ?? null, masquees: idsMasques(C3, couche) } : null;
      };
      oublierSondageAdaptations();
      const avant = ecritures;
      const p1 = await avecEtapeVerifiee(affiche, relire, ecrire);
      verdict("R6 · sondage en panne : refus « illisible », aucune écriture",
        !p1.ok && p1.raison === "illisible" && ecritures === avant, `${JSON.stringify(p1)} · ${sondages} sondage`);
      const souplePanne = await lireAdaptations("u", "p", "souple", faux);
      verdict("R6 · témoin : en souple, la même panne passe pour « aucune » (affichage seulement)",
        souplePanne.length === 0, "c'est pourquoi le geste lit en strict");
      reponseSondage = { data: [], error: null };
      const n = sondages;
      const relue = await lireAdaptations("u", "p", "stricte", faux);
      verdict("R6 · connexion rétablie : on sonde à nouveau, l'adaptation est lue",
        sondages === n + 1 && relue.length === 1 && relue[0].id === "a1", `${sondages - n} nouveau sondage · ${relue.length} adaptation`);
      const p2 = await avecEtapeVerifiee(affiche, relire, ecrire);
      verdict("R6 · rétabli : l'adaptation qui masque B est vue, le geste est refusé « changee »",
        !p2.ok && p2.raison === "changee" && ecritures === avant, JSON.stringify(p2));

      /* Table réellement absente : réponse, mémorisée. */
      oublierSondageAdaptations();
      reponseSondage = { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.adaptations_entrainement' in the schema cache" } };
      const m = sondages;
      const abs1 = await lireAdaptations("u", "p", "stricte", faux);
      const abs2 = await lireAdaptations("u", "p", "stricte", faux);
      verdict("R6 · table absente confirmée : « aucune » en strict, mémorisée",
        abs1.length === 0 && abs2.length === 0 && sondages === m + 1, `${sondages - m} sondage pour deux lectures`);
      verdict("R6 · classement du sondage : absence prouvée ≠ panne",
        classerSondageAdaptations({ code: "42P01", message: "x" }) === "absente"
          && classerSondageAdaptations({ message: "timeout" }) === "inconnue"
          && classerSondageAdaptations({ code: "42501", message: "permission denied" }) === "inconnue"
          && classerSondageAdaptations({ code: "42703", message: "column adaptations_entrainement.id does not exist" }) === "inconnue"
          && classerSondageAdaptations({ message: "relation does not exist" }) === "inconnue"
          && classerSondageAdaptations(null) === "presente", "42P01/PGRST205 seulement");
      oublierSondageAdaptations();
      reponseSondage = { data: null, error: { code: "42703", message: "column adaptations_entrainement.id does not exist" } };
      let colonneLeve = false;
      try { await lireAdaptations("u", "p", "stricte", faux); } catch { colonneLeve = true; }
      verdict("R6 · colonne manquante (42703) : pas une absence de table, la lecture stricte échoue",
        colonneLeve, colonneLeve ? "lève" : "rendue « aucune »");
      oublierSondageAdaptations();
    }

    const hook = lire1("src/hooks/useJournee.ts");
    verdict("R6 · dater et lancer passent par le contexte relu, en lecture stricte",
      (hook.match(/avecEtapeVerifiee\(contexteAffiche, relireContexte, (async )?\(c\) =>/g) ?? []).length === 2
        && hook.includes('todayYmd(), "stricte")'),
      "les deux gestes, et l'adaptation lue strictement");
    const deuxGestes = hook.slice(hook.indexOf("avecEtapeVerifiee(contexteAffiche"), hook.indexOf("return {\n    etat,"));
    verdict("R6 · les gestes n'utilisent plus l'étape ni l'adaptation affichées",
      !/etape\.(id|rang|nom)|adaptation\?\.id/.test(deuxGestes), "tout vient de `c`");
  }
  {
    /* Une lecture ratée n'invente rien. */
    const prog = lire1("src/lib/programme.ts");
    const cible = lire1("src/lib/etapeCiblee.ts");
    const moteur = lire1("src/lib/guideMoteur.ts");
    verdict("R6 · une lecture d'occurrences ratée rend « je ne sais pas »",
      prog.includes("Promise<EtatOccurrences | null>") && !prog.includes("repli: EtatOccurrences"),
      "plus de repli sur un programme neuf");
    verdict("R6 · sans lecture fiable, aucun saut ni réservation ne se prépare",
      cible.includes("if (!occurrences) return { ok: false, refus: \"illisible\" };"), "viserEtape refuse");
    verdict("R6 · le héros et le Guide n'inventent pas de suite",
      prog.includes('throw new Error("occurrences_indisponibles")') && moteur.includes('throw new Error("occurrences_indisponibles")'),
      "l'affichage précédent reste, le Guide ne dit rien du programme");
  }

  /* Le plancher : un historique repris garde sa prochaine séance. */
  {
    /* Rejeu de la reprise SQL (`20261004_r6_occurrences.sql`, étape 5),
       écrit ici pour la comparer à l'ancien curseur. */
    const reprise = (ordinaux: number[], k: number, pi = 1) => {
      let dernier = Math.min(Math.max(pi, 1), k) - 1;
      let tour = 1;
      const rangs: number[] = [];
      for (const ord of ordinaux) {
        if (ord <= dernier) tour++;
        dernier = ord;
        rangs.push((tour - 1) * k + ord);
      }
      return { rangs, depart: rangs.length ? rangs[rangs.length - 1] + 1 : Math.min(Math.max(pi, 1), k) };
    };
    /* Le cas réel le plus tordu de la base (2026-10-04) : Push, deux sauts
       sous adaptation, puis Push au tour suivant. */
    const C5 = cyc(5);
    const r = reprise([1, 4, 5, 1], 5);
    const etat = { depart: r.depart, reserves: [], fermes: r.rangs.map((rang, i) => ({ rang, etapeId: "e" + (((rang - 1) % 5) + 1), consommeeLe: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() })) };
    const n = occurrenceSuivante(C5, etat);
    verdict("R6 · reprise · le cas réel garde sa prochaine séance",
      JSON.stringify(r.rangs) === "[1,4,5,6]" && r.depart === 7 && n?.etape.id === etapeSuivante(C5, 1, 1)?.id,
      `rangs ${r.rangs.join(",")}, départ ${r.depart}, prochaine ${n?.etape.nom}`);
    verdict("R6 · reprise · les occurrences sautées par l'ancien curseur ne ressortent pas",
      !!n && n.rang >= 7, `rien sous le rang ${r.depart}`);

    /* Balayage : des historiques produits par l'ANCIEN moteur (toujours la
       prochaine compatible, avec des masques au hasard), cycles de 1 à 6.
       Après reprise, la prochaine séance doit être la même étape. */
    let ecarts = 0, essais = 0;
    let graine = 42;
    const hasard = () => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine / 2147483648; };
    for (let k = 1; k <= 6; k++) {
      const C = cyc(k);
      for (let t = 0; t < 200; t++) {
        const ordinaux: number[] = [];
        let pos: number | null = null;
        const longueur = Math.floor(hasard() * 15);
        for (let i = 0; i < longueur; i++) {
          const masque = new Set(C.filter(() => hasard() < 0.25).map((e) => e.id));
          const s: { id: string; position: number } | null = etapeSuivante(C, pos, 1, (e) => masque.has(e.id));
          if (!s) continue;
          ordinaux.push(s.position);
          pos = s.position;
        }
        const rep = reprise(ordinaux, k);
        const e = { depart: rep.depart, reserves: [], fermes: rep.rangs.map((rang, i) => ({ rang, etapeId: "e" + (((rang - 1) % k) + 1), consommeeLe: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() })) };
        essais++;
        if (occurrenceSuivante(C, e)?.etape.id !== etapeSuivante(C, pos, 1)?.id) ecarts++;
      }
    }
    verdict("R6 · reprise · 1 200 historiques de l'ancien moteur gardent leur prochaine séance",
      ecarts === 0, `${essais} historiques, ${ecarts} écart`);
  }

  /* 2 · Déplacer garde l'identité : le rang voyage avec la ligne. */
  {
    const l = lienProgramme({ programmeId: "p", etapeId: "e2", provenanceId: "e2", rang: 7 });
    const sansRang = lienProgramme({ programmeId: "p", etapeId: "e2", provenanceId: "e2" });
    const sansEtape = lienProgramme({ programmeId: "p", etapeId: null, provenanceId: "e2", rang: 7 });
    verdict("R6 · un déplacement réécrit le même rang",
      (l as Record<string, unknown>).rang === 7, "rang 7 réécrit tel quel");
    verdict("R6 · un rang inconnu n'est pas écrit (la base garde le sien)",
      !("rang" in sansRang), "colonne omise : un `update` ne l'efface pas");
    verdict("R6 · sans étape, le rang tombe avec elle",
      (sansEtape as Record<string, unknown>).rang === null, "rang null");
    verdict("R6 · une réservation datée porte son occurrence",
      intentionDeLEtape({ date: "2026-10-06", programmeId: "p", etape: { id: "e2", nom: "B" }, rang: 5, difficulty: "Intermédiaire", location: null, exerciseList: [] }).rang === 5,
      "rang 5");
  }

  /* 3 · Rejouer ne consomme rien deux fois, et l'occurrence est la clé. */
  {
    const lignes: { lancement: string; rang: number | null }[] = [];
    const vues: (number | null | undefined)[] = [];
    const store: StoreFermeture = {
      async parLancement(_u, l) { return { ok: true, id: lignes.some((y) => y.lancement === l) ? "x" : null }; },
      async intention() { return { ok: true, resolue: null }; },
      async reservation(_u, c) { vues.push(c.rang); return { ok: true, id: null }; },
      async marquer() { return { ok: true, touchees: 0 }; },
      async inserer(_u, c, fait) {
        /* `uniq_occurrence` et `uniq_intention_lancement`, en mémoire. */
        if (lignes.some((y) => y.lancement === fait.lancementId || (c.rang && y.rang === c.rang))) return "doublon";
        lignes.push({ lancement: fait.lancementId, rang: c.rang ?? null });
        return "ok";
      },
    };
    const cible: CibleSeance = { genre: "etape", programmeId: "p", etapeId: "e2", rang: 2, type: "Force", title: "B", difficulty: "Intermédiaire", location: null, exerciseList: [] };
    const fait = faitDeLaSeance({ lancement_id: "11111111-0000-4000-8000-000000000001", fin: "2026-10-04T10:00:00Z" });
    const r1 = await fermerCible(store, "u", cible, fait);
    const r2 = await fermerCible(store, "u", cible, fait);
    const r3 = await fermerCible({ ...store, async parLancement() { return { ok: true, id: null }; } }, "u", cible, fait);
    verdict("R6 · une finalisation rejouée ne ferme l'occurrence qu'une fois",
      r1 === "fermee" && r2 === "deja" && r3 === "deja" && lignes.length === 1, `${r1}, ${r2}, ${r3} · ${lignes.length} ligne`);
    /* Deux appareils, deux séances, la même occurrence : la seconde est
       enregistrée dans le journal, elle ne ferme rien une seconde fois. */
    const autre = faitDeLaSeance({ lancement_id: "11111111-0000-4000-8000-000000000002", fin: "2026-10-04T11:00:00Z" });
    const r4 = await fermerCible(store, "u", cible, autre);
    verdict("R6 · une seconde séance sur la même occurrence ne la ferme pas deux fois",
      r4 === "deja" && lignes.length === 1, `${r4} · ${lignes.length} ligne`);
    verdict("R6 · la réservation se cherche par OCCURRENCE", vues[0] === 2, "rang " + vues[0]);

    /* Une finalisation R1 préparée AVANT R6 (sans rang) reste récupérable. */
    const ancienne: CibleSeance = { genre: "etape", programmeId: "p", etapeId: "e3", type: "Force", title: "C", difficulty: "Intermédiaire", location: null, exerciseList: [] };
    const r5 = await fermerCible(store, "u", ancienne, faitDeLaSeance({ lancement_id: "11111111-0000-4000-8000-000000000003", fin: "2026-10-04T12:00:00Z" }));
    verdict("R6 · une finalisation R1 restée en attente se referme encore",
      r5 === "fermee" && lignes.length === 2 && lignes[1].rang === null,
      `${r5} · la base lui donnera son rang (attribuer_rang)`);
  }

  /* 4 · Refaire n'est jamais une fermeture. */
  {
    const journee = lire1("src/hooks/useJournee.ts");
    verdict("R6 · refaire une séance ne déclare aucune cible",
      journee.includes("cible: !options?.repetition && compte && d.id ?"), "une répétition crée un journal, pas une fermeture");
    const avant = occurrenceSuivante(C3, { depart: 1, fermes: fe(1), reserves: [] });
    verdict("R6 · un journal sans occurrence ne bouge pas la suite",
      avant?.rang === 2, "seules les lignes qui portent un rang comptent");
    verdict("R6 · l'occurrence est figée au lancement",
      journee.includes("rang: etape.rang,"), "la fin de séance ferme celle qu'on a lancée");
  }

  /* La base, en lisant le SQL. */
  {
    const sql = lire1("supabase/migrations/20261004_r6_occurrences.sql");
    const sansCommentaires = sql.replace(/\/\*[\s\S]*?\*\//g, "");
    verdict("R6 · SQL · une occurrence = une ligne",
      sql.includes("create unique index if not exists uniq_occurrence") && sql.includes("(programme_id, rang)"), "uniq_occurrence");
    verdict("R6 · SQL · le rang existe si et seulement si l'étape existe",
      sql.includes("check ((etape_consommee_id is null) = (rang is null))"), "intentions_rang_si_etape");
    verdict("R6 · SQL · un rang incohérent avec son étape est refusé",
      sql.includes("occurrence_incoherente") && sql.includes("((new.rang - 1) % k) + 1 <> ord"), "vérifié par le déclencheur");
    verdict("R6 · SQL · deux fermetures simultanées sont sérialisées",
      sql.includes("pg_advisory_xact_lock"), "verrou par programme, pour la transaction");
    verdict("R6 · SQL · même base par étape qu'en TypeScript",
      sql.includes("create or replace function public.rang_base(") && sql.includes("when a.m >= dr.rang + k.n then a.m + 1")
        && sql.includes("coalesce(rang_depart, position_initiale, 1)") && !sql.includes("function public.rang_minimal("),
      "rang_base ≡ baseEtape, plus de borne globale");
    verdict("R6 · SQL · la reprise ne change le sens d'aucune ligne",
      [...sansCommentaires.matchAll(/update public\.intentions_entrainement\s+set([\s\S]*?)\bwhere\b/gi)]
        .every((m) => !/(statut|date|consommee_le)\s*=/.test(m[1])),
      "ni statut, ni date, ni consommee_le");
    verdict("R6 · SQL · rejouable",
      sql.includes("continue when p.rang_depart is not null;") && sql.includes("and rang is null;"),
      "un programme déjà repris ne l'est pas deux fois");
    verdict("R6 · SQL · uniq_intention_par_etape reste en place",
      !/drop index[^;]*uniq_intention_par_etape/i.test(sansCommentaires), "elle protège le code en production");
  }
}

/* ═══════════════════════════ R2 · la prescription ═══════════════════════════ */
{
  console.log("\n— R2 · la séance prévue sait ce qu'elle demande —");
  const lire1 = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const LIEUX = Object.keys(BANQUE) as Lieu[];
  const ORIENTS: Orientation[] = ["force", "masse", "general"];
  const toutes = LIEUX.flatMap((lieu) => Object.entries(BANQUE[lieu]).flatMap(([nom, l]) => l.map((e) => ({ lieu, nom, e }))));

  /* La banque. */
  const sansCle = toutes.filter(({ e }) => !cleExercice(e.nom));
  verdict("R2 · aucun exercice de la banque sans clé stable", sansCle.length === 0,
    sansCle.length ? sansCle.map((x) => x.e.nom).join(", ") : `${new Set(toutes.map((x) => x.e.nom)).size} exercices, tous avec une clé`);
  const horsBib = toutes.filter(({ e }) => !trouverExercice(e.nom));
  verdict("R2 · chaque exercice de la banque est dans la bibliothèque animée", horsBib.length === 0, horsBib.map((x) => x.e.nom).join(", ") || "102 planches, aucune devinée");
  const sansProp = toutes.filter(({ e }) => !PROPRIETES[e.nom]);
  verdict("R2 · fonction et type de charge DÉCLARÉS pour chaque exercice", sansProp.length === 0, sansProp.map((x) => x.e.nom).join(", ") || "jamais déduits du nom");
  verdict("R2 · les fonctions et les types de charge sont des vocabulaires fermés",
    Object.values(PROPRIETES).every((p) => (FONCTIONS as readonly string[]).includes(p.fonction) && (p.charge === null || (TYPES_CHARGE as readonly string[]).includes(p.charge))),
    "le SQL refuse le reste");
  const sqlR2 = lire1("supabase/migrations/20261005_r2_prescription.sql");
  verdict("R2 · le SQL connaît les mêmes fonctions que TypeScript",
    FONCTIONS.every((f) => sqlR2.includes(`'${f}'`)), "une fonction ajoutée d'un seul côté serait refusée en base");
  for (const lieu of LIEUX) {
    const h = horsDuLieu(lieu);
    verdict(`R2 · ${lieu} · rien de la banque n'exige un matériel absent`, h.length === 0,
      h.join(", ") || "même autorité que la génération IA (`exercicesDisponibles`)");
  }
  verdict("R2 · « Tractions (ou rowing serviette) » n'est pas devenu « Tractions » à la maison",
    !BANQUE.poids.Pull.some((e) => e.nom === "Tractions" || e.nom === "Rowing inversé")
      && !exercicesDisponibles("poids").some((e) => e.name === "Tractions"),
    "une substitution n'ajoute pas un agrès");
  const courtes = LIEUX.flatMap((lieu) => Object.entries(BANQUE[lieu]).filter(([, l]) => l.length < EXERCICES_PAR_ETAPE).map(([n]) => `${lieu}/${n}`));
  verdict("R2 · chaque étape a de quoi composer une séance entière", courtes.length === 0, courtes.join(", ") || `${EXERCICES_PAR_ETAPE} exercices au moins`);
  const doublons = LIEUX.flatMap((lieu) => Object.entries(BANQUE[lieu]).filter(([, l]) => new Set(l.map((e) => e.nom)).size !== l.length).map(([n]) => `${lieu}/${n}`));
  verdict("R2 · aucun exercice deux fois dans une même étape", doublons.length === 0, doublons.join(", ") || "les doublons nés des renommages sont partis");
  const sansRepere = LIEUX.flatMap((lieu) => Object.entries(BANQUE[lieu])
    .filter(([n, l]) => !n.includes("Cardio") && !l.slice(0, EXERCICES_PAR_ETAPE).some((e) => e.statut === "repere")).map(([n]) => `${lieu}/${n}`));
  verdict("R2 · chaque étape de force porte au moins un repère, déclaré", sansRepere.length === 0, sansRepere.join(", ") || "jamais « les deux premiers » par définition");

  /* La composition. */
  const tousLesModeles = LIEUX.flatMap((lieu) => Object.keys(BANQUE[lieu]).flatMap((nom) =>
    ORIENTS.map((o) => composerEtape(nom, { lieu, orientation: o, niveau: null, version: COMPOSITION_VERSION }))));
  verdict("R2 · composer deux fois donne le même modèle",
    LIEUX.every((lieu) => Object.keys(BANQUE[lieu]).every((nom) => JSON.stringify(composerEtape(nom, { lieu, orientation: "masse", niveau: "debutant", version: 1 }))
      === JSON.stringify(composerEtape(nom, { lieu, orientation: "masse", niveau: "debutant", version: 1 })))),
    "ni graine, ni variant, ni appareil");
  const banqueSrc = lire1("src/lib/banqueEtapes.ts").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  verdict("R2 · la composition ne lit ni le hasard, ni l'appareil, ni l'horloge",
    !/Math\.random|localStorage|variant|Date\.now|new Date/.test(banqueSrc), "pure");
  const fourchettesFausses = tousLesModeles.flat().filter((l) => l.mesure === "reps"
    && !(l.reps_min! >= 1 && l.reps_min! <= l.reps_cible! && l.reps_cible! <= l.reps_max!));
  verdict("R2 · la cible de compatibilité est dérivée et DANS la fourchette", fourchettesFausses.length === 0,
    `${tousLesModeles.flat().filter((l) => l.mesure === "reps").length} lignes vérifiées`);
  verdict("R2 · fourchettes de la décision 47",
    JSON.stringify([fourchette("force", "repere"), fourchette("masse", "repere"), fourchette("masse", "complementaire"), fourchette("general", "repere")])
      === JSON.stringify([{ series: 5, min: 4, max: 6 }, { series: 4, min: 6, max: 12 }, { series: 3, min: 10, max: 20 }, { series: 3, min: 8, max: 15 }])
      && cibleCompat(6, 12) === 9 && cibleCompat(8, 15) === 12,
    "force 4-6, masse 6-12 / 10-20, reprise 8-15");
  verdict("R2 · l'orientation se lit dans les ids comme dans les libellés",
    orientationDe(["prise_de_masse"]) === "masse" && orientationDe(["Prise de masse"]) === "masse" && orientationDe(["force"]) === "force"
      && orientationDe(["sante"]) === "general" && orientationDe([]) === "general", "les deux vocabulaires d'objectifs");
  verdict("R2 · aucune charge dans une prescription composée",
    tousLesModeles.flat().every((l) => !("charge_cible" in l)), "R2 pose le type de charge, jamais un chiffre (décision 50)");
  verdict("R2 · un exercice tenu porte une durée, jamais une fourchette",
    tousLesModeles.flat().every((l) => (l.mesure === "duree") === (l.duree_s !== null && l.reps_min === null)), "mesure cohérente");
  /* ⚠️ L'EMPREINTE DE LA VERSION 1. Un modèle composé en mémoire n'est
     stable que si la même version donne toujours le même contenu :
     changer la banque ou les règles SANS changer COMPOSITION_VERSION fait
     échouer ce contrôle. */
  const empreinte = createHash("sha256").update(JSON.stringify(tousLesModeles)).digest("hex").slice(0, 16);
  /* La version 1 (empreinte 2b10ae76ef73b800) a été remplacée le
     2026-10-27 par la version 2 : les chiffres suivent le profil de
     l'exercice et le niveau (lot 0 de la banque de séances). */
  verdict("R2 · la version 2 de la composition n'a pas bougé",
    COMPOSITION_VERSION === 2 && empreinte === "9947f5f4dfaf85bc", `empreinte ${empreinte}`);

  /* La projection. */
  const proj = projeterPrescription(composerEtape("Push", { lieu: "halteres", orientation: "masse", niveau: null, version: 1 })) as ExercicePrescrit[];
  verdict("R2 · la projection garde l'ordre et la prescription",
    proj.length === EXERCICES_PAR_ETAPE && proj.every((x, i) => x.prescription?.cle === composerEtape("Push", { lieu: "halteres", orientation: "masse", niveau: null, version: 1 })[i].exercice_cle),
    proj.map((x) => `${x.name} ${x.sets}×${x.reps}`).join(" · "));
  const champsTs = new Set(Object.keys(proj[0]).concat(Object.keys(proj[0].prescription!)));
  /* La DERNIÈRE définition de la projection (revue finale : elle porte
     l'emplacement). */
  const sqlRevue = readFileSync("supabase/migrations/20261012_revue_finale.sql", "utf8");
  const champsSql = new Set([...sqlRevue.slice(sqlRevue.indexOf("function public.projeter_prescription"), sqlRevue.indexOf("─── 2."))
    .matchAll(/'([a-zA-Z_]+)',/g)].map((m) => m[1]));
  const manquent = [...champsTs].filter((c) => !champsSql.has(c));
  verdict("R2 · la projection SQL porte les mêmes champs que TypeScript", manquent.length === 0,
    manquent.join(", ") || "comparées à l'identique sur les 54 compositions par `check:prescription-sql`");
  verdict("R2 · un exercice chronométré garde son déclenchement", projeterPrescription(composerEtape("Cardio / HIIT", { lieu: "poids", orientation: "general", niveau: null, version: 1 }))
    .filter((x) => /^\d+(s| min)$/.test(x.reps)).every((x) => typeof x.auto === "number" && x.auto > 0), "auto = durée");

  /* Le journal. */
  const marques = { 0: { 0: { statut: "terminee" as const, validation: "bouton" as const, dureeS: null } } };
  const lj = lignesDuJournal(proj, marques);
  verdict("R2 · le journal recopie la prescription de départ",
    lj[0].exercice_cle === proj[0].prescription!.cle && lj[0].statut_prescrit === "repere"
      && lj[0].reps_min_prescrites === 6 && lj[0].reps_max_prescrites === 10 && lj[0].reps_declarees === null,
    "statut, fonction, fourchette ; aucune répétition réelle déduite du bouton");
  const ancien = lignesDuJournal([{ name: "Squat", sets: 1, reps: "10", rest: 60, tip: "", benefit: "", muscles: [] }], {});
  verdict("R2 · une séance sans prescription garde le journal de R1",
    ancien[0].statut_prescrit === null && ancien[0].reps_min_prescrites === null && ancien[0].exercice_cle === "squat", "rien d'inventé");

  /* Le chemin. */
  const journee = lire1("src/hooks/useJournee.ts");
  const fin = lire1("src/lib/finSeance.ts");
  const plan = lire1("src/lib/planning.ts");
  verdict("R2 · le contenu d'une étape vient de son modèle, plus d'un tirage",
    !plan.includes("export function instanceDeLEtape") && journee.includes("projeterPrescription(modeleDeLEtapeAffichee.lignes)") && !/instanceDeLEtape\(/.test(journee),
    "`instanceDeLEtape` supprimée");
  verdict("R2 · la prescription se fige au lancement et voyage avec lui",
    /* R4 · la copie figée porte désormais les cibles acceptées recopiées. */
    journee.includes("prescription: lignesFigees.map((l) => ({ ...l })),") && journee.includes("const brutes = appliquerCibles(c.modele.lignes,")
      && journee.includes("const pleines = sit.liste;")
      && journee.includes(": allegerZone ? allegerPourZone(pleines, allegerZone) : pleines;")
      && journee.includes("modeleId: c.modele.modeleId,"),
    "dans la cible, donc dans l'attente locale");
  verdict("R2 · la fermeture écrit la copie figée, jamais une recomposition",
    fin.includes("if (cible.prescription?.length)") && fin.includes("cible.prescription);") && !/composerEtape|modeleDeLEtape/.test(fin),
    "ecrire_occurrence, en une transaction");
  verdict("R2 · dater une étape écrit l'occurrence ET sa prescription ensemble",
    journee.includes("statut: \"prevue\"") && journee.includes("}, c.modele.modeleId, appliquerCibles(c.modele.lignes, c.cibles ?? [], c.rang));") && journee.includes("appliquerRegleDuJour(user.id, date, r.id)"),
    "et la règle repos/séance s'applique comme ailleurs");
  /* Tour 22 · 3 · déplacer ne change QUE la date. Le lieu actuel est
     « maison » ; la réservation a été préparée en salle. */
  {
    const preparee = { id: "i1", date: "2026-10-08", type: "Force", title: "Push", difficulty: "Intermédiaire",
      location: "salle" as const, adaptationId: "a1", etapeId: "e1", provenanceId: "e1", rang: 4,
      exerciseList: [{ name: "Développé couché", sets: 4, reps: "6-12", rest: 120 }], status: "planned" as const };
    const bougee = deplacerReservation(preparee, "2026-10-10");
    const { date: d1, ...avant } = preparee;
    const { date: d2, ...apres } = bougee;
    verdict("R2 · déplacer une réservation ne change que sa date",
      d1 === "2026-10-08" && d2 === "2026-10-10" && JSON.stringify(avant) === JSON.stringify(apres) && preparee.date === "2026-10-08",
      `lieu ${bougee.location}, adaptation ${bougee.adaptationId}, ${bougee.exerciseList.length} exercice(s)`);
    const dater = journee.slice(journee.indexOf("const daterEtape"), journee.indexOf("return {\n    etat,"));
    verdict("R2 · dater une étape déjà posée la DÉPLACE, sans reconstruire son contexte",
      (dater.match(/deplacerReservation\((dejaPosee|relue), date\)/g) ?? []).length === 2
        && !dater.includes("intentionDeLEtape(")
        && !/gen\?\.|levelToDifficulty/.test(dater.slice(dater.indexOf("UN DÉPLACEMENT NE CHANGE QUE LA DATE"))),
      "ni lieu, ni difficulté, ni adaptation relus des réglages");
  }
  /* Tour 22 · 4 · une lecture de modèle ratée : le VRAI lecteur, un faux client. */
  {
    type Rep = { data: unknown; error: { code?: string; message: string } | null };
    const client = (rep: Rep) => {
      const ch: Record<string, unknown> = {};
      for (const m of ["select", "eq"]) ch[m] = () => ch;
      ch.maybeSingle = () => Promise.resolve(rep);
      return { from: () => ch } as unknown as Parameters<typeof modeleDeLEtape>[2];
    };
    const e = { id: "e1", nom: "Push" };
    const ctx = { lieu: "salle" as const, orientation: "masse" as const, niveau: null, version: 1 };
    const panne = await modeleDeLEtape(e, ctx, client({ data: null, error: { message: "timeout" } }));
    const absente = await modeleDeLEtape(e, ctx, client({ data: null, error: { code: "PGRST205", message: "no table" } }));
    const rien = await modeleDeLEtape(e, ctx, client({ data: null, error: null }));
    const vide = await modeleDeLEtape(e, ctx, client({ data: { id: "m1", etape_exercices: [] }, error: null }));
    verdict("R2 · une lecture de modèle ratée ne compose rien à sa place",
      panne === null && vide === null, `panne → ${panne === null ? "null" : "composé"} · modèle sans lignes → ${vide === null ? "null" : "composé"}`);
    verdict("R2 · table absente ou aucun modèle écrit : la composition stable",
      !!absente && absente.modeleId === null && absente.lignes.length > 0 && JSON.stringify(rien?.lignes) === JSON.stringify(absente.lignes),
      `${absente?.lignes.length} lignes, identiques dans les deux cas`);
  }
  /* Tour 22 · 1 · une étape à jour avec le modèle de la précédente n'est pas
     un contexte vérifié. Le VRAI `avecEtapeVerifiee`, la vraie empreinte. */
  {
    const ctx = { lieu: "salle" as const, orientation: "masse" as const, niveau: null, version: 1 };
    const mod = (etapeId: string, nom: string, rang: number): ModeleDeLOccurrence =>
      ({ modeleId: `m-${etapeId}`, lignes: composerEtape(nom, ctx), etapeId, rang, lieu: "salle" });
    const A = mod("eA", "Push", 1);
    const B = mod("eB", "Pull", 2);
    const contexte = (etapeId: string, nom: string, rang: number, m: ModeleDeLOccurrence) => ({
      programmeId: "p", etapeId, rang, nom, adaptationId: null, masquees: [] as string[],
      prescription: empreinteModele(m), modele: m });
    let lancees: string[] = [];
    const lancer = (c: { modele: ModeleDeLOccurrence }) => { lancees.push(c.modele.etapeId); };
    /* L'écran a l'étape B et encore le modèle de A ; la base dit B avec B. */
    const melange = contexte("eB", "Pull", 2, A);
    const r1 = await avecEtapeVerifiee(melange, async () => contexte("eB", "Pull", 2, B), lancer);
    verdict("R2 · étape B affichée avec le modèle de A : aucune action",
      !r1.ok && r1.raison === "changee" && lancees.length === 0, JSON.stringify(r1));
    /* La lecture du modèle B est suspendue : le relire lève. */
    const r2 = await avecEtapeVerifiee(contexte("eA", "Push", 1, A), async () => { throw new Error("modele_illisible"); }, lancer);
    verdict("R2 · modèle illisible au moment du geste : refus", !r2.ok && r2.raison === "illisible" && lancees.length === 0, JSON.stringify(r2));
    /* A → B pendant la lecture : l'écran montre encore A. */
    const r3 = await avecEtapeVerifiee(contexte("eA", "Push", 1, A), async () => contexte("eB", "Pull", 2, B), lancer);
    verdict("R2 · l'étape a changé (A → B) : aucune action avec le modèle de A", !r3.ok && lancees.length === 0, JSON.stringify(r3));
    /* Même étape, autre lieu : autre prescription. */
    const r4 = await avecEtapeVerifiee(contexte("eB", "Pull", 2, B), async () => contexte("eB", "Pull", 2, { ...B, lieu: "poids", lignes: composerEtape("Pull", { ...ctx, lieu: "poids" }) }), lancer);
    verdict("R2 · même étape, prescription d'un autre lieu : refus", !r4.ok && lancees.length === 0, JSON.stringify(r4));
    lancees = [];
    const r5 = await avecEtapeVerifiee(contexte("eB", "Pull", 2, B), async () => contexte("eB", "Pull", 2, mod("eB", "Pull", 2)), lancer);
    verdict("R2 · contexte confirmé : le lancement part avec le modèle RELU de B", r5.ok && lancees.join() === "eB", lancees.join() || "rien");

    /* Le chemin dans le hook. */
    const lecture = journee.slice(journee.indexOf("const charger = useCallback"), journee.indexOf("useEffect(() => { void charger(); }"));
    verdict("R2 · l'étape n'est publiée qu'avec son modèle, après la dernière lecture",
      /* 2026-10-20 · le modèle, la variété et la réservation se lisent en
         parallèle (Promise.all) : la règle reste « lu avant publié ». */
      lecture.indexOf("modeleDeLEtape(") > 0 && lecture.indexOf("modeleDeLEtape(") < lecture.indexOf("setEtape(suivante)")
        && lecture.lastIndexOf("if (!derniere()) return;", lecture.indexOf("setEtape(suivante)")) > lecture.indexOf("reservationDeLOccurrence(")
        /* R7 · le modèle devient la prescription de CETTE occurrence. */
        && /setModele\(suivante && lu && variete\s*\? modeleDeLOccurrence\(lu, suivante, ctxModele, variete, actif\?\.cycle\.length \?\? 1\)/.test(lecture),
      "une réponse arrivée en retard ne publie rien");
    const gestes = journee.slice(journee.indexOf("type ContexteHook"), journee.indexOf("return {\n    etat,"));
    verdict("R2 · les gestes utilisent le modèle RELU, jamais celui de l'écran",
      gestes.includes("prescription: empreinteModele(frais)") && gestes.includes("if (!lu) throw new Error(\"modele_illisible\")")
        && gestes.includes("modele.etapeId === etape.id") === false && !/[^.]modele\.(lignes|modeleId)/.test(gestes.slice(gestes.indexOf("const lancer = useCallback"))),
      "`c.modele` partout ; un contexte sans modèle de CETTE étape n'existe pas");
    verdict("R2 · un modèle d'une autre étape n'est jamais affiché comme le sien",
      journee.includes("modele && modele.etapeId === etape.id && modele.rang === etape.rang ? modele : null"), "ni projeté, ni lancé");
  }
  verdict("R2 · le modèle naît avec le programme",
    lire1("src/lib/programme.ts").includes("await ecrireModelesDuCycle("), "à la création, pour le lieu connu");

  /* La base, en lisant le SQL. */
  const sansCom = sqlR2.replace(/\/\*[\s\S]*?\*\//g, "");
  verdict("R2 · SQL · aucune écriture directe sur les modèles et les prescriptions",
    !/for (insert|update|delete|all)/i.test(sansCom.slice(sansCom.indexOf("4. Droits"))) && !/create policy[^;]*for (insert|update|delete|all)/i.test(sansCom),
    "lecture seule ; les fonctions écrivent");
  verdict("R2 · SQL · une charge inconnue n'est jamais zéro",
    sqlR2.includes("check (charge_cible is null or charge_cible > 0)") && sqlR2.includes("check ((charge_cible is null) = (charge_origine = 'aucune'))"),
    "nulle tant qu'aucune origine");
  verdict("R2 · SQL · rejouer la préparation ne recalcule pas les lignes",
    sqlR2.includes("return jsonb_build_object('resultat', 'deja', 'id', v_id, 'rang', v_rang);"), "on rend l'occurrence existante");
  verdict("R2 · SQL · la projection est écrite avec les lignes, par la même fonction",
    sqlR2.includes("public.projeter_prescription(v_lignes),"), "exercise_list n'est jamais fournie par le client");
  verdict("R2 · SQL · un contenu qui change emporte sa prescription, explicitement",
    sqlR2.includes("new.exercise_list is distinct from old.exercise_list") && sqlR2.includes("delete from public.occurrence_exercices where intention_id = old.id"),
    "jamais une liste qui contredit des lignes restées en base");
  /* Le remplissage des programmes déjà actifs a été GÉNÉRÉ depuis la
     composition version 1 (par `scripts/r2-remplissage.ts`, retiré le
     2026-10-27) et collé le 2026-10-05 : 65 modèles écrits en version 1
     en base au 2026-10-27. Depuis la version 2, ce fichier est de
     l'histoire. Il ne bouge plus et ne se régénère plus : le régénérer
     réécrirait une migration déjà collée. */
  const remplissage = lire1("supabase/migrations/20261005_r2_modeles_existants.sql");
  verdict("R2 · le remplissage des programmes existants reste celui qui a été collé (version 1, figé)",
    createHash("sha256").update(remplissage).digest("hex").slice(0, 16) === "9847751d373aae86" && remplissage.includes("(version 1)"),
    "une migration collée ne se réécrit pas");
  verdict("R2 · SQL · un modèle écrit ne se recompose pas",
    sqlR2.includes("on conflict (programme_seance_id, lieu) do nothing") && sqlR2.includes("'cree', false"), "idempotent");
}

/* ═══════════════════════════ R3 · le tunnel déclare ═══════════════════════════ */
{
  const lire1 = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const S = await import("@/lib/saisieSerie");
  const R = await import("@/lib/remplacement");

  /* La charge : jamais zéro, jamais inventée. */
  verdict("R3 · une charge vide, nulle ou négative est inconnue, jamais zéro",
    S.chargeSaisie("") === null && S.chargeSaisie(0) === null && S.chargeSaisie("-5") === null && S.chargeSaisie(null) === null, "null");
  verdict("R3 · une charge exacte s'écrit (1,25 kg, une virgule française)",
    S.chargeSaisie("1,25") === 1.25 && S.chargeSaisie("62.5") === 62.5 && S.chargeSaisie(7) === 7, "le pas n'est qu'un raccourci");
  verdict("R3 · descendre sous un pas rend la charge inconnue, pas zéro",
    S.crancherCharge(2.5, "totale", -1) === null && S.crancherCharge(null, "totale", -1) === null && S.crancherCharge(null, "par_haltere", 1) === 1,
    "− depuis 2,5 → inconnue");
  verdict("R3 · les pas de saisie : 2,5 kg (totale, assistance), 1 kg par haltère",
    S.pasDeCharge("totale") === 2.5 && S.pasDeCharge("assistance") === 2.5 && S.pasDeCharge("par_haltere") === 1, "");
  verdict("R3 · le bouton dit ce qui sera enregistré",
    S.libelleFait(10, 60, "totale") === "Fait · 10 × 60 kg"
      && S.libelleFait(10, 16, "par_haltere") === "Fait · 10 × 16 kg par haltère"
      && S.libelleFait(8, 20, "assistance") === "Fait · 8 · assistance 20 kg"
      && S.libelleFait(10, null, "totale") === "Fait · 10"
      && S.libelleFait(12, 30, "poids_du_corps") === "Fait · 12", "maquette 07, écran 02");
  verdict("R3 · la ligne du repos", S.libelleEnregistre(2, 10, 62.5, "totale") === "Série 2 · 10 × 62,5 kg", "écran 03");
  verdict("R3 · la fourchette sous la cible", S.libelleFourchette(8, 12) === "8 à 12 reps" && S.libelleFourchette(10, 10) === null, "");
  verdict("R3 · les kilos ne concernent que totale, par haltère et assistance",
    S.chargeReglable("totale") && S.chargeReglable("par_haltere") && S.chargeReglable("assistance")
      && !S.chargeReglable("poids_du_corps") && !S.chargeReglable(null), "écran 07");

  /* Qui déclare : seulement un exercice prescrit en répétitions. */
  const pushHalteres = projeterPrescription(composerEtape("Push", { lieu: "halteres", orientation: "masse", niveau: null, version: 1 }));
  const gainage = projeterPrescription(composerEtape("Full Body", { lieu: "poids", orientation: "general", niveau: null, version: 1 }))
    .find((e) => e.auto);
  verdict("R3 · un exercice prescrit en répétitions déclare", S.declareDesRepetitions(pushHalteres[0]), "");
  verdict("R3 · un exercice chronométré ne déclare rien", !!gainage && !S.declareDesRepetitions(gainage), "anneau et 3-2-1 inchangés");
  verdict("R3 · un exercice du catalogue ne déclare rien",
    !S.declareDesRepetitions({ name: "Pompes", sets: 3, reps: "12", rest: 60, tip: "", benefit: "", muscles: [] }), "tunnel identique");

  /* Les équivalents : même fonction, même lieu, même mesure. */
  let fautes = 0, cas = 0;
  for (const lieu of ["poids", "halteres", "salle"] as const) {
    const dispo = new Set(exercicesDisponibles(lieu).map((e) => e.name));
    for (const nomEtape of Object.keys(BANQUE[lieu])) {
      for (const ex of projeterPrescription(composerEtape(nomEtape, { lieu, orientation: "general", niveau: null, version: 1 }))) {
        const mesure = ex.auto ? "duree" : "reps";
        for (const e of R.equivalents({ fonction: ex.prescription!.fonction, mesure, lieu, cleActuelle: ex.prescription!.cle })) {
          cas++;
          const lib = trouverExercice(e.nom);
          if (PROPRIETES[e.nom]?.fonction !== ex.prescription!.fonction || !dispo.has(e.nom) || !lib
            || (lib.mode === "temps" ? "duree" : "reps") !== mesure || e.cle === ex.prescription!.cle || cleExercice(e.nom) !== e.cle) fautes++;
        }
      }
    }
  }
  verdict(`R3 · chaque équivalent a la même fonction, le même lieu, la même mesure et une clé (${cas} cas)`, fautes === 0 && cas > 0, `${fautes} faute(s)`);
  verdict("R3 · un exercice chronométré ne reçoit jamais un équivalent en répétitions",
    R.equivalents({ fonction: "gainage", mesure: "duree", lieu: "poids", cleActuelle: "gainage" }).every((e) => trouverExercice(e.nom)?.mode === "temps"), "");
  verdict("R3 · sans lieu connu, on cherche au lieu le plus sobre où l'exercice se fait",
    R.lieuPourEquivalents(null, "Pompes") === "poids" && R.lieuPourEquivalents("salle", "Pompes") === "salle", "prudent, jamais faux");

  /* L'identité série par série : A, B, C, puis retour à A. */
  const A = pushHalteres[0];
  const B = { cle: "pompes", nom: "Pompes", chargeType: "poids_du_corps" as const };
  const C = { cle: "developpeinclinehalteres", nom: "Développé incliné haltères", chargeType: "par_haltere" as const };
  const prevuA = R.exercicePrevu(A)!;
  let rem = R.remplacer(A, 0, {}, B);
  rem = R.remplacer(A, 0, rem, C);
  const marques: MarquesSeance = { 0: {
    0: { statut: "terminee", validation: "bouton", dureeS: null, reps: 10, charge: 16, exercice: prevuA },
    1: { statut: "terminee", validation: "bouton", dureeS: null, reps: 12, charge: null, exercice: B },
    2: { statut: "terminee", validation: "bouton", dureeS: null, reps: 9, charge: 14, exercice: C },
  } };
  const lignes3 = lignesDuJournal([{ ...A, sets: 4 }], marques, rem);
  verdict("R3 · A, B puis C restent trois faits distincts",
    lignes3[0].exercice_cle === prevuA.cle && lignes3[1].exercice_cle === "pompes" && lignes3[2].exercice_cle === C.cle, "rien n'est écrasé");
  verdict("R3 · chaque série garde son type de charge et ses valeurs",
    lignes3[0].charge === 16 && lignes3[0].charge_type === "par_haltere" && lignes3[1].charge === null
      && lignes3[1].charge_type === "poids_du_corps" && lignes3[1].reps_declarees === 12 && lignes3[2].charge === 14, "");
  verdict("R3 · l'exercice prévu se note seulement quand un autre a été fait",
    lignes3[0].exercice_prevu_cle === null && lignes3[1].exercice_prevu_cle === prevuA.cle && lignes3[3].exercice_prevu_cle === prevuA.cle, "");
  verdict("R3 · la série restante suit le remplacement courant, sans rien déclarer",
    lignes3[3].exercice_cle === C.cle && lignes3[3].statut === "non_atteinte" && lignes3[3].reps_declarees === null && lignes3[3].charge === null, "");
  const retour = R.remplacer(A, 0, rem, prevuA);
  verdict("R3 · revenir à A efface le remplacement, sans lui rendre de charge",
    !(0 in retour) && lignesDuJournal([{ ...A, sets: 4 }], marques, retour)[3].exercice_cle === prevuA.cle, "");
  verdict("R3 · une série sans prescription n'affirme rien, même marquée avec des valeurs",
    lignesDuJournal([{ name: "Pompes", sets: 1, reps: "12", rest: 60, tip: "", benefit: "", muscles: [] }],
      { 0: { 0: { statut: "terminee", validation: "bouton", dureeS: null, reps: 12, charge: 20 } } })
      .every((l) => l.reps_declarees === null && l.charge === null && l.charge_type === null && l.exercice_prevu_cle === null), "catalogue identique à R1");
  verdict("R3 · « Changer » disparaît quand aucune série ne reste, et n'existe pas hors prescription",
    R.peutChanger(A, 0) && R.peutChanger(A, A.sets - 1) && !R.peutChanger(A, A.sets)
      && !R.peutChanger({ name: "Pompes", sets: 3, reps: "12", rest: 60, tip: "", benefit: "", muscles: [] }, 0), "");

  /* ── Tour 27 · les transitions, rejouées passage par passage ──
     Chaque boucle imite les passages de l'effet React : elle demande au
     module ce qu'il a le droit de faire, applique la réponse, et s'arrête
     quand l'effet s'arrêterait (il ne repasse qu'au changement d'une de
     ses dépendances). */
  const T = await import("@/lib/transitionsTunnel");
  type Repos = { restant: number; correction: boolean; vibree: boolean; enRepos: boolean; vibrations: number; reprises: number };
  const passerRepos = (r: Repos) => {
    for (let i = 0; i < 200 && r.enRepos; i++) {
      const pas = T.pasDuRepos({ restant: r.restant, enPause: false, correctionOuverte: r.correction, vibree: r.vibree });
      if (pas.action === "attendre") return;
      if (pas.action === "decompter") { r.restant--; continue; }
      if (pas.vibrer) { r.vibrations++; r.vibree = true; }
      if (!pas.reprendre) return;
      r.reprises++; r.enRepos = false; return;
    }
  };
  for (const fermeture of ["enregistrer", "annuler"] as const) {
    const r: Repos = { restant: 3, correction: true, vibree: false, enRepos: true, vibrations: 0, reprises: 0 };
    passerRepos(r);                      // le repos arrive à zéro, correction ouverte
    const bloque = r.restant === 0 && r.enRepos && r.reprises === 0 && r.vibrations === 1;
    passerRepos(r); passerRepos(r);      // d'autres rendus pendant la correction
    const toujours = r.enRepos && r.reprises === 0 && r.vibrations === 1;
    r.correction = false;                // enregistrer ou annuler ferme la correction
    passerRepos(r); passerRepos(r);      // l'effet repasse, puis un rendu de plus
    verdict(`R3 · repos à zéro, correction ouverte puis « ${fermeture} » : une vibration, une seule reprise`,
      bloque && toujours && r.reprises === 1 && r.vibrations === 1 && !r.enRepos, `${r.vibrations} vibration(s), ${r.reprises} reprise(s)`);
  }
  {
    const r: Repos = { restant: 2, correction: false, vibree: false, enRepos: true, vibrations: 0, reprises: 0 };
    passerRepos(r);
    verdict("R3 · sans correction, le repos reprend seul, une fois", r.reprises === 1 && r.vibrations === 1, "");
  }

  type Effort = { prep: number; restant: number; choix: boolean; validees: number };
  const passerEffort = (e: Effort, chrono = true) => {
    for (let i = 0; i < 200; i++) {
      const pas = T.pasDeLEffort({ enPause: false, choixOuvert: e.choix, prep: e.prep, chronometre: chrono, restant: e.restant });
      if (pas === "attendre") return;
      if (pas === "decompter_prep") { e.prep--; continue; }
      if (pas === "decompter") { e.restant--; continue; }
      e.validees++; return;
    }
  };
  const pasUnASeconde = (e: Effort) => {   // une seule seconde du chrono
    const pas = T.pasDeLEffort({ enPause: false, choixOuvert: e.choix, prep: e.prep, chronometre: true, restant: e.restant });
    if (pas === "decompter") e.restant--;
    if (pas === "decompter_prep") e.prep--;
  };
  {
    const ici = { emplacement: 0, serie: 1 };
    const e: Effort = { prep: 0, restant: 1, choix: true, validees: 0 };   // ouvert à une seconde de la fin
    passerEffort(e); passerEffort(e); passerEffort(e);
    const fige = e.validees === 0 && e.restant === 1;
    // « Remplacer » : le choix vaut pour la série d'ouverture, le chrono repart avec le 3-2-1.
    const applique = T.choixApplicable(ici, { ...ici, enEffort: true });
    e.choix = false; e.prep = 3; e.restant = 30;
    passerEffort(e);
    verdict("R3 · chrono suspendu derrière « Changer » puis « Remplacer » : aucune série validée derrière le panneau",
      fige && applique && e.validees === 1 && e.restant === 0, "une seule validation, après le 3-2-1 et l'effort entier");
  }
  {
    const e: Effort = { prep: 0, restant: 1, choix: true, validees: 0 };
    passerEffort(e);
    const fige = e.validees === 0;
    e.choix = false;                         // « Annuler » : on reprend où on en était
    pasUnASeconde(e);
    const reprend = e.restant === 0 && e.validees === 0;
    passerEffort(e);
    verdict("R3 · chrono suspendu derrière « Changer » puis annulé : il reprend à la même seconde, une validation",
      fige && reprend && e.validees === 1, "");
  }
  {
    const e: Effort = { prep: 2, restant: 30, choix: true, validees: 0 };
    passerEffort(e);
    verdict("R3 · le 3-2-1 est suspendu aussi", e.prep === 2 && e.validees === 0, "");
  }
  verdict("R3 · un choix ouvert sur une série ne s'applique pas à la suivante, ni à l'exercice suivant, ni au repos",
    !T.choixApplicable({ emplacement: 0, serie: 1 }, { emplacement: 0, serie: 2, enEffort: true })
      && !T.choixApplicable({ emplacement: 0, serie: 2 }, { emplacement: 1, serie: 0, enEffort: true })
      && !T.choixApplicable({ emplacement: 0, serie: 1 }, { emplacement: 0, serie: 1, enEffort: false })
      && T.choixApplicable({ emplacement: 0, serie: 1 }, { emplacement: 0, serie: 1, enEffort: true }), "");

  {
    /* Dernière série, cible 10, 7 faites : réglées avant « Fait », un seul
       journal, la prescription intacte. */
    const ex = { ...A, sets: 3 };
    const saisie = { emplacement: 0, serie: 2, reps: S.crancherReps(S.crancherReps(S.crancherReps(10, -1), -1), -1) };
    const reps = T.repsADeclarer(S.cibleReps(ex), saisie, { emplacement: 0, serie: 2 });
    const m: MarquesSeance = { 0: {
      0: { statut: "terminee", validation: "bouton", dureeS: null, reps: 10, charge: 16, exercice: prevuA },
      1: { statut: "terminee", validation: "bouton", dureeS: null, reps: 10, charge: 16, exercice: prevuA },
      2: { statut: "terminee", validation: "bouton", dureeS: null, reps, charge: 16, exercice: prevuA },
    } };
    const l = lignesDuJournal([ex], m);
    verdict("R3 · dernière série réglée à 7 avant « Fait » : le journal dit 7, la prescription ne bouge pas",
      reps === 7 && l.length === 3 && l[2].reps_declarees === 7 && l[2].reps_prescrites === S.cibleReps(ex)
        && l[2].reps_min_prescrites === ex.prescription?.reps_min && l[2].reps_max_prescrites === ex.prescription?.reps_max
        && S.libelleFait(reps!, 16, "par_haltere") === "Fait · 7 × 16 kg par haltère", `${l[2].reps_declarees} déclarée(s)`);
    verdict("R3 · une saisie de répétitions ne vaut que pour sa série",
      T.repsADeclarer(10, { emplacement: 0, serie: 1, reps: 7 }, { emplacement: 0, serie: 2 }) === 10
        && T.repsADeclarer(10, { emplacement: 0, serie: 1, reps: 7 }, { emplacement: 1, serie: 1 }) === 10
        && T.repsADeclarer(10, null, { emplacement: 0, serie: 0 }) === 10, "");
  }

  /* Le chemin, en lisant le source. */
  const tunnel = lire1("src/components/WorkoutGuideModal.tsx");
  verdict("R3 · le repos demande sa décision à `pasDuRepos`, et se relance quand la correction se ferme",
    /pasDuRepos\(\{ restant: restCountdown, enPause: paused, correctionOuverte: !!correction, vibree: finReposVibreeRef\.current \}\)/.test(tunnel)
      && /if \(pas\.vibrer\)[\s\S]{0,120}if \(!pas\.reprendre\) return;/.test(tunnel)
      && tunnel.includes("}, [phase, restCountdown, paused, restMode, correction]);"), "");
  verdict("R3 · l'effort demande sa décision à `pasDeLEffort`, choix ouvert compris (3-2-1 et chrono)",
    (tunnel.match(/pasDeLEffort\(\{ enPause: paused, choixOuvert, prep,/g) ?? []).length === 2
      && tunnel.includes("}, [phase, prep, paused, choixOuvert, cur, autoCountdown]);")
      && tunnel.includes("}, [phase, autoCountdown, hiitSub, cur, paused, prep, choixOuvert]);"), "");
  verdict("R3 · « Changer » retient sa série et refuse un choix devenu périmé",
    tunnel.includes("setChanger({ emplacement: exerciseIdx, serie: setIdx, choisi: null })")
      && /appliquerRemplacement = \(ouvert: PositionTunnel, par: Equivalent\) => \{\s*\/\*[\s\S]{0,200}\*\/\s*if \(!choixApplicable\(ouvert,/.test(tunnel)
      && tunnel.includes("appliquerRemplacement(ouvert, changer.choisi)"), "");
  verdict("R3 · « Fait » déclare les répétitions réglées avant la validation",
    /completeSet = useCallback[\s\S]{0,600}repsADeclarer\(cibleReps\(pr\), repsSaisie,/.test(tunnel)
      && tunnel.includes("libelleFait(repsCur, chargeCur, typeCharge)"), "bouton et journal disent la même chose");
  verdict("R3 · « À chaque fois » n'est pas proposé avant d'avoir un effet (R7)", !/À chaque fois/.test(tunnel), "");
  verdict("R3 · un remplacement repart d'une charge inconnue",
    /appliquerRemplacement = [\s\S]{0,700}setChargeCourante\(c => \(\{ \.\.\.c, \[emplacement\]: null \}\)\)/.test(tunnel), "jamais héritée");
  verdict("R3 · le journal reçoit les remplacements courants", /marques: doneMap,\s*remplacements,/.test(tunnel), "");
  verdict("R3 · la série validée garde l'exercice réellement fait",
    /completeSet = useCallback[\s\S]{0,900}exercice: exo/.test(tunnel), "");
  verdict("R3 · aucune charge reprise d'un historique en R3",
    !/series_realisees|historique/.test(lire1("src/lib/saisieSerie.ts").replace(/\/\*[\s\S]*?\*\//g, "")), "c'est R4");

  /* La migration. */
  const sql3 = lire1("supabase/migrations/20261006_r3_charges.sql");
  verdict("R3 · SQL · la charge, son unité et son type sont recopiés",
    sql3.includes("charge, charge_unite, charge_type\n  )") && sql3.includes("case when s.charge > 0 then 'kg' end"), "");
  verdict("R3 · SQL · les protections de R1 restent",
    sql3.includes("raise exception 'proprietaire_different'") && sql3.includes("return jsonb_build_object('id', v_id, 'deja', true);")
      && sql3.includes("on conflict (user_id, lancement_id) where lancement_id is not null do nothing")
      && sql3.includes("revoke all on function public.enregistrer_seance(jsonb) from public, anon;"), "propriétaire, rejeu, droits");
}

/* ═══════════════════════════ R4 · la progression ═══════════════════════════ */
{
  const lire1 = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const G = await import("@/lib/progression");
  const pres = (o: Partial<import("@/lib/progression").PrescriptionExercice> = {}) => ({
    cle: "developpecouchehalteres", statut: "repere" as const, charge_type: "par_haltere" as const,
    reps_min: 8, reps_max: 12, reps_cible: 10, series: 3, ...o,
  });
  const serie = (reps: number, charge: number | null = 16, o: Record<string, unknown> = {}) => ({
    exercice_cle: "developpecouchehalteres", statut: "terminee" as const, validation: "bouton",
    reps_declarees: reps, charge, charge_type: "par_haltere", ...o,
  });
  const trois = (r: number, c: number | null = 16) => [serie(r, c), serie(r, c), serie(r, c)];

  // comparabilité
  verdict("R4 · comparable : trois séries pleines à la même charge", G.comparer(trois(10), pres()).comparable, "");
  verdict("R4 · non comparable : A → B → A", !G.comparer([serie(10), serie(10, null, { exercice_cle: "pompes", charge_type: "poids_du_corps" }), serie(10)], pres()).comparable, "tour 29");
  verdict("R4 · non comparable : une série non faite", !G.comparer([serie(10), serie(10), { ...serie(10), statut: "non_atteinte" as const, reps_declarees: null }], pres()).comparable, "");
  verdict("R4 · non comparable : un minuteur au lieu du bouton", !G.comparer([serie(10), serie(10), serie(10, 16, { validation: "minuteur_fini" })], pres()).comparable, "");
  verdict("R4 · non comparable : charges mêlées", !G.comparer([serie(10, 16), serie(10, 14), serie(10, 16)], pres()).comparable, "");
  verdict("R4 · non comparable : charge inconnue", !G.comparer(trois(10, null), pres()).comparable, "");
  verdict("R4 · non comparable : nombre de séries différent", !G.comparer(trois(10), pres({ series: 4 })).comparable, "");
  verdict("R4 · non comparable : autre type de charge", !G.comparer(trois(10), pres({ charge_type: "totale" })).comparable, "");

  // la question et le calcul partagent leurs critères
  const cas: [string, ReturnType<typeof trois>, ReturnType<typeof pres>][] = [
    ["sous la cible", [serie(10), serie(9), serie(10)], pres()],
    ["dans la fourchette", trois(10), pres()],
    ["haut de fourchette", trois(12), pres()],
    ["seule la dernière au haut", [serie(10), serie(10), serie(12)], pres()],
    ["complémentaire", trois(12), pres({ statut: "complementaire" })],
    ["poids du corps au haut", trois(12, null).map((x) => ({ ...x, charge_type: "poids_du_corps" })), pres({ charge_type: "poids_du_corps" })],
    ["poids du corps dans la fourchette", trois(10, null).map((x) => ({ ...x, charge_type: "poids_du_corps" })), pres({ charge_type: "poids_du_corps" })],
  ];
  let accord = 0;
  for (const [, ser, p] of cas) {
    const q = G.questionUtile(ser, p);
    const prop = G.prochaineCible(ser, p, "1_2", 2);
    if (q === (prop !== null)) accord++;
  }
  verdict(`R4 · la question est posée exactement quand une proposition est possible (${cas.length} cas)`, accord === cas.length, `${accord}/${cas.length}`);
  verdict("R4 · seule la dernière série au haut : pas de hausse de charge", G.prochaineCible([serie(10), serie(10), serie(12)], pres(), "3_plus", 2)?.genre === "reps", "tour 29");
  verdict("R4 · sous la cible : on garde, aucune baisse", G.prochaineCible([serie(10), serie(9), serie(10)], pres(), "3_plus", 2) === null, "");

  // marge
  for (const m of ["aucune", "inconnue", null] as const) {
    verdict(`R4 · marge ${m ?? "ignorée"} : rien n'est proposé`, G.prochaineCible(trois(12), pres(), m, 2) === null, "");
  }

  // hausse de charge
  const h = G.prochaineCible(trois(12), pres(), "1_2", 2);
  verdict("R4 · haut de fourchette avec marge : un cran, répétitions au bas", h?.genre === "charge" && h.chargeProposee === 18 && h.repsCible === 8, JSON.stringify(h));
  const sansCran = G.prochaineCible(trois(12), pres(), "1_2", null);
  verdict("R4 · sans cran confirmé : choisir la prochaine charge, aucune valeur inventée", sansCran?.genre === "charge" && sansCran.chargeProposee === null, JSON.stringify(sansCran));
  verdict("R4 · le cran confirmé est l'écart choisi", G.cranConfirme(16, 17.5, "par_haltere") === 1.5 && G.cranConfirme(16, 16, "par_haltere") === null && G.cranConfirme(16, 14, "par_haltere") === null, "");
  verdict("R4 · une charge choisie qui ne progresse pas n'est pas acceptée", G.cibleAcceptee(sansCran!, 16, "par_haltere") === null && G.cibleAcceptee(sansCran!, 17, "par_haltere")?.cran === 1, "");
  {
    const c19 = G.cibleAcceptee(h!, 19, "par_haltere"), cDefaut = G.cibleAcceptee(h!, null, "par_haltere");
    verdict("R4 · avec un cran connu, la charge proposée reste corrigeable avant d'accepter",
      c19?.charge === 19 && c19.cran === 3 && cDefaut?.charge === 18 && cDefaut.cran === 2, `tour 30 · ${JSON.stringify([c19, cDefaut])}`);
  }

  // assistance
  const as = (r: number, c: number) => [0, 1, 2].map(() => serie(r, c, { charge_type: "assistance" }));
  const a1 = G.prochaineCible(as(12, 20), pres({ charge_type: "assistance" }), "1_2", 5);
  verdict("R4 · en assistance, progresser c'est diminuer l'assistance", a1?.genre === "charge" && a1.chargeProposee === 15, JSON.stringify(a1));
  verdict("R4 · jamais une assistance à zéro ou en dessous", G.prochaineCible(as(12, 5), pres({ charge_type: "assistance" }), "1_2", 5) === null
    && G.prochaineCible(as(12, 4), pres({ charge_type: "assistance" }), "1_2", 5) === null, "");
  verdict("R4 · en assistance, le cran confirmé se lit dans le bon sens", G.cranConfirme(20, 17.5, "assistance") === 2.5 && G.cranConfirme(20, 22, "assistance") === null, "");

  // répétitions
  const rp = G.prochaineCible(trois(10), pres(), "1_2", 2);
  verdict("R4 · dans la fourchette : une répétition de plus, PROPOSÉE", rp?.genre === "reps" && rp.repsCible === 11 && rp.charge === 16, JSON.stringify(rp));
  const pdc = G.prochaineCible(trois(10, null).map((x) => ({ ...x, charge_type: "poids_du_corps" })), pres({ charge_type: "poids_du_corps" }), "3_plus", null);
  verdict("R4 · au poids du corps : des répétitions, sans charge inventée", pdc?.genre === "reps" && pdc.charge === null, JSON.stringify(pdc));
  verdict("R4 · au poids du corps au haut : on garde, sans annoncer de progression",
    G.prochaineCible(trois(12, null).map((x) => ({ ...x, charge_type: "poids_du_corps" })), pres({ charge_type: "poids_du_corps" }), "3_plus", null) === null, "variantes reportées");

  // deux questions au plus, comptées quand elles sont présentées
  {
    let posees: number[] = [];
    posees = G.poserQuestion(posees, 0, true);
    posees = G.poserQuestion(posees, 1, false);
    posees = G.poserQuestion(posees, 3, true);
    posees = G.poserQuestion(posees, 4, true);
    verdict("R4 · au plus deux questions, dans l'ordre où elles se présentent", JSON.stringify(posees) === "[0,3]", JSON.stringify(posees));
    verdict("R4 · une question déjà présentée compte, même si son exercice devient inéligible",
      JSON.stringify(G.poserQuestion([0, 3], 5, true)) === "[0,3]" && JSON.stringify(G.poserQuestion([0, 3], 0, true)) === "[0,3]", "tour 30");
  }

  // historique
  const H = (sess: string, empl: number, serieN: number, charge: number | null, fin: string, o: Record<string, unknown> = {}) => ({
    workout_session_id: sess, emplacement: empl, serie: serieN, exercice_cle: "developpecouchehalteres", statut: "terminee" as const,
    validation: "bouton", reps_declarees: 10, charge, charge_type: "par_haltere", reps_min_prescrites: 8, reps_max_prescrites: 12, termine_le: fin, ...o,
  });
  const PR = (series: number, o: Record<string, unknown> = {}) => ({ cle: "developpecouchehalteres", charge_type: "par_haltere" as const, reps_min: 8, reps_max: 12, series, ...o });
  const hist = [
    H("s2", 0, 1, 12, "2026-10-04T10:00:00Z"), H("s2", 0, 2, 16, "2026-10-04T10:00:00Z"),            // charges mêlées
    H("s3", 0, 1, 10, "2026-10-05T10:00:00Z"),                                                        // une série isolée, incomplète
    H("s3", 0, 2, null, "2026-10-05T10:00:00Z", { statut: "non_atteinte", validation: null }),
    H("s1", 0, 1, 16, "2026-10-01T10:00:00Z"), H("s1", 0, 2, 16, "2026-10-01T10:00:00Z"),            // complète, homogène
  ];
  const ref = G.chargeDeReference(hist, PR(2));
  verdict("R4 · la charge de départ vient de la dernière réalisation complète et homogène, avec sa date",
    ref?.charge === 16 && ref.termineLe === "2026-10-01T10:00:00Z", JSON.stringify(ref));
  verdict("R4 · jamais de référence de charge au poids du corps", G.chargeDeReference(hist, PR(2, { charge_type: "poids_du_corps" })) === null, "");
  {
    /* Tour 30 · A → B → A lu par séances entières : B est là, le groupe est refusé. */
    const aba = [
      H("s9", 0, 1, 16, "2026-10-06T10:00:00Z"),
      H("s9", 0, 2, null, "2026-10-06T10:00:00Z", { exercice_cle: "pompes", charge_type: "poids_du_corps" }),
      H("s9", 0, 3, 16, "2026-10-06T10:00:00Z"),
      H("s1", 0, 1, 14, "2026-10-01T10:00:00Z"), H("s1", 0, 2, 14, "2026-10-01T10:00:00Z"), H("s1", 0, 3, 14, "2026-10-01T10:00:00Z"),
    ];
    verdict("R4 · A → B → A n'est jamais une référence", G.chargeDeReference(aba, PR(3))?.charge === 14, "tour 30");
    const trous = [H("s9", 0, 1, 16, "2026-10-06T10:00:00Z"), H("s9", 0, 3, 16, "2026-10-06T10:00:00Z")];
    verdict("R4 · les séries 1 et 3 seules ne font pas une réalisation complète", G.chargeDeReference(trous, PR(2)) === null, "tour 30");
    /* Tour 31 · la séance historique doit avoir prescrit la même chose. */
    const lourd = [
      ...[1, 2, 3].map((n) => H("s8", 0, n, 120, "2026-10-06T10:00:00Z", { reps_min_prescrites: 3, reps_max_prescrites: 5, reps_declarees: 5 })),
      ...[1, 2, 3].map((n) => H("s7", 0, n, 60, "2026-10-04T10:00:00Z")),
      ...[1, 2, 3].map((n) => H("s1", 0, n, 50, "2026-10-01T10:00:00Z")),
    ];
    verdict("R4 · 120 kg sur 3 à 5 ne deviennent pas la charge d'une prescription 8 à 12", G.chargeDeReference(lourd, PR(3))?.charge === 60, "tour 31");
    verdict("R4 · un autre nombre de séries prescrit n'est pas comparable", G.chargeDeReference(lourd.filter((x) => x.workout_session_id !== "s8"), PR(4)) === null, "tour 31");
    verdict("R4 · la clé de référence distingue fourchette et séries", G.cleReference(PR(3)) !== G.cleReference(PR(4)) && G.cleReference(PR(3)) !== G.cleReference(PR(3, { reps_min: 3, reps_max: 5 })), "");
    const B = await import("@/lib/progressionBase");
    const lues = [
      { workout_session_id: "s1", emplacement: 0, serie: 1, exercice_cle: "developpecouchehalteres", statut: "terminee", validation: "bouton", reps_declarees: 10, charge: 14, charge_type: "par_haltere", workout_sessions: { termine_le: "2026-10-01T10:00:00Z" } },
      { workout_session_id: "s2", emplacement: 0, serie: 1, exercice_cle: "developpecouchehalteres", statut: "terminee", validation: "bouton", reps_declarees: 10, charge: 16, charge_type: "par_haltere", workout_sessions: { termine_le: "2026-10-06T10:00:00Z" } },
    ];
    verdict("R4 · une réponse coupée écarte la dernière séance lue, peut-être tronquée",
      B.lignesHistorique(lues, 3).every((x) => x.workout_session_id === "s1") && B.lignesHistorique(lues, 2).length === 2, "tour 30");
  }

  // copie des cibles
  const L = composerEtape("Push", { lieu: "halteres", orientation: "masse", niveau: null, version: 1 });
  const ir = L.findIndex((l) => l.statut === "repere" && l.mesure === "reps" && l.charge_type === "par_haltere");
  const c = { id: "c1", exercice_cle: L[ir].exercice_cle, charge_type: L[ir].charge_type, charge: 18, reps_cible: L[ir].reps_min!, reps_min: L[ir].reps_min!, reps_max: L[ir].reps_max!, rang_vise: 5 };
  verdict("R4 · une cible ne se recopie que sur l'occurrence exacte qu'elle vise", G.appliquerCibles(L, [c], 4)[ir].cible_id === undefined && G.appliquerCibles(L, [c], 5)[ir].cible_id === "c1"
    && G.appliquerCibles(L, [c], 5)[ir].charge_origine === "acceptee" && G.appliquerCibles(L, [c], 7)[ir].cible_id === undefined, "tour 30");
  verdict("R4 · une cible d'une autre fourchette ne se recopie pas", G.appliquerCibles(L, [{ ...c, reps_max: 99 }], 5)[ir].cible_id === undefined, "");
  verdict("R4 · sans cible, la projection est celle d'avant", JSON.stringify(projeterPrescription(G.appliquerCibles(L, [], 5))) === JSON.stringify(projeterPrescription(L)), "");

  // le chemin
  const tunnel = lire1("src/components/WorkoutGuideModal.tsx");
  verdict("R4 · la question du repos et la proposition passent par les mêmes critères",
    tunnel.includes("poserQuestion(prev, exerciseIdx, questionUtile(series, p))") && tunnel.includes("propositionsDeSeance(") && tunnel.includes("aQuestion.includes(exerciseIdx)"), "");
  verdict("R4 · le visage du Guide accompagne chaque question",
    (tunnel.match(/<QuestionMarge [\s\S]{0,260}visage=\{guide \? <VisageGuide guide=\{guide\} etat="listen"/g) ?? []).length === 2, "verrou Nora/Sasha");
  verdict("R4 · la question ne touche pas au chrono", !/repondreAuRepos[\s\S]{0,400}setRestCountdown/.test(tunnel), "");
  verdict("R4 · après un remplacement, aucune charge de départ", /departDe = useCallback[\s\S]{0,300}remplacements\[e\]\) return null/.test(tunnel), "décision 56");
  verdict("R4 · les réponses de fin s'écrivent après l'enregistrement, par la file ordonnée",
    /if \(!sessionSaved\) return;[\s\S]{0,200}fileMarges\.demander\(/.test(tunnel) && tunnel.includes("fileDeMarges((e, m) => corrigerMarge(lancementId, e, m))"), "tour 30");
  {
    const F = await import("@/lib/fileMarges");
    // Des envois qui se terminent dans le désordre si on les laisse faire.
    const base = new Map<number, string>(); const ordre: string[] = []; let echoue = 0;
    const envoyer = async (e: number, m: string) => {
      ordre.push(m);
      await new Promise((r) => setTimeout(r, m === "1_2" ? 15 : 1));
      if (echoue > 0) { echoue--; return false; }
      base.set(e, m); return true;
    };
    const f = F.fileDeMarges(envoyer as never, async () => {});
    const tick = () => new Promise((r) => setTimeout(r, 3));
    // une réponse lente en vol, puis une rapide : la rapide ne passe pas devant
    const ecrites: string[] = [];
    const f3 = F.fileDeMarges((async (e: number, m: string) => {
      await new Promise((r) => setTimeout(r, m === "1_2" ? 15 : 1));
      ecrites.push(m); return true;
    }) as never, async () => {});
    void f3.demander(3, "1_2"); await tick(); await f3.demander(3, "aucune");
    await new Promise((r) => setTimeout(r, 40));
    verdict("R4 · deux écritures ne se terminent jamais à l'envers", JSON.stringify(ecrites) === '["1_2","aucune"]' && f3.confirmee(3) === "aucune", JSON.stringify(ecrites));
    // 1 ou 2 confirmé, puis Aucune en vol, puis 1 ou 2 : la dernière est renvoyée
    await f.demander(0, "1_2"); void f.demander(0, "aucune"); await tick(); await f.demander(0, "1_2");
    verdict("R4 · « 1 ou 2 → Aucune → 1 ou 2 » : la base porte la dernière réponse", base.get(0) === "1_2" && f.confirmee(0) === "1_2", JSON.stringify(ordre));
    echoue = 1;
    const ok = await f.demander(1, "3_plus");
    verdict("R4 · un échec d'écriture se rejoue", ok && base.get(1) === "3_plus", "");
    echoue = 5;
    const ko = await f.demander(2, "aucune");
    echoue = 0;
    const repris = await f.demander(2, "aucune");
    verdict("R4 · après des échecs répétés, la même réponse se rejoue à la demande suivante", !ko && repris && base.get(2) === "aucune", "");
  }
  const journee = lire1("src/hooks/useJournee.ts");
  verdict("R4 · la prescription figée au lancement et à la datation reçoit les cibles",
    journee.includes("appliquerCibles(c.modele.lignes, c.cibles ?? [], c.rang)") && (journee.match(/appliquerCibles\(/g) ?? []).length === 2, "");
  const prochaine = lire1("src/components/seance/LaProchaineFois.tsx");
  verdict("R4 · une séance préparée se nomme avant d'être ajustée",
    prochaine.includes(`etat.genre === "preparee" ? etat.intentionId : null`) && prochaine.includes("déjà prête"), "tour 29");
  verdict("R4 · la marge part avec l'acceptation", prochaine.includes("cran: cible.cran, marge, appliquerA"), "tour 30");
  verdict("R4 · le réglage de charge est là aussi quand une valeur est proposée",
    prochaine.includes(`{pr.genre === "charge" && reglable && etat.genre !== "preparee" && (`), "tour 30");
  verdict("R4 · « Garder » n'écrit rien", /onClick=\{\(\) => setEtat\(\{ genre: "gardee" \}\)\}/.test(prochaine), "");
  const sql4 = lire1("supabase/migrations/20261007_r4_progression.sql");
  verdict("R4 · SQL · une cible n'est consommée que par une occurrence faite",
    sql4.includes("where i.id = p_intention and i.statut = 'faite'") && !/consommee_le = now\(\)[\s\S]{0,40}ecrire_occurrence/.test(sql4), "");
  verdict("R4 · SQL · une séance préparée non nommée n'est pas réécrite, et se revérifie sous verrou",
    sql4.includes("if v_prep.id is not null and v_appliquer is distinct from v_prep.id then")
      && /i\.rang = v_vise and i\.statut = 'prevue'\s*for update nowait;/.test(sql4) && sql4.includes("'occurrence_changee'"), "tour 30");
  verdict("R4 · SQL · l'acceptation prend le verrou de programme de R6 avant de calculer le rang",
    /perform pg_advisory_xact_lock\(hashtextextended\(v_int\.programme_id::text, 6\)\);\s*v_vise := public\.rang_suivant/.test(sql4)
      && lire1("supabase/migrations/20261004_r6_occurrences.sql").includes("pg_advisory_xact_lock(hashtextextended(new.programme_id::text, 6))"), "tour 31");
  verdict("R4 · SQL · la résolution (report) prend le même verrou",
    /cibles_suivent_intention[\s\S]{0,700}pg_advisory_xact_lock\(hashtextextended\(i\.programme_id::text, 6\)\)/.test(sql4), "tour 31");
  verdict("R4 · SQL · l'acceptation vérifie la réalisation entière avant de créer une version",
    sql4.indexOf("'non_comparable'") > 0 && sql4.indexOf("'non_comparable'") < sql4.indexOf("insert into public.cibles_acceptees"), "tour 31");
  {
    /* Tour 32 · dans la vérification de la réalisation, aucun `bool_and` ne
       compare avec un `=` ou un `>=` nu : un NULL serait ignoré. */
    const bloc = sql4.slice(sql4.indexOf("into v_real") - 1600, sql4.indexOf("into v_real"));
    const nus = (bloc.match(/bool_and\(s\.[a-z_]+ (=|>=) /g) ?? []);
    verdict("R4 · SQL · la réalisation refuse l'inconnu (aucune comparaison nue dans un bool_and)",
      nus.length === 0 && bloc.includes("s.exercice_cle is not distinct from v_ligne.exercice_cle"), nus.join(" | ") || "tour 32");
  }
  verdict("R4 · SQL · le journal garde les protections de R1",
    sql4.includes("raise exception 'proprietaire_different'") && sql4.includes("on conflict (user_id, lancement_id) where lancement_id is not null do nothing"), "");
}

/* ═══════════════════════ R5 · la fin de séance refaite ═══════════════════════ */
{
  const lire1 = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const R = await import("@/lib/recapSeance");
  const G = await import("@/lib/progression");
  const CLE = "hipthrust";
  const pres = (o: Record<string, unknown> = {}) => ({
    cle: CLE, statut: "repere" as const, charge_type: "totale" as const, reps_min: 8, reps_max: 12, reps_cible: 10, series: 3, ...o,
  }) as import("@/lib/progression").PrescriptionExercice;
  const s = (reps: number, charge: number | null = 60, o: Record<string, unknown> = {}) => ({
    exercice_cle: CLE, statut: "terminee" as const, validation: "bouton", reps_declarees: reps, charge, charge_type: "totale", ...o,
  });
  const H = (sess: string, serieN: number, reps: number | null, charge: number | null, fin: string, o: Record<string, unknown> = {}) => ({
    workout_session_id: sess, emplacement: 0, serie: serieN, exercice_cle: CLE, statut: "terminee" as const, validation: "bouton",
    reps_declarees: reps, charge, charge_type: "totale", reps_min_prescrites: 8, reps_max_prescrites: 12, termine_le: fin, ...o,
  });
  const ref3 = (reps: number[], charge: number | null, fin = "2026-10-06T08:00:00Z", sess = "ref", o: Record<string, unknown> = {}) =>
    reps.map((r, i) => H(sess, i + 1, r, charge, fin, o));
  const E = (series: ReturnType<typeof s>[], o: Record<string, unknown> = {}) => [{ emplacement: 0, nom: "Hip thrust", prescription: pres(o), series }];

  const f1 = R.faitMarquant(E([s(12), s(11), s(10)]), ref3([10, 10, 10], 60));
  verdict("R5 · même charge, plus de répétitions : la série au plus grand gain, avec sa date",
    f1?.genre === "reps" && f1.serie === 1 && f1.reps === 12 && f1.avant === 10 && f1.charge === 60, JSON.stringify(f1));
  const f2 = R.faitMarquant(E([s(10, 62.5), s(9, 62.5), s(8, 62.5)]), ref3([12, 12, 12], 60));
  verdict("R5 · plus de charge, toutes les séries dans la fourchette : un progrès de charge",
    f2?.genre === "charge" && f2.charge === 62.5 && f2.avant === 60, JSON.stringify(f2));
  verdict("R5 · plus de charge mais une série sous la fourchette : rien",
    R.faitMarquant(E([s(10, 62.5), s(9, 62.5), s(7, 62.5)]), ref3([12, 12, 12], 60)) === null, "");
  verdict("R5 · moins lourd : rien", R.faitMarquant(E([s(12, 55), s(12, 55), s(12, 55)]), ref3([10, 10, 10], 60)) === null, "");
  const asg = R.faitMarquant(E([s(10, 15, { charge_type: "assistance" }), s(10, 15, { charge_type: "assistance" }), s(10, 15, { charge_type: "assistance" })], { charge_type: "assistance" }),
    ref3([10, 10, 10], 20, undefined, "ref", { charge_type: "assistance" }));
  verdict("R5 · en assistance, moins d'assistance est un progrès", asg?.genre === "charge" && asg.charge === 15 && asg.avant === 20, JSON.stringify(asg));
  verdict("R5 · égalité : rien", R.faitMarquant(E([s(10), s(10), s(10)]), ref3([10, 10, 10], 60)) === null, "");
  verdict("R5 · un total plus haut mais une série en recul : rien",
    R.faitMarquant(E([s(12), s(12), s(9)]), ref3([10, 10, 10], 60)) === null, "aucune série sous la référence");
  verdict("R5 · un complémentaire ne fait jamais de fait marquant",
    R.faitMarquant(E([s(12), s(12), s(12)], { statut: "complementaire" }), ref3([10, 10, 10], 60)) === null, "");
  verdict("R5 · réalisation du jour non comparable (minuteur) : rien",
    R.faitMarquant(E([s(12), s(12), s(12, 60, { validation: "minuteur_fini" })]), ref3([10, 10, 10], 60)) === null, "");
  verdict("R5 · pas de référence, ou historique illisible : rien (écran 09)",
    R.faitMarquant(E([s(12), s(12), s(12)]), []) === null && R.faitMarquant(E([s(12), s(12), s(12)]), null) === null, "");
  verdict("R5 · une référence d'une autre fourchette ne compte pas",
    R.faitMarquant(E([s(12), s(12), s(12)]), ref3([10, 10, 10], 60, undefined, "ref", { reps_min_prescrites: 4, reps_max_prescrites: 6 })) === null, "");
  verdict("R5 · une référence aux répétitions inconnues ne dit rien, et ne fait pas remonter une plus ancienne",
    R.faitMarquant(E([s(12), s(12), s(12)]), [...ref3([null as unknown as number, 10, 10], 60, "2026-10-06T08:00:00Z", "recente"), ...ref3([8, 8, 8], 60, "2026-10-01T08:00:00Z", "vieille")]) === null, "");
  verdict("R5 · la séance qu'on vient de finir ne se compare pas à elle-même",
    R.faitMarquant(E([s(12), s(12), s(12)]), ref3([12, 12, 12], 60, undefined, "moi"), "moi") === null
      && R.faitMarquant(E([s(12), s(12), s(12)]), [...ref3([12, 12, 12], 60, "2026-10-07T08:00:00Z", "moi"), ...ref3([10, 10, 10], 60)], "moi")?.genre === "reps", "");
  const pdc = R.faitMarquant(E([s(15, null, { charge_type: "poids_du_corps" }), s(14, null, { charge_type: "poids_du_corps" }), s(12, null, { charge_type: "poids_du_corps" })], { charge_type: "poids_du_corps", reps_min: 8, reps_max: 20 }),
    ref3([12, 12, 12], null, undefined, "ref", { charge_type: "poids_du_corps", reps_max_prescrites: 20 }));
  verdict("R5 · au poids du corps : des répétitions, sans charge", pdc?.genre === "reps" && pdc.charge === null && pdc.reps === 15 && pdc.avant === 12, JSON.stringify(pdc));
  {
    const deux = [
      { emplacement: 1, nom: "Squat", prescription: pres({ cle: "squat" }), series: [s(12, 60, { exercice_cle: "squat" })].concat([s(12, 60, { exercice_cle: "squat" }), s(12, 60, { exercice_cle: "squat" })]) },
      ...E([s(12), s(12), s(12)]),
    ];
    const h = [...ref3([10, 10, 10], 60), ...ref3([10, 10, 10], 60, undefined, "ref2", { exercice_cle: "squat", emplacement: 0 })];
    verdict("R5 · un seul fait, le premier repère de la séance", R.faitMarquant(deux, h)?.nom === "Hip thrust", "ordre des emplacements");
  }
  // la référence partagée avec R4
  {
    const h = [...ref3([10, 10, 10], 60, "2026-10-06T08:00:00Z", "a"), ...ref3([12, 12, 12], 55, "2026-10-01T08:00:00Z", "b")];
    const p = { cle: CLE, charge_type: "totale" as const, reps_min: 8, reps_max: 12, series: 3 };
    const r = G.realisationDeReference(h, p);
    verdict("R5 · la charge de départ (R4) et le fait marquant lisent la même référence",
      r?.workoutSessionId === "a" && G.chargeDeReference(h, p)?.charge === r.charge, JSON.stringify(r));
    verdict("R5 · la charge de départ ne dépend toujours pas des répétitions déclarées (R4 inchangée)",
      G.chargeDeReference(ref3([null as unknown as number, null as unknown as number, null as unknown as number], 60), p)?.charge === 60, "");
  }
  // dire le jour
  const lun = new Date("2026-10-12T18:00:00+02:00");
  verdict("R5 · « hier », un jour de la semaine, puis une date",
    R.quandRelatif("2026-10-11T09:00:00+02:00", lun) === "hier"
      && R.quandRelatif("2026-10-08T09:00:00+02:00", lun) === "jeudi"
      && R.quandRelatif("2026-10-01T09:00:00+02:00", lun) === "le 1 oct.", [R.quandRelatif("2026-10-11T09:00:00+02:00", lun), R.quandRelatif("2026-10-08T09:00:00+02:00", lun), R.quandRelatif("2026-10-01T09:00:00+02:00", lun)].join(" | "));
  verdict("R5 · le jour se lit à Paris, pas en UTC (23 h 30 la veille reste la veille)",
    R.quandRelatif("2026-10-11T21:30:00Z", new Date("2026-10-12T07:00:00Z")) === "hier", R.quandRelatif("2026-10-11T21:30:00Z", new Date("2026-10-12T07:00:00Z")));
  verdict("R5 · la série nommée", R.serieNommee(1) === "sur ta première série" && R.serieNommee(2) === "sur ta deuxième série" && R.serieNommee(9) === "sur ta série 9", "");
  verdict("R5 · une série se dit comme elle a été confirmée",
    R.texteSerie({ statut: "terminee", reps_declarees: 10, charge: 60, charge_type: "totale" }) === "10 × 60 kg"
      && R.texteSerie({ statut: "terminee", reps_declarees: 15, charge_type: "poids_du_corps" }) === "15 répétitions"
      && R.texteSerie({ statut: "terminee", duree_s: 45 }) === "45 s"
      && R.texteSerie({ statut: "passee" }) === "Passée", "");

  {
    const base = { emplacement: 0, nom: "Développé couché", termineLe: "2026-10-10T18:00:00Z" };
    const g1 = R.gainDuFait({ ...base, genre: "charge", type: "totale", charge: 67.5, avant: 60 });
    const g2 = R.gainDuFait({ ...base, genre: "charge", type: "assistance", charge: 20, avant: 24 });
    const g3 = R.gainDuFait({ ...base, genre: "charge", type: "totale", charge: 60, avant: 61.5 });
    verdict("Fin de séance · le gain se dit « +7,5 kg »", g1?.valeur === "+7,5" && g1.unite === "kg", JSON.stringify(g1));
    verdict("Fin de séance · moins d'assistance se dit en positif, jamais avec un moins", !!g2 && !g2.valeur.includes("-") && !g2.valeur.includes("−") && g2.libelle.includes("en moins"), JSON.stringify(g2));
    verdict("Fin de séance · un recul ne s'affiche jamais (aucun chiffre négatif)", g3 === null, JSON.stringify(g3));
  }

  // le chemin : ce que l'écran montre
  const t = lire1("src/components/WorkoutGuideModal.tsx");
  const fin = t.slice(t.indexOf('{phase === "done" && (\n              <motion.div key="done"'), t.indexOf('{/* ══ CTA bas'));
  verdict("R5 · le moment compte les séries CONFIRMÉES, jamais le total prévu",
    fin.includes("seriesConfirmees(doneMap)") && !fin.includes("totalSets"), "décision 58");
  verdict("R5 · plus de grille de chiffres (calories, exercices) sur l'écran de fin", !fin.includes("CALORIES") && !fin.includes("DURÉE RÉELLE"), "");
  verdict("R5 · un seul fait marquant, venu de la règle pure : un nouveau record passe devant le progrès", fin.includes(": fait && gainFin && <CarteProgres fait={fait} gain={gainFin} />}") && fin.includes("{recordFin\n") && t.includes("faitMarquant(emplacementsFinis, historique, seanceIdFin)"), "records 2026-10-22");
  verdict("R5 · les étages dans l'ordre de la maquette du 2026-10-17 : moment, fait, série, proposition",
    fin.indexOf("<TitreFin") < fin.indexOf("<CarteProgres") && fin.indexOf("<CarteProgres") < fin.indexOf("<SerieEtRang")
      && fin.indexOf("<SerieEtRang") < fin.indexOf("<LaProchaineFois") && fin.indexOf("<LaProchaineFois") < fin.indexOf("Voir mes"), "");
  verdict("R5 · relais, badges et avis restent, APRÈS les quatre étages",
    fin.indexOf("<BandeMaillon") > fin.indexOf("Voir mes") && fin.indexOf("<BandeBadge") > fin.indexOf("Voir mes") && fin.indexOf("<CoinAvis") > fin.indexOf("Voir mes"), "");
  verdict("R5 · un échec d'enregistrement se dit toujours", fin.includes("finIncomplete.texte") && fin.includes("Réessayer"), "R1");
  verdict("R5 · « Continuer » est l'action, le partage passe par la même feuille que le profil",
    t.includes(">\n                  Continuer\n") && t.includes("<EnvoyerAffiche data={{\n            ...afficheData,") && t.includes("afficheDe(journalRef.current, r.seanceId)"), "");
  verdict("R5 · une marge changée dans le détail part par la file de R4 (corriger_marge)",
    t.includes("onMarge={(id, m) => { const e = navDe(id); if (e >= 0) setMargesFin((prev) => ({ ...prev, [e]: m })); }}") && t.includes("margesFin[e] ?? (doneMap[e]")
      /* Revue finale · elle part avec l'emplacement PERSISTÉ, jamais l'index. */
      && t.includes("fileMarges.demander(emplacementDe(exercises[Number(e)], Number(e)), m)"), "décision 54");
  verdict("R5 · le détail vit dans un portail au-dessus du tunnel", /function DetailExercices[\s\S]*?createPortal\([\s\S]*?zIndex: 106/.test(t), "");

  /* ── Tour 35 (Codex) ── */
  const inconnues = ref3([null as unknown as number, null as unknown as number, null as unknown as number], 60);
  verdict("R5 · référence aux répétitions inconnues : pas de progrès de CHARGE non plus (60 kg ? → 62,5 × 10)",
    R.faitMarquant(E([s(10, 62.5), s(10, 62.5), s(10, 62.5)]), inconnues) === null, "tour 35");
  verdict("R5 · … et cette même référence reste la charge de départ de R4 (60 kg)",
    G.chargeDeReference(inconnues, pres())?.charge === 60, "R4 inchangée");
  verdict("R5 · une seule série inconnue suffit à taire la hausse de charge",
    R.faitMarquant(E([s(10, 62.5), s(10, 62.5), s(10, 62.5)]), ref3([10, null as unknown as number, 10], 60)) === null, "tour 35");
  const L = (serie: number, nom: string, statut: "terminee" | "passee" = "terminee") => ({ serie, exercice_nom: nom, statut });
  const abc = R.sousGroupesParExercice([L(3, "C"), L(1, "A"), L(2, "B")]);
  verdict("R5 · détail A → B → C : trois groupes, chacun avec SES séries",
    abc.map((g) => `${g.nom}:${g.lignes.map((l) => l.serie).join(",")}`).join(" ") === "A:1 B:2 C:3", JSON.stringify(abc));
  const aba = R.sousGroupesParExercice([L(1, "A"), L(2, "B"), L(3, "A"), L(4, "A")]);
  verdict("R5 · détail A → B → A : le retour à A n'est pas réuni au premier A",
    aba.map((g) => `${g.nom}:${g.lignes.map((l) => l.serie).join(",")}`).join(" ") === "A:1 B:2 A:3,4", JSON.stringify(aba));
  const passe = R.sousGroupesParExercice([L(1, "A", "passee"), L(2, "B"), L(3, "B")]);
  verdict("R5 · première série passée puis remplacement : A garde sa série passée, B nomme les siennes",
    passe.length === 2 && passe[0].nom === "A" && passe[0].lignes[0].statut === "passee" && passe[1].nom === "B" && passe[1].lignes.length === 2, JSON.stringify(passe));
  verdict("R5 · le détail ne nomme plus un groupe par sa première ligne",
    t.includes("sousGroupesParExercice(ls)") && !t.includes("ls[0].exercice_nom"), "");
  verdict("R5 · le partage appartient au propriétaire du journal",
    t.includes("setAfficheProprio(journalRef.current.proprietaire)") && t.includes("user.id === afficheProprio")
      && t.includes("{partageOuvert && afficheSaved && (") && t.includes("envoyerOuvert && partageOuvert && afficheData && user"), "tour 35");
  verdict("R5 · au changement de compte, la feuille de partage se ferme (un nouveau geste est nécessaire)",
    t.includes("if (envoyerOuvert && !partageOuvert) setEnvoyerOuvert(false);"), "tour 36");
  verdict("R5 · la question du détail passe par guides.ts",
    t.includes('question={voix(guide, "seance.marge.question")}') && !t.includes("Ta dernière série : tu aurais pu"), "Guides");
  // Sans ombres depuis le 2026-11-30 : le bouton tient par son violet plein.
  verdict("R5 · « Continuer » est en violet plein, sans ombre", /background: "#8B5CF6"[^}]*\}\}\s*>\s*Continuer/.test(t) && !/ombre-action[^}]*\}\}\s*>\s*Continuer/.test(t), "composition");
}

/* ═══════════════════════ R9a · jours d'entraînement et projection (tour 38) ═══════════════════════ */
{
  const lire9 = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const P = await import("@/lib/projection");
  const PB = await import("@/lib/projectionBase");
  type Cal = import("@/lib/projection").Calendrier;
  const cycle = [
    { id: "A", nom: "Dos & fessiers", position: 1 },
    { id: "B", nom: "Haut du corps", position: 2 },
    { id: "C", nom: "Fessiers & dos", position: 3 },
  ];
  const cal = (o: Partial<Cal> = {}): Cal => ({ choisi: true, jours: [1, 3, 5], effetLe: "2026-09-01", exceptions: [], absences: [], ...o });
  const LMV = cal();
  const TOUS = cal({ jours: [1, 2, 3, 4, 5, 6, 7] });
  // Jeudi 8 octobre 2026. Lundi 5 : A₁ faite. Mercredi 7 : rien.
  const jeudi = "2026-10-08";
  const dates = Array.from({ length: 14 }, (_, i) => P.decaler(jeudi, i));
  type Etat = import("@/lib/occurrences").EtatOccurrences;
  const base: Etat = { depart: 1, fermes: [{ rang: 1, etapeId: "A", consommeeLe: "2026-10-05T08:00:00Z" }], reserves: [] };
  const proj = (o: Partial<import("@/lib/projection").EntreeResolution<typeof cycle[number]>> = {}) => P.projeterJours({
    cycle, etat: base, reservations: [], calendrier: LMV, dates, aujourdhui: jeudi,
    faitAujourdhui: false, dernierJourFait: "2026-10-05", ...o,
  });
  const resume = (l: ReturnType<typeof proj>) => l.map((j) => `${j.date.slice(8)}:${j.etape.id}${j.rang}${j.reservee ? "R" : ""}${j.conflit ? "!" + j.conflit : ""}${j.attendaitLe ? "<" + j.attendaitLe.slice(8) : ""}`).join(" ");
  const resa = (rang: number, etapeId: string, date: string) => ({
    etat: { ...base, reserves: [...base.reserves, { rang, etapeId, date }] } as Etat,
    reservations: [{ rang, etapeId, date }],
  });

  verdict("R9a · sans jour choisi, aucune projection ni résolution (comportement historique)",
    proj({ calendrier: P.CALENDRIER_VIDE }).length === 0 && P.resoudreJournee({ cycle, etat: base, reservations: [], calendrier: P.CALENDRIER_VIDE, dates, aujourdhui: jeudi, faitAujourdhui: false, dernierJourFait: null }) === null, "décision 20");
  verdict("R9a · « zéro jour » choisi n'est pas « aucun choix » : rien de projeté, mais la réponse est gardée",
    proj({ calendrier: cal({ jours: [] }) }).length === 0 && cal({ jours: [] }).choisi && !P.CALENDRIER_VIDE.choisi, "tour 38");
  verdict("R9a · mercredi manqué : Haut du corps glisse à vendredi, la suite d'un cran, rien d'entassé",
    resume(proj()) === "09:B2<07 12:C3 14:A4 16:B5 19:C6 21:A7", resume(proj()));
  const avecC = proj({ etat: { ...base, fermes: [...base.fermes, { rang: 3, etapeId: "C", consommeeLe: "2026-10-08T07:00:00Z" }] }, faitAujourdhui: true, dernierJourFait: jeudi });
  verdict("R9a · faire C avant B : B reste la prochaine, vendredi (maquette 08, écran 06)",
    avecC[0]?.date === "2026-10-09" && avecC[0]?.etape.id === "B" && avecC[1]?.etape.id === "A", resume(avecC));

  /* Le contre-exemple de Codex : A₁ faite, B₂ réservée le 14, tous les jours. */
  const codex = proj({ calendrier: TOUS, ...resa(2, "B", "2026-10-14") });
  const avant14 = codex.filter((j) => j.date < "2026-10-14");
  verdict("R9a · une réservation future n'est pas supposée faite : aucune B avant B₂ (contre-exemple du tour 38)",
    avant14.every((j) => j.etape.id !== "B") && codex.find((j) => j.date === "2026-10-14")?.rang === 2, resume(codex));
  const apres = codex.filter((j) => j.date > "2026-10-14").map((j) => j.etape.id);
  verdict("R9a · après sa date, B reprend sa place une fois, sans rattraper ses tours",
    apres.filter((x) => x === "B").length <= Math.ceil(apres.length / 3), resume(codex));
  const passee = proj({ ...resa(2, "B", "2026-10-06") });
  verdict("R9a · une réservation passée non faite glisse au prochain jour, avec son jour d'attente (ligne non réécrite)",
    passee[0]?.etape.id === "B" && passee[0]?.rang === 2 && passee[0]?.attendaitLe === "2026-10-06" && !passee[0]?.reservee, resume(passee));
  const resaAbs = proj({ calendrier: cal({ absences: [{ debut: "2026-10-12", fin: "2026-10-13" }] }), ...resa(2, "B", "2026-10-12") });
  const enConflit = resaAbs.find((j) => j.rang === 2 && j.reservee);
  verdict("R9a · une réservation pendant une absence reste une trace, marquée en conflit, puis glisse",
    enConflit?.conflit === "absence" && resaAbs.some((j) => j.rang === 2 && !j.reservee && j.attendaitLe === "2026-10-12"), resume(resaAbs));
  const resaAdapt = proj({ ...resa(2, "B", "2026-10-12"), masqueeLe: (e, d) => e.id === "B" && d === "2026-10-12" });
  verdict("R9a · une réservation sous une adaptation reste une trace, marquée en conflit",
    resaAdapt.find((j) => j.rang === 2 && j.reservee)?.conflit === "adaptation", resume(resaAdapt));
  const absence = proj({ calendrier: cal({ absences: [{ debut: "2026-10-09", fin: "2026-10-16" }] }) });
  verdict("R9a · une absence suspend les propositions, et la suite reprend dans l'ordre au retour",
    resume(absence).startsWith("19:B2<07 21:C3"), resume(absence));
  const pasCeJour = proj({ calendrier: cal({ exceptions: [{ date: "2026-10-09", genre: "pas_de_seance" }] }) });
  verdict("R9a · « pas de séance ce jour-là » : la séance passe au jour d'entraînement suivant",
    resume(pasCeJour).startsWith("12:B2<07 14:C3"), resume(pasCeJour));
  const enPlus = proj({ calendrier: cal({ exceptions: [{ date: "2026-10-10", genre: "seance_en_plus" }] }) });
  verdict("R9a · un jour en plus cette semaine prend la séance suivante",
    resume(enPlus).startsWith("09:B2<07 10:C3 12:A4"), resume(enPlus));
  const occupe = proj({ occupes: ["2026-10-09"] });
  verdict("R9a · un jour déjà occupé hors programme ne reçoit pas de prévision en plus",
    resume(occupe).startsWith("12:B2<07"), resume(occupe));
  const adapt = proj({ masqueeLe: (e, d) => e.id === "B" && d <= "2026-10-12" });
  verdict("R9a · l'adaptation s'applique à la date de chaque jour projeté (décision 25)",
    adapt[0]?.etape.id === "C" && adapt.some((j) => j.etape.id === "B" && j.date > "2026-10-12"), resume(adapt));
  verdict("R9a · date d'effet : une règle choisie aujourd'hui n'invente pas « t'attendait » avant elle",
    proj({ calendrier: cal({ effetLe: jeudi }) })[0]?.attendaitLe === null, resume(proj({ calendrier: cal({ effetLe: jeudi }) })));
  verdict("R9a · aujourd'hui déjà fait : rien de plus aujourd'hui",
    proj({ calendrier: cal({ jours: [4] }), faitAujourdhui: true })[0]?.date === "2026-10-15", "");
  verdict("R9a · une seule séance du programme par jour, jamais deux",
    new Set(proj().map((j) => j.date)).size === proj().length, "décision 35");
  verdict("R9a · « t'attendait » ne sort qu'une fois, sur la première séance",
    proj().filter((j) => j.attendaitLe).length === 1, "");

  /* ⚠️ L'ÉGALITÉ ÉCRAN / GUIDE / CRON, PROUVÉE PAR COMPORTEMENT : les trois
     passent par `entreeResolution` puis `resoudreJournee`. Le cron demande
     un jour, l'écran quatorze, le Guide huit : la séance du jour doit être
     la même, sur des scénarios variés. */
  let ecarts = 0, essais = 0;
  const graine = (n: number) => () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n / 0x7fffffff; };
  const rnd = graine(42);
  for (let k = 0; k < 400; k++) {
    const aujourdhui = P.decaler("2026-10-05", Math.floor(rnd() * 20));
    const fermes: Etat["fermes"] = [];
    let rang = 1;
    for (let i = 0; i < Math.floor(rnd() * 6); i++) { if (rnd() < 0.8) fermes.push({ rang, etapeId: cycle[(rang - 1) % 3].id, consommeeLe: `${P.decaler(aujourdhui, -1 - i)}T08:00:00Z` }); rang++; }
    const reserves: Etat["reserves"] = rnd() < 0.5 ? [{ rang: rang + 1, etapeId: cycle[rang % 3].id, date: P.decaler(aujourdhui, Math.floor(rnd() * 10) - 3) }] : [];
    const calendrier = cal({ jours: [1, 2, 3, 4, 5, 6, 7].filter(() => rnd() < 0.5), absences: rnd() < 0.2 ? [{ debut: aujourdhui, fin: P.decaler(aujourdhui, 2) }] : [] });
    const adaptations = rnd() < 0.3 ? [{ statut: "active" as const, debut: aujourdhui, fin: P.decaler(aujourdhui, 5), axes: { version: 1, eviter_etapes: ["B"] } }] : [];
    const faits = { cycle, etat: { depart: 1, fermes, reserves }, calendrier, adaptations: adaptations as never, aujourdhui, occupes: [] as string[] };
    const ecran = P.resoudreJournee(PB.entreeResolution({ ...faits, nbJours: 14 }));
    const guide = P.resoudreJournee(PB.entreeResolution({ ...faits, nbJours: 8 }));
    const cron = P.resoudreJournee(PB.entreeResolution({ ...faits, nbJours: 1 }));
    const cle = (r: typeof ecran) => r?.duJour ? `${r.duJour.rang}` : "-";
    essais++;
    if (cle(ecran) !== cle(cron) || cle(guide) !== cle(cron) || ecran?.proposee?.rang !== guide?.proposee?.rang || ecran?.proposee?.rang !== cron?.proposee?.rang) ecarts++;
  }
  verdict("R9a · écran, Guide et rappel du soir rendent la même séance du jour (400 scénarios)", ecarts === 0, `${ecarts} écart(s) sur ${essais}`);

  verdict("R9a · les libellés : aujourd'hui, demain, samedi, lundi 19, t'attendait mercredi",
    P.libelleJourProjete(jeudi, jeudi) === "aujourd’hui" && P.libelleJourProjete("2026-10-09", jeudi) === "demain"
      && P.libelleJourProjete("2026-10-10", jeudi) === "samedi" && P.libelleJourProjete("2026-10-19", jeudi) === "lundi 19"
      && P.libelleAttente("2026-10-07") === "t’attendait mercredi", "");
  verdict("R9a · la règle se normalise (1 à 7, sans doublon, triée)",
    JSON.stringify(P.normaliserJours([5, 1, 1, 9, 0, 3.5, 3])) === "[1,3,5]", "");
  verdict("R9a · le changement d'année ne casse pas le jour de la semaine",
    P.jourDeSemaine("2026-12-31") === 4 && P.jourDeSemaine("2027-01-04") === 1 && P.decaler("2026-12-30", 3) === "2027-01-02", "");

  const src = lire9("src/lib/projection.ts");
  verdict("R9a · la projection est pure : aucune requête, aucune horloge", !/supabase|createClient|new Date\(\)|Date\.now/.test(src), "");
  const sql = lire9("supabase/migrations/20261008_r9a_jours_entrainement.sql") + lire9("supabase/migrations/20261009_r9a_jours_choix.sql");
  verdict("R9a · les migrations sont additives, en RLS propriétaire, et n'écrivent aucune intention",
    (sql.match(/enable row level security/g) ?? []).length === 3 && !/intentions_entrainement|insert into|update public\./i.test(sql), "");
  verdict("R9a · zéro jour accepté et date d'effet en base", sql.includes("between 0 and 7") && sql.includes("effet_le date not null"), "tour 38");
  const base9 = lire9("src/lib/projectionBase.ts");
  verdict("R9a · la résolution lit les adaptations en mode strict et les jours occupés sans avaler l'erreur",
    base9.includes('lireAdaptations(userId, actif.programme.id, "stricte")') && base9.includes('throw new Error("occupes_illisibles'), "tour 38");
  verdict("R9a · la lecture de la résolution n'écrit rien", !/\.(insert|update|upsert|delete)\(/.test(base9), "");
  const hook = lire9("src/hooks/useJournee.ts");
  verdict("R9a · le héros propose la séance de la résolution, relue stricte au lancement",
    hook.includes("const choix = choixSuite(proj);") && hook.includes("choixSuite(await resolutionDuProgramme(user.id, actif, todayYmd()))"), "");
  verdict("R9a · une résolution gardée ne vaut que pour son compte et son programme",
    hook.includes("projection.userId === user.id") && hook.includes("projection.programmeId === (programme?.programme.id ?? null)"), "tour 38");
  const cron = lire9("src/app/api/cron/reminders/route.ts");
  verdict("R9a · le rappel du soir passe par le même résolveur, et se tait sur une adaptation illisible",
    cron.includes("resoudreJournee(entreeResolution({") && cron.includes("(adapt.error && !adaptAbsente)") && !cron.includes("occurrenceSuivante("), "décision 26");
  verdict("R9a · le Guide passe par la même résolution", lire9("src/lib/guideMoteur.ts").includes("resolutionDuProgramme(userId, actif, aujourdhui, 8)"), "");

  /* ── Tour 40 ── */
  const resaAuj = { etat: { ...base, reserves: [{ rang: 2, etapeId: "B", date: jeudi }] } as Etat, reservations: [{ rang: 2, etapeId: "B", date: jeudi }] };
  const retire = P.resoudreJournee({ cycle, etat: resaAuj.etat, reservations: resaAuj.reservations, calendrier: cal({ jours: [4], exceptions: [{ date: jeudi, genre: "pas_de_seance" }] }), dates, aujourdhui: jeudi, faitAujourdhui: false, dernierJourFait: "2026-10-05" });
  verdict("R9a · une réservation un jour retiré reste une trace en conflit, et n'est pas la séance du jour",
    retire?.jours.find((j) => j.rang === 2 && j.reservee)?.conflit === "jour_retire" && retire?.duJour === null, retire ? resume(retire.jours) : "null");
  /* Le cas de Codex, de bout en bout par le chemin du cron : réservation A
     aujourd'hui, déjà nommée par l'intention, puis masquée par une adaptation. */
  const resaA = { depart: 1, fermes: [], reserves: [{ rang: 1, etapeId: "A", date: jeudi }] } as Etat;
  const faitsCron = { cycle, etat: resaA, calendrier: cal({ jours: [4] }), aujourdhui: jeudi, occupes: [] as string[],
    adaptations: [{ statut: "active" as const, debut: jeudi, fin: P.decaler(jeudi, 3), axes: { version: 1, eviter_etapes: ["A"] } }] as never };
  const resCron = P.resoudreJournee(PB.entreeResolution({ ...faitsCron, nbJours: 1 }));
  verdict("R9a · cron : une réservation déjà nommée puis masquée ne garde pas son rappel",
    P.seanceARappeler({ seancePrevue: "Dos & fessiers", seanceProgramme: true, resolution: resCron }) === null, JSON.stringify(resCron?.duJour ?? null));
  verdict("R9a · cron : une panne après la nomination retire le rappel d'une séance du programme",
    P.seanceARappeler({ seancePrevue: "Dos & fessiers", seanceProgramme: true, resolution: undefined }) === null, "tour 40");
  verdict("R9a · cron : une séance posée hors programme garde son rappel, même sur panne",
    P.seanceARappeler({ seancePrevue: "HIIT 20/10", seanceProgramme: false, resolution: undefined }) === "HIIT 20/10"
      && P.seanceARappeler({ seancePrevue: "HIIT 20/10", seanceProgramme: false, resolution: resCron }) === "HIIT 20/10", "");
  verdict("R9a · cron : sans jour choisi, l'intention du jour se rappelle comme avant",
    P.seanceARappeler({ seancePrevue: "Dos & fessiers", seanceProgramme: true, resolution: null }) === "Dos & fessiers", "historique");
  const resSans = P.resoudreJournee(PB.entreeResolution({ ...faitsCron, adaptations: [] as never, nbJours: 1 }));
  verdict("R9a · cron : la même réservation, sans adaptation, se rappelle par la résolution",
    P.seanceARappeler({ seancePrevue: "Dos & fessiers", seanceProgramme: true, resolution: resSans }) === "Dos & fessiers", "");
  verdict("R9a · héros : résolution ratée = indisponible (on garde l'affiché), sans choix = historique, valide = elle fait foi même vide",
    P.choixSuite(null).genre === "indisponible" && P.choixSuite({ resolution: null }).genre === "historique"
      && (() => { const c = P.choixSuite({ resolution: { jours: [], proposee: null, duJour: null, relais: [] } }); return c.genre === "resolue" && c.proposee === null; })(), "tour 40");

  /* ── Tour 41 ── */
  const zeroJour = cal({ jours: [], exceptions: [{ date: jeudi, genre: "pas_de_seance" }] });
  const resZero = P.resoudreJournee({ cycle, etat: { ...base, reserves: [{ rang: 1, etapeId: "A", date: jeudi }] } as Etat, reservations: [{ rang: 1, etapeId: "A", date: jeudi }], calendrier: zeroJour, dates, aujourdhui: jeudi, faitAujourdhui: false, dernierJourFait: null });
  verdict("R9a · zéro jour CHOISI reste une résolution : aucune prévision, la réservation reste et dit son conflit",
    !!resZero && resZero.jours.length === 1 && resZero.jours[0].reservee && resZero.jours[0].conflit === "jour_retire"
      && resZero.duJour === null && P.choixSuite({ resolution: resZero }).genre === "resolue", resZero ? resume(resZero.jours) : "null");
  verdict("R9a · cron : zéro jour choisi retire le rappel de la réservation du jour retiré",
    P.seanceARappeler({ seancePrevue: "Dos & fessiers", seanceProgramme: true, resolution: resZero }) === null, "tour 41");
  verdict("R9a · seule l'absence de choix renvoie à l'historique",
    P.resoudreJournee({ cycle, etat: base, reservations: [], calendrier: { ...P.CALENDRIER_VIDE, exceptions: [{ date: jeudi, genre: "seance_en_plus" }] }, dates, aujourdhui: jeudi, faitAujourdhui: false, dernierJourFait: null }) === null
      && cron.includes("!calendrierChoisi(cal)") && !lire9("src/lib/projection.ts").includes("aDesJours"), "tour 41");
  const hook41 = hook.replace(/\/\*[\s\S]*?\*\//g, "");
  const iRes = hook41.indexOf("resolutionDuProgramme(user.id, actif, todayYmd())");
  const iBrute = hook41.indexOf("await etapeSuivanteDe(");
  verdict("R9a · héros : la suite brute ne se lit qu'en mode historique, après le calendrier",
    iRes > 0 && iBrute > iRes && hook41.slice(iBrute - 80, iBrute).includes('choix.genre === "historique"'), `${iRes} / ${iBrute}`);
  verdict("R9a · héros : toute panne de la lecture du programme converge vers « indisponible »",
    /catch \(e\) \{\s*console\.error\("Programme load error", e\);\s*indisponibleEtGarder\(\);/.test(hook41)
      && hook41.includes('if (choix.genre === "indisponible") { indisponibleEtGarder(); return; }')
      && /const indisponibleEtGarder = \(\) => \{\s*if \(!derniere\(\)\) return;/.test(hook41), "tour 41");
  const J = await import("@/lib/journee");
  verdict("R9a · héros : indisponible sans rien d'affiché ne dit ni « rien de prévu » ni une séance",
    J.etatJournee({ pret: true, besoinSetup: false, jour: null, etape: null, indisponible: true }) === "indisponible"
      && J.etatJournee({ pret: true, besoinSetup: false, jour: null, etape: { id: "A" }, indisponible: true }) === "etape", "");
  verdict("R9a · le hook garde l'ensemble affiché sur panne, et ne retombe jamais sur la suite brute",
    hook.includes('if (choix.genre === "indisponible") { indisponibleEtGarder(); return; }') && hook.includes('if (choix.genre === "indisponible") throw new Error("resolution_illisible");')
      && !hook.includes("proposee.rang } : brute;") && hook.includes("programmeAfficheRef.current === actifLu.programme.id"), "tour 40");
  verdict("R9a · cron : les réservations du programme passent par la résolution, et une panne les fait taire",
    cron.includes("if (!p.seancePrevue || p.seanceProgramme) candidats.push(id);") && cron.includes("taire(aResoudre)") && cron.includes("seanceARappeler({ seancePrevue: p.seancePrevue, seanceProgramme: p.seanceProgramme, resolution })"), "tour 40");
  verdict("LES PROGRAMMES · cron : un programme en cours met la projection du cycle en pause",
    cron.includes("lireParLots(candidats, (lot) => admin.from(\"parcours\").select(\"user_id\").in(\"user_id\", lot).eq(\"statut\", \"en_cours\")")
      && cron.includes("const aResoudre = candidats.filter((id) => !enPause.has(id));"), "le rappel du soir ne relance pas une étape du cycle en pause");
  const guide9 = lire9("src/lib/guideMoteur.ts");
  verdict("R9a · le Guide ne présente pas la suite brute quand la résolution a raté",
    guide9.includes("resolutionIndisponible = true;") && guide9.includes("etat.programme && !etat.resolutionIndisponible"), "tour 40");
}

/* ═══════════════════════ R9b · « Ma semaine » à deux semaines ═══════════════════════ */
{
  const lireB = (rel: string) => readFileSync(new URL("../" + rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const P = await import("@/lib/projection");
  const S = await import("@/lib/semaine");
  type Cal = import("@/lib/projection").Calendrier;
  type PD = import("@/lib/planning").PlanningDay;
  const cycle = [
    { id: "A", nom: "Dos & fessiers", position: 1 },
    { id: "B", nom: "Haut du corps", position: 2 },
    { id: "C", nom: "Fessiers & dos", position: 3 },
  ];
  const cal = (o: Partial<Cal> = {}): Cal => ({ choisi: true, jours: [1, 3, 5], effetLe: "2026-09-01", exceptions: [], absences: [], ...o });
  const jeudi = "2026-10-08";
  const semaine = S.semaineDe(jeudi);
  const intention = (o: Partial<PD>): PD => ({
    id: "i" + Math.random(), date: jeudi, type: "Force", title: "", difficulty: "Intermédiaire" as PD["difficulty"],
    location: null, exerciseList: [{ name: "Squat" }] as PD["exerciseList"], sessionId: null, status: "planned", ...o,
  });
  type Etat = import("@/lib/occurrences").EtatOccurrences;
  const base: Etat = { depart: 1, fermes: [{ rang: 1, etapeId: "A", consommeeLe: "2026-10-05T08:00:00Z" }], reserves: [] };
  const resoudre = (calendrier: Cal, etat: Etat = base, reservations: { rang: number; etapeId: string; date: string }[] = []) =>
    P.resoudreJournee({ cycle, etat, reservations, calendrier, dates: Array.from({ length: 11 }, (_, i) => P.decaler(jeudi, i)),
      aujourdhui: jeudi, faitAujourdhui: false, dernierJourFait: "2026-10-05" });
  const lignes = (calendrier: Cal, intentions: PD[], res = resoudre(calendrier)) => S.lignesSemaine({
    dates: semaine, aujourdhui: jeudi, intentions, projetes: res?.jours ?? [], calendrier, rangPropose: res?.proposee?.rang ?? null,
  });
  const fait = intention({ id: "f1", date: "2026-10-05", title: "Dos & fessiers", status: "done", etapeId: "A", rang: 1 });
  const lina = lignes(cal(), [fait]);
  const r = (l: typeof lina) => l.map((x) => `${x.date.slice(8)}:${x.etat}${x.elements.map((e) => "/" + e.genre + (e.genre === "prevu" ? e.projete.etape.id + (e.proposee ? "*" : "") + (e.projete.attendaitLe ? "<" + e.projete.attendaitLe.slice(8) : "") : "")).join("")}`).join(" ");

  verdict("R9b · semaine de Lina : lundi fait, mercredi passé sans séance, Haut du corps vendredi « t'attendait mercredi », proposée",
    r(lina) === "05:occupe/fait 06:libre 07:passe_sans 08:libre 09:occupe/prevuB*<07 10:libre 11:libre", r(lina));
  verdict("R9b · semaine prochaine : la suite reprend dans l'ordre, sans rattrapage (C lundi, A mercredi)",
    (() => { const s2 = S.lignesSemaine({ dates: S.semaineDe("2026-10-12"), aujourdhui: jeudi, intentions: [fait], projetes: resoudre(cal())?.jours ?? [], calendrier: cal(), rangPropose: 2 });
      return s2.filter((x) => x.elements.length).map((x) => x.date.slice(8) + (x.elements[0].genre === "prevu" ? x.elements[0].projete.etape.id : "?")).join(" ") === "12C 14A 16B"; })(), "");
  const resa = intention({ id: "res", date: "2026-10-10", title: "Haut du corps", etapeId: "B", rang: 2 });
  const etatResa: Etat = { ...base, reserves: [{ rang: 2, etapeId: "B", date: "2026-10-10" }] };
  const avecResa = lignes(cal(), [fait, resa], resoudre(cal(), etatResa, [{ rang: 2, etapeId: "B", date: "2026-10-10" }]));
  const el10 = avecResa.find((x) => x.date === "2026-10-10")!.elements;
  verdict("R9b · une réservation n'apparaît qu'une fois, portée par son intention et le conflit de la projection",
    el10.length === 1 && el10[0].genre === "prevu" && el10[0].intention?.id === "res", r(avecResa));
  const pose = intention({ id: "p", date: "2026-10-09", title: "HIIT 20/10", origine: "utilisateur" });
  const avecPose = lignes(cal(), [fait, pose], resoudre(cal(), base));
  verdict("R9b · une séance posée hors programme s'affiche telle quelle sur son jour",
    avecPose.find((x) => x.date === "2026-10-09")!.elements.some((e) => e.genre === "pose"), r(avecPose));
  const absente = cal({ absences: [{ debut: "2026-10-09", fin: "2026-10-11" }] });
  const retire = cal({ exceptions: [{ date: "2026-10-09", genre: "pas_de_seance" }] });
  verdict("R9b · une absence se lit « en pause », un jour retiré « pas de séance », et la séance glisse au suivant",
    lignes(absente, [fait]).find((x) => x.date === "2026-10-09")!.etat === "absence"
      && lignes(retire, [fait]).find((x) => x.date === "2026-10-09")!.etat === "pas_de_seance"
      && (resoudre(retire)?.jours[0].date === "2026-10-12"), r(lignes(retire, [fait])));
  const repos = intention({ id: "z", date: "2026-10-06", title: "", type: "Repos", exerciseList: [] });
  verdict("R9b · un repos posé n'est pas une séance : le jour reste libre à l'écran",
    lignes(cal(), [fait, repos]).find((x) => x.date === "2026-10-06")!.etat === "libre", "");
  verdict("R9b · un jour passé n'affiche jamais de prévision",
    lignes(cal({ jours: [1, 2, 3, 4, 5, 6, 7] }), [fait]).filter((x) => x.passe).every((x) => x.elements.every((e) => e.genre !== "prevu")), "");
  verdict("R9b · la semaine commence lundi, même un dimanche",
    S.semaineDe("2026-10-11")[0] === "2026-10-05" && S.semaineDe("2026-10-05")[6] === "2026-10-11", "");
  verdict("R9b · absence en deux touches : début puis fin, toucher avant le début recommence",
    (() => { let p = S.choisirPlage({ debut: null, fin: null }, "2026-10-14"); p = S.choisirPlage(p, "2026-10-18");
      const ok1 = p.debut === "2026-10-14" && p.fin === "2026-10-18";
      const q = S.choisirPlage({ debut: "2026-10-14", fin: null }, "2026-10-12");
      const t = S.choisirPlage(p, "2026-10-20");
      return ok1 && q.debut === "2026-10-12" && q.fin === null && t.debut === "2026-10-20" && t.fin === null; })(), "");
  verdict("R9b · « Du mercredi 14 au dimanche 18 », sans accord de genre",
    S.libellePlage("2026-10-14", "2026-10-18") === "Du mercredi 14 au dimanche 18" && S.libellePlage("2026-10-14", null) === "Le mercredi 14", "");
  const mob = S.mobilierAVenir([
    intention({ id: "m1", date: "2026-10-09", origine: "systeme" }),
    intention({ id: "m2", date: "2026-10-07", origine: "systeme" }),
    intention({ id: "m3", date: "2026-10-10", origine: "utilisateur" }),
    intention({ id: "m4", date: "2026-10-10", origine: "guide" }),
    intention({ id: "m5", date: "2026-10-12", origine: "systeme", status: "done" }),
    intention({ id: "m6", date: "2026-10-13", origine: "systeme", etapeId: "B", rang: 2 }),
  ], jeudi);
  verdict("R9b · premier choix des jours : seul le mobilier automatique à venir est proposé au retrait",
    mob.map((d) => d.id).join(",") === "m1", mob.map((d) => d.id).join(","));
  verdict("R9b · « Changer de jour » vise la cible affichée : même étape, même rang, MÊME JOUR",
    S.cibleEncoreAffichee(resoudre(cal()), { etapeId: "B", rang: 2, date: "2026-10-09" })
      && !S.cibleEncoreAffichee(resoudre(cal()), { etapeId: "B", rang: 2, date: "2026-10-12" })
      && !S.cibleEncoreAffichee(resoudre(cal()), { etapeId: "B", rang: 3, date: "2026-10-09" })
      && !S.cibleEncoreAffichee(null, { etapeId: "B", rang: 2, date: "2026-10-09" }), "tour 42");
  const masqueB = (calendrier: Cal) => P.resoudreJournee({ cycle, etat: base, reservations: [], calendrier, dates: Array.from({ length: 11 }, (_, i) => P.decaler(jeudi, i)),
    aujourdhui: jeudi, faitAujourdhui: false, dernierJourFait: "2026-10-05", masqueeLe: (e, d) => e.id === "B" && d === "2026-10-09" });
  verdict("R9b · une adaptation apparue depuis l'affichage change la cible : refus",
    !S.cibleEncoreAffichee(masqueB(cal()), { etapeId: "B", rang: 2, date: "2026-10-09" }), "tour 42");

  /* ── Tour 42 ── */
  const O = await import("@/lib/occurrences");
  const avecB5: Etat = { ...base, reserves: [{ rang: 5, etapeId: "B", date: "2026-10-16" }] };
  verdict("R9b · témoin : réserver B₅ ferait disparaître B₂ (la suite passerait à C₃)",
    O.occurrenceSuivante(cycle, base)?.rang === 2 && O.occurrenceSuivante(cycle, avecB5)?.rang === 3, "tour 42");
  verdict("R9b · seule l'occurrence en attente d'une étape se réserve (B₂ oui, B₅ non, C₃ hors ordre oui)",
    O.rangEnAttente(cycle, base, "B") === 2 && O.rangEnAttente(cycle, base, "C") === 3
      && O.rangEnAttente(cycle, { ...base, reserves: [{ rang: 2, etapeId: "B", date: "2026-10-17" }] }, "B") === 2, "décision 14");
  const passee = intention({ id: "rp", date: "2026-10-07", title: "Haut du corps", etapeId: "B", rang: 2 });
  const lPassee = lignes(cal(), [fait, passee], resoudre(cal(), { ...base, reserves: [{ rang: 2, etapeId: "B", date: "2026-10-07" }] }, [{ rang: 2, etapeId: "B", date: "2026-10-07" }]));
  const mer = lPassee.find((x) => x.date === "2026-10-07")!;
  verdict("R9b · une réservation passée encore prévue reste une trace, jamais « passé sans séance »",
    mer.etat === "occupe" && mer.elements.length === 1 && mer.elements[0].genre === "pose", r(lPassee));
  const substituee = intention({ id: "sub", date: "2026-10-10", title: "Express 12", etapeId: "B", rang: 2 });
  const lSub = lignes(cal(), [fait, substituee], resoudre(cal(), etatResa, [{ rang: 2, etapeId: "B", date: "2026-10-10" }]));
  const elSub = lSub.find((x) => x.date === "2026-10-10")!.elements[0];
  verdict("R9b · une réservation substituée se montre sous SON titre, pas celui de l'étape",
    elSub.genre === "prevu" && elSub.intention?.title === "Express 12", r(lSub));
  const faitePlanning = intention({ id: "fp", date: "2026-10-06", title: "Dos & fessiers", status: "done", lancementId: "L1" });
  const journal = [
    { id: "w1", date: "2026-10-06", titre: "Dos & fessiers", dureeMin: 40, intentionId: null, lancementId: "L1" },
    { id: "w2", date: "2026-10-06", titre: "HIIT 20/10", dureeMin: 20, intentionId: null, lancementId: "L2" },
  ];
  const lJ = S.lignesSemaine({ dates: semaine, aujourdhui: jeudi, intentions: [fait, faitePlanning], projetes: resoudre(cal())?.jours ?? [], journal, calendrier: cal(), rangPropose: 2 });
  const mar = lJ.find((x) => x.date === "2026-10-06")!.elements.map((e) => e.genre).join(",");
  verdict("R9b · le journal montre une séance faite hors planning, une seule fois si une intention la porte",
    mar === "fait,realisee", mar);
  const resaSamedi = resoudre(cal(), { ...base, reserves: [{ rang: 2, etapeId: "B", date: "2026-10-10" }] }, [{ rang: 2, etapeId: "B", date: "2026-10-10" }]);
  const cVendredi = resaSamedi?.jours.find((j) => j.etape.id === "C");
  verdict("R9b · « t'attendait » ne se déduit pas d'une tête précédée par une réservation plus tardive",
    !!cVendredi && cVendredi.attendaitLe === null, JSON.stringify(cVendredi ?? null));

  const ecran = lireB("src/components/planning/FilPlanning.tsx") + lireB("src/components/planning/FeuilleJour.tsx");
  const gestes = lireB("src/lib/semaineGestes.ts");
  const feuille = lireB("src/components/semaine/FeuilleBas.tsx");
  const absence = lireB("src/components/semaine/AbsenceSheet.tsx");
  const page = lireB("src/app/progression/page.tsx");
  const assistant = lireB("src/context/AssistantContext.tsx");
  const composants = ["MesJoursSheet", "AbsenceSheet", "FeuilleBas"].map((n) => lireB(`src/components/semaine/${n}.tsx`))
    .concat(["FilPlanning", "FeuilleJour", "ChangerQuelqueChose"].map((n) => lireB(`src/components/planning/${n}.tsx`))).join("\n");
  verdict("R9b · l'écran n'écrit aucune table lui-même (les gestes passent par les autorités)",
    !/createClient|supabase\.|\.insert\(|\.update\(|\.upsert\(/.test(composants), "");
  verdict("R9b · « Refais ma semaine » n'existe pas pour un compte qui a choisi ses jours",
    !ecran.includes("Refais") && page.includes('sheet === "semaine" && !joursChoisis') && page.includes('sheet === "organiser" && !joursChoisis')
      && assistant.includes('say(voix(guideRef.current, "impasse.regen_jours_choisis"))'), "");
  verdict("R9b · « Changer de jour » relit la cible précise ET l'occurrence en attente AVANT d'écrire, et une panne refuse",
    gestes.indexOf("cibleEncoreAffichee(") > 0 && gestes.indexOf("cibleEncoreAffichee(") < gestes.indexOf("ecrireOccurrence(")
      && gestes.indexOf("rangEnAttente(") < gestes.indexOf("ecrireOccurrence(")
      && gestes.includes('if (!proj?.etat) return { ok: false, raison: "illisible" };'), "tour 42");
  verdict("R9b · déplacer une réservation = la date seule, au jour affiché ; jamais la ligne réécrite",
    gestes.includes("deplacerDateReservation(userId, cible.reservationId, cible.date, vers,") && !gestes.includes("saveDay(")
      && gestes.includes('if (r.resultat === "deja") return { ok: false, raison: "changee" };'), "tour 42");
  /* Revue finale (P2) · tout ou rien, et la cible ENTIÈRE vérifiée. */
  const planningSrc = lireB("src/lib/planning.ts");
  const sqlRevueGestes = lireB("supabase/migrations/20261012_revue_finale.sql");
  verdict("Revue · déplacer vérifie aussi programme, étape et rang, et applique la règle du jour dans la même transaction",
    gestes.includes("{ programmeId: cible.programmeId, etapeId: cible.etapeId, rang: cible.rang }")
      && planningSrc.includes('.rpc("deplacer_reservation"') && planningSrc.includes('.eq("etape_consommee_id", attendu.etapeId)')
      && sqlRevueGestes.includes("and etape_consommee_id = nullif(p->>'etape_id', '')::uuid")
      && sqlRevueGestes.includes("and rang is not distinct from nullif(p->>'rang', '')::int"), "");
  verdict("Revue · « Pas d'entraînement » en une transaction ; une compensation ratée se dit « partiel », jamais « rien n'a changé »",
    gestes.includes('.rpc("retirer_le_jour"') && gestes.includes('return { ok: false, raison: "partiel" };')
      && sqlRevueGestes.includes("if v_n = 0 then return jsonb_build_object('resultat', 'changee'); end if;")
      && sqlRevueGestes.indexOf("delete from public.intentions_entrainement\n     where id = v_resa") < sqlRevueGestes.indexOf("insert into public.exceptions_jour"), "");
  verdict("R9b · une adaptation qui masque l'étape au jour d'arrivée refuse, et la trace d'adaptation s'écrit",
    gestes.includes('if (etapeMasquee(etape.id, aLArrivee)) return { ok: false, raison: "masquee" };') && gestes.includes("adaptation_id: aLArrivee?.id ?? null"), "tour 42");
  verdict("R9b · « Pas d'entraînement » ne retire que la réservation encore là ce jour-là, et ne reste jamais à moitié",
    gestes.includes("retirerReservationDuJour(userId, reservationId, date)") && gestes.includes("await poserException(userId, date, avant);"), "tour 42");
  verdict("R9b · « Mettre une autre séance » ne retire rien avant l'enregistrement de la nouvelle",
    !ecran.includes("retirerIntention") && page.includes("const ok = await planifierSeance(s, date);")
      && page.indexOf("const ok = await planifierSeance(s, date);") < page.indexOf("await retirerReservationDuJour(user.id, liberer.id, liberer.date)")
      && ecran.includes("elle n&apos;est ni faite, ni passée"), "tour 42");
  verdict("R9b · « Voir les exercices » d'une réservation lit sa prescription figée",
    ecran.includes("const fixee = pose ?? reservation;") && ecran.includes("if (fixee) { setExos((fixee.exerciseList ?? []).map((e) => e.name)); return; }"), "tour 42");
  const mesJours = lireB("src/components/semaine/MesJoursSheet.tsx");
  verdict("R9b · premier choix des jours : lecture ratée ≠ rien, retrait par identité, deux échecs distincts",
    mesJours.includes("setMobilierIllisible(true)") && !mesJours.includes("setMobilier([]); });")
      && mesJours.includes("libererMobilierAnnonce(userId, mobilier.map((d) => d.id)") && !mesJours.includes("libererMobilier(")
      && mesJours.includes("Tes jours sont enregistrés, mais les anciennes séances sont encore là"), "tour 42");
  verdict("R9b · « Refais ma semaine » refuse sur calendrier illisible",
    assistant.includes('if (!cal) {\n        say(voix(guideRef.current, "impasse.regen_calendrier_illisible"));'), "tour 42");
  verdict("R9b · photos naturelles : aucune prévision ni conflit atténué par l'opacité",
    !/opacity:\s*prevuSeul|opacity:\s*p\?\.conflit/.test(ecran) && !page.includes('style={{ position: "absolute", inset: 0, opacity: 0.5 }}'), "verrou 2026-07-13");
  verdict("R9b · retirer une réservation la supprime, jamais un statut écrit (elle glisse)",
    !/statut:\s*"passee"|status:\s*"skipped"|marquerIntention/.test(gestes + ecran), "");
  verdict("R9b · la feuille d'un jour sort par un portail et verrouille la page",
    feuille.includes("createPortal(") && feuille.includes("lockBodyModal()"), "");
  verdict("R9b · « Je m'absente », jamais « absente » ni « absent·e »",
    absence.includes("Je m&apos;absente") && !/absent·e|\babsente?\b/i.test(absence.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/Je m&apos;absente/g, "")), "");
  verdict("R9b · une lecture ratée dit qu'elle n'a pas pu lire, jamais une semaine vide",
    ecran.includes("if (!proj) { setIllisible(true); return; }") && ecran.includes("Je n&apos;arrive pas à lire ton planning"), "");
  /* R9c · une réservation GARDÉE d'une version archivée peut porter le même
     rang qu'une occurrence du nouveau programme : l'appariement se fait par
     le rang ET l'étape. */
  {
    const neuve = intention({ id: "neuve", date: "2026-10-10", title: "Haut du corps", etapeId: "B", rang: 2 });
    const gardee = intention({ id: "gardee", date: "2026-10-10", title: "Push", etapeId: "ANCIENNE", rang: 2 });
    const res = resoudre(cal(), { ...base, reserves: [{ rang: 2, etapeId: "B", date: "2026-10-10" }] }, [{ rang: 2, etapeId: "B", date: "2026-10-10" }]);
    const el = lignes(cal(), [fait, gardee, neuve], res).find((x) => x.date === "2026-10-10")!.elements;
    const lu = el.map((e) => e.genre + ":" + (e.genre === "prevu" ? e.intention?.id : e.genre === "pose" ? e.intention.id : "")).join(",");
    verdict("R9c · une réservation gardée de l'ancienne version reste visible, sans voler l'intention de la nouvelle",
      lu === "pose:gardee,prevu:neuve", lu);
  }
}

/* ── R9a · tour 43 · ERREUR ≠ ABSENCE DANS LES CONTRATS DE LECTURE.
   Le VRAI `lireProgrammeActif` et le VRAI `getOrCreateProgramme`, un faux
   client qui sert une réponse par table et note toute écriture. ── */
{
  type Rep = { data: unknown; error: { message: string } | null };
  const ok = (data: unknown): Rep => ({ data, error: null });
  const ko: Rep = { data: null, error: { message: "timeout" } };
  const faux = (reps: Record<string, Rep>) => {
    const ecrit: string[] = [];
    const client = {
      from: (table: string) => {
        const ch: Record<string, unknown> = {};
        const rep = () => Promise.resolve(reps[table] ?? ok(null));
        for (const m of ["select", "eq", "order", "limit"]) ch[m] = () => ch;
        for (const m of ["insert", "update", "delete", "upsert"]) ch[m] = () => { ecrit.push(table + "." + m); return ch; };
        ch.maybeSingle = rep; ch.single = rep;
        ch.then = (a: (v: Rep) => unknown, b?: (e: unknown) => unknown) => rep().then(a, b);
        return ch;
      },
      rpc: () => { ecrit.push("rpc"); return Promise.resolve(ok(null)); },
    } as unknown as Parameters<typeof lireProgrammeActif>[1];
    return { client, ecrit };
  };
  const leve = async (f: () => Promise<unknown>) => { try { await f(); return false; } catch { return true; } };
  const prog = { id: "p1", nom: "P", intention: null, statut: "actif", origine: "systeme", position_initiale: 1 };
  const etapes = [{ id: "e1", position: 1, nom: "Push", nature: "seance", duree_min: null, origine: "systeme" }];

  const f1 = faux({ programmes: ko });
  const f2 = faux({ programmes: ok(prog), programme_seances: ko });
  const f3 = faux({ programmes: ok(null) });
  const f4 = faux({ programmes: ok(prog), programme_seances: ok(etapes) });
  const l1 = await leve(() => lireProgrammeActif("u", f1.client));
  const l2 = await leve(() => lireProgrammeActif("u", f2.client));
  const a3 = await lireProgrammeActif("u", f3.client);
  const a4 = await lireProgrammeActif("u", f4.client);
  verdict("R9a · tour 43 · panne sur `programmes` : lève, jamais « aucun programme »", l1, "");
  verdict("R9a · tour 43 · panne sur `programme_seances` : lève, jamais un cycle vide", l2, "");
  verdict("R9a · tour 43 · absence confirmée → null, programme lu → son cycle",
    a3 === null && a4?.cycle.length === 1 && a4.cycle[0].nom === "Push", "");

  const c1 = faux({ programmes: ko });
  const c2 = faux({ programmes: ok(prog), programme_seances: ko });
  const c3 = faux({ programmes: ok(null), contexte_entrainement: ko });
  const g1 = await leve(() => getOrCreateProgramme("u", c1.client));
  const g2 = await leve(() => getOrCreateProgramme("u", c2.client));
  const g3 = await leve(() => getOrCreateProgramme("u", c3.client));
  verdict("R9a · tour 43 · une panne de lecture ne crée jamais de programme",
    g1 && g2 && g3 && c1.ecrit.length + c2.ecrit.length + c3.ecrit.length === 0,
    `levées ${[g1, g2, g3].filter(Boolean).length}/3 · écritures ${[...c1.ecrit, ...c2.ecrit, ...c3.ecrit].join(",") || "aucune"}`);
  const c4 = faux({ programmes: ok(null), contexte_entrainement: ok({ seances_cible: 0, lieu: null, materiel: null }) });
  const g4 = await getOrCreateProgramme("u", c4.client);
  verdict("R9a · tour 43 · cible à zéro (réponse confirmée) : null, rien d'écrit", g4 === null && c4.ecrit.length === 0, "");

  const hook = readFileSync("src/hooks/useJournee.ts", "utf8");
  const garde = hook.indexOf("if (suivante && !lu) { indisponibleEtGarder(); return; }");
  verdict("R9a · tour 43 · une étape au modèle illisible part en indisponible, avant toute publication",
    garde > 0 && garde < hook.indexOf("setIndisponible(false);"), "");
}

/* ── R9c · LE PROGRAMME PAR PRIORITÉS. Le VRAI composeur, la VRAIE banque,
   la VRAIE préparation de l'écriture, et des pannes injectées. ── */
{
  const C = await import("@/lib/composeurProgramme");
  const B = await import("@/lib/banqueEtapes");
  const M = await import("@/lib/monProgramme");
  const { cycleDeReference, contexteDe } = await import("@/lib/planning");
  const noms = (c: { etapes: { nom: string }[] }) => c.etapes.map((e) => e.nom).join(" · ");

  const lina = C.composerProgramme({ priorites: ["dos", "fessiers"], seances: 3 });
  verdict("R9c · Lina (dos puis fessiers, 3 jours) : Dos & fessiers · Haut du corps · Fessiers & dos",
    noms(lina) === "Dos & fessiers · Haut du corps · Fessiers & dos"
      && lina.passages.every((p) => p.fois === 2) && lina.nom === "Dos & fessiers", noms(lina));
  const bras = C.composerProgramme({ priorites: ["bras", "epaules"], seances: 3 });
  verdict("R9c · bras et épaules : le complément est le bas du corps", noms(bras) === "Bras & épaules · Bas du corps · Épaules & bras", noms(bras));

  /* Balayage : toutes les priorités (une ou deux), de 1 à 6 jours. */
  const combis: string[][] = [];
  for (const a of B.ZONES) { combis.push([a]); for (const b of B.ZONES) if (b !== a) combis.push([a, b]); }
  let fautes: string[] = [];
  for (const pr of combis) for (let n = 1; n <= 6; n++) {
    const c = C.composerProgramme({ priorites: pr as never, seances: n });
    const liste = c.etapes.map((e) => e.nom);
    if (liste.length !== n) fautes.push(`${pr}/${n}: ${liste.length} séances`);
    if (new Set(liste).size !== liste.length) fautes.push(`${pr}/${n}: doublon`);
    if (c.etapes.some((e, i) => e.position !== i + 1)) fautes.push(`${pr}/${n}: positions`);
    if (n >= 2) for (const z of pr) {
      const fois = liste.filter((nom) => (B.zonesDuNom(nom) ?? []).includes(z as never)).length;
      if (fois < 2) fautes.push(`${pr}/${n}: ${z} ${fois}×`);
    }
    if (JSON.stringify(c) !== JSON.stringify(C.composerProgramme({ priorites: pr as never, seances: n }))) fautes.push(`${pr}/${n}: non déterministe`);
  }
  verdict("R9c · une séance par jour, noms uniques, et dès 2 jours chaque priorité revient au moins 2 fois (" + combis.length * 6 + " cas)",
    fautes.length === 0, fautes.slice(0, 4).join(" ; "));
  verdict("R9c · « Un peu de tout » reprend le cycle de référence, de 1 à 6 jours",
    [1, 2, 3, 4, 5, 6].every((n) => noms(C.composerProgramme({ priorites: [], seances: n })) === cycleDeReference(n).join(" · ")), "");

  /* La composition : 5 exercices, praticables, sans doublon, à chaque lieu. */
  fautes = [];
  for (const a of B.ZONES) for (const b of B.ZONES) {
    if (a === b) continue;
    const nom = B.nomDeZones(a, b);
    const rond = B.zonesDuNom(nom);
    if (!rond || rond[0] !== a || rond[1] !== b) fautes.push(`${nom}: nom illisible`);
    for (const lieu of ["salle", "halteres", "poids"] as const) {
      try {
        const l = B.composerEtape(nom, { lieu, orientation: "general", niveau: null, version: B.COMPOSITION_VERSION });
        if (l.length !== B.EXERCICES_PAR_ETAPE) fautes.push(`${nom}@${lieu}: ${l.length}`);
        if (new Set(l.map((x) => x.exercice_cle)).size !== l.length) fautes.push(`${nom}@${lieu}: doublon`);
        if (l.some((x) => x.fonction === "cardio")) fautes.push(`${nom}@${lieu}: cardio`);
        const permis = new Set(Object.values(B.BANQUE[lieu]).flat().map((e) => e.nom));
        if (l.some((x) => !permis.has(x.exercice_nom) && !permis.has(B.BANQUE[lieu]["Full Body"].find((e) => e.nom === x.exercice_nom)?.nom ?? ""))) {
          const hors = l.filter((x) => ![...permis].some((p) => p === x.exercice_nom));
          if (hors.length) fautes.push(`${nom}@${lieu}: hors banque ${hors.map((h) => h.exercice_nom)}`);
        }
      } catch (e) { fautes.push(`${nom}@${lieu}: ${(e as Error).message}`); }
    }
  }
  verdict("R9c · chaque séance de zones : 5 exercices de la banque du lieu, sans doublon, aux 3 lieux (" + 42 * 3 + " cas)",
    fautes.length === 0, fautes.slice(0, 4).join(" ; "));
  const ctxSalle = { lieu: "salle" as const, orientation: "general" as const, niveau: null, version: B.COMPOSITION_VERSION };
  const dosSalle = B.composerEtape("Dos & fessiers", ctxSalle);
  verdict("R9c · « Dos & fessiers » en salle : trois du dos d'abord, puis deux des fessiers, un repère par zone",
    dosSalle.slice(0, 3).every((l) => B.FONCTIONS_DE_ZONE.dos.includes(l.fonction))
      && dosSalle.slice(3).every((l) => B.FONCTIONS_DE_ZONE.fessiers.includes(l.fonction))
      && dosSalle[0].statut === "repere" && dosSalle[3].statut === "repere",
    dosSalle.map((l) => l.exercice_nom + (l.statut === "repere" ? "*" : "")).join(", "));
  verdict("R9c · les étapes historiques ne changent pas d'un exercice",
    Object.keys(B.BANQUE.salle).every((nom) => JSON.stringify(B.entreesDe(nom, "salle")) === JSON.stringify(B.BANQUE.salle[nom]))
      && JSON.stringify(B.entreesDe("Inconnue", "poids")) === JSON.stringify(B.BANQUE.poids["Full Body"]), "");

  verdict("R9c · les priorités se relisent dans le programme",
    JSON.stringify(C.prioritesDeLIntention(lina.intention)) === '["dos","fessiers"]'
      && JSON.stringify(C.prioritesDeLIntention("priorites:equilibre")) === "[]"
      && C.prioritesDeLIntention(null) === null && C.prioritesDeLIntention("Santé générale") === null
      && JSON.stringify(C.prioritesValides(["dos", "dos", "inconnue", "bras", "abdos"])) === '["dos","bras"]', "");

  /* Les réservations de l'ancienne version : rien ne s'efface sans choix. */
  const resas = [
    { id: "r2", date: "2026-10-14", titre: "Pull" },
    { id: "r1", date: "2026-10-12", titre: "Push" },
    { id: "r3", date: null, titre: "Bas du corps" },
    { id: "r4", date: "2026-10-16", titre: "Push" },
  ];
  const tous = { r1: "remplacer", r2: "remplacer", r3: "garder", r4: "remplacer" } as const;
  const plan = C.planDesRemplacements(resas, tous, lina.etapes);
  verdict("R9c · un choix manquant, ou « remplacer » sans jour : rien ne se prépare",
    C.planDesRemplacements(resas, { r1: "garder", r2: "retirer", r4: "garder" }, lina.etapes) === null
      && C.planDesRemplacements(resas, { ...tous, r3: "remplacer" }, lina.etapes) === null, "");
  verdict("R9c · les remplacements prennent les occurrences 1, 2, 3 du nouveau programme, dans l'ordre des jours",
    JSON.stringify(plan?.map((r) => `${r.intentionId}:${r.rang}:${r.nom}`)) === JSON.stringify(["r1:1:Dos & fessiers", "r2:2:Haut du corps", "r4:3:Fessiers & dos"]),
    JSON.stringify(plan));
  const gen = { ctx: "salle" as const, goals: ["Prise de masse"], level: "debutant" };
  const demande = M.preparerActivation("act-1", "p-ancien", lina, gen, resas, tous, "peu");
  verdict("R9c · l'aperçu est ce qui s'écrit : mêmes noms, mêmes exercices, même contexte",
    !!demande && demande.etapes.every((e) => JSON.stringify(e.lignes) === JSON.stringify(B.composerEtape(e.nom, contexteDe(gen))))
      && demande.contexte.orientation === "masse" && demande.ancien_id === "p-ancien"
      && Object.keys(demande.choix).sort().join() === "r1,r2,r3,r4"
      && demande.choix.r3.choix === "garder" && demande.choix.r3.position === undefined
      && demande.choix.r4.position === 3 && demande.choix.r4.rang === 3, "");
  verdict("R9c · sans réponse pour chaque séance prévue, aucune demande d'activation",
    M.preparerActivation("act-1", "p", lina, gen, resas, { r1: "garder" }, "peu") === null, "");

  /* Pannes injectées : la lecture lève, l'activation nomme chaque issue. */
  type Rep = { data: unknown; error: { code?: string; message: string } | null };
  const lecture = (rep: Rep) => {
    const ch: Record<string, unknown> = {};
    for (const m of ["select", "eq", "not", "order"]) ch[m] = () => ch;
    ch.then = (a: (v: Rep) => unknown, b?: (e: unknown) => unknown) => Promise.resolve(rep).then(a, b);
    return { from: () => ch } as unknown as Parameters<typeof M.reservationsAChoisir>[2];
  };
  let leve = false;
  try { await M.reservationsAChoisir("u", "p", lecture({ data: null, error: { message: "timeout" } })); } catch { leve = true; }
  const lues = await M.reservationsAChoisir("u", "p", lecture({ data: [{ id: "x", date: null, title: null }], error: null }));
  verdict("R9c · une lecture ratée des séances prévues lève, jamais « rien à décider »",
    leve && lues.length === 1 && lues[0].titre === "Séance", "");
  const rpc = (rep: Rep) => ({ rpc: () => Promise.resolve(rep) }) as unknown as Parameters<typeof M.activerProgramme>[1];
  const feuilleProgRevue = readFileSync("src/components/programme/MonProgrammeSheet.tsx", "utf8");
  {
    const Bq = await import("@/lib/banqueEtapes");
    const lim = Bq.limiteDeLEtape("Abdos & dos", "salle");
    verdict("Revue · Abdos & dos à la salle : la limite est dite, pas « 3 + 2 »",
      !!lim && lim.zone === "abdos" && lim.trouves === 1 && lim.surtout === "dos"
        && Bq.phraseLimite(lim) === "1 exercice d’abdos seulement ici : la séance travaille surtout le dos."
        && Bq.limiteDeLEtape("Dos & bras", "salle") === null && Bq.limiteDeLEtape("Push", "salle") === null,
      lim ? Bq.phraseLimite(lim) : "aucune");
    verdict("Revue · zéro jour choisi n'invente pas de fréquence, et la fréquence se dit « dans le cycle »",
      feuilleProgRevue.includes('const aucunJour = !!calendrier?.choisi && calendrier.jours.length === 0;')
        && feuilleProgRevue.includes('aucunJour ? "Aucun jour choisi"') && feuilleProgRevue.includes("fois dans le cycle.")
        && !feuilleProgRevue.includes("fois par semaine.") && feuilleProgRevue.includes("phraseLimite(limites[i]!)"), "");
  }
  const issues = await Promise.all([
    M.activerProgramme(demande!, rpc({ data: { resultat: "ok", programme_id: "nv" }, error: null })),
    M.activerProgramme(demande!, rpc({ data: { resultat: "programme_change" }, error: null })),
    M.activerProgramme(demande!, rpc({ data: { resultat: "choix_incomplets" }, error: null })),
    M.activerProgramme(demande!, rpc({ data: null, error: { code: "PGRST202", message: "absente" } })),
    M.activerProgramme(demande!, rpc({ data: null, error: { message: "timeout" } })),
    M.activerProgramme(demande!, rpc({ data: null, error: { code: "23505", message: "remplacement_impossible" } })),
    M.activerProgramme(demande!, rpc({ data: { resultat: "apercu_perime" }, error: null })),
  ]);
  verdict("R9c · l'activation nomme ses issues : ok, programme changé, choix incomplets, pas ouverte, incertain, échec, aperçu périmé",
    JSON.stringify(issues.map((r) => (r.ok ? "ok" : r.raison)))
      === JSON.stringify(["ok", "programme_change", "choix_incomplets", "pas_ouvert", "incertain", "echec", "apercu_perime"]),
    JSON.stringify(issues));
  verdict("Revue · une réponse perdue n'affirme jamais « rien n'a été modifié » ; le rejeu porte la même identité",
    !feuilleProgRevue.includes("La connexion a coupé avant la réponse. Réessaie : si c’était déjà passé, rien ne sera fait deux fois.") ? false
      : feuilleProgRevue.includes("if (activationRef.current?.cle !== cle) activationRef.current = { cle, id: crypto.randomUUID() };")
        && !!demande && typeof demande.activation_id === "string"
        && Object.values(demande.choix).every((c) => c.approuve && "date" in c.approuve && "rang" in c.approuve && "etape" in c.approuve), "");

  /* Le chemin : la base est le dernier mot. */
  const sql = readFileSync("supabase/migrations/20261010_r9c_activer_programme.sql", "utf8");
  verdict("R9c · la fonction SQL refuse sans choix pour chaque réservation, et sur une version changée",
    sql.includes("return jsonb_build_object('resultat', 'choix_incomplets');")
      && sql.includes("if v_actif is distinct from v_ancien then") && sql.includes("for update;"), "");
  verdict("R9c · elle archive, ferme les adaptations, crée cycle et modèles, et remplace par `ecrire_occurrence`",
    sql.includes("set statut = 'archive', archive_le = now()") && sql.includes("set statut = 'terminee', fermee_le = now()")
      && sql.includes("public.ecrire_modele(") && sql.includes("public.ecrire_occurrence(")
      && sql.includes("raise exception 'remplacement_impossible") && !/statut\s*=\s*'(faite|passee)'/.test(sql), "");
  const feuilleProg = readFileSync("src/components/programme/MonProgrammeSheet.tsx", "utf8");
  const pageProg = readFileSync("src/app/progression/page.tsx", "utf8");
  verdict("R9c · « Activer » refuse en le disant, jamais un bouton muet, et rien ne s'écrit avant l'aperçu",
    feuilleProg.includes("aria-disabled={!!blocage || envoi}") && feuilleProg.includes("{refus && blocage &&")
      && !/\.from\(|\.insert\(|\.update\(|\.delete\(/.test(feuilleProg) && feuilleProg.includes("preparerActivation("), "");
  // Louis, 2026-10-11 : « Mon programme » a quitté le haut d'Entraînement
  // (« pas super clair »). Le contrôle s'inverse : l'entrée ne revient pas
  // en tête sans décision.
  verdict("R9c · l'entrée « Mon programme » vit dans la vue Programme, plus en haut d'Entraînement",
    pageProg.indexOf('onMonProgramme={() => setSheet("programme")}') > pageProg.indexOf('{vue === "programme" && user && (') && pageProg.indexOf('{vue === "programme" && user && (') > 0, "");
  const base = readFileSync("src/lib/projectionBase.ts", "utf8");
  const PB = await import("@/lib/projectionBase");
  const occ = PB.joursOccupes([
    { date: "2026-10-07", etape: "e-pull-ancien", programme: "ancien" },
    { date: "2026-10-08", etape: "e-push", programme: "actif" },
    { date: "2026-10-09", etape: null, programme: null },
  ], "actif");
  verdict("R9c · une séance gardée d'une version archivée occupe son jour dans la projection",
    JSON.stringify(occ) === JSON.stringify(["2026-10-07", "2026-10-09"]) && base.includes("return joursOccupes("), JSON.stringify(occ));
  const cron = readFileSync("src/app/api/cron/reminders/route.ts", "utf8");
  verdict("Revue · le cron lit les MÊMES occupations et ne remplace pas une réservation gardée d'une autre version",
    !cron.includes("occupes: []") && cron.includes("occupes: joursOccupes(")
      && cron.includes("if (p.seanceProgramme && p.programmeDuJour !== prog.id) { p.seanceProgramme = false; continue; }"), "");
}

/* ── R7 · LA VARIÉTÉ. La VRAIE banque, la VRAIE variation, le VRAI
   recouvrement, et le réglage lu avec des pannes injectées. ── */
{
  const B = await import("@/lib/banqueEtapes");
  const V = await import("@/lib/variete");
  const VB = await import("@/lib/varieteBase");
  const M = await import("@/lib/monProgramme");
  const C = await import("@/lib/composeurProgramme");
  const { contexteDe } = await import("@/lib/planning");
  const lieux = ["salle", "halteres", "poids"] as const;
  const etapes = [...Object.keys(B.BANQUE.salle), "Dos & fessiers", "Fessiers & dos", "Pectoraux & épaules", "Jambes & abdos", "Bras & dos"];
  const modes = V.VARIETES;
  const ctxDe = (lieu: (typeof lieux)[number]) => contexteDe({ ctx: lieu, goals: ["Prise de masse"], level: "debutant" });

  let reperesFixes = true, emplacementsFixes = true, sansDoublon = true, memeFonction = true, praticable = true;
  let rang1Modele = true, habituelsModele = true, peuUnSeul = true, deterministe = true;
  let changementsPeu = 0, changementsBeaucoup = 0, cas = 0;
  for (const lieu of lieux) {
    const ctx = ctxDe(lieu);
    const permis = new Set(exercicesDisponibles(lieu).map((e) => e.name));
    for (const nom of etapes) {
      const modele = B.composerEtape(nom, ctx);
      for (const mode of modes) for (let rang = 1; rang <= 14; rang++) {
        cas++;
        const l = V.varierLignes(modele, rang, mode, ctx, 1);
        if (JSON.stringify(l) !== JSON.stringify(V.varierLignes(modele, rang, mode, ctx, 1))) deterministe = false;
        if (l.length !== modele.length) emplacementsFixes = false;
        let diff = 0;
        l.forEach((x, i) => {
          const m = modele[i];
          if (x.emplacement !== m.emplacement) emplacementsFixes = false;
          if (m.statut === "repere" && JSON.stringify(x) !== JSON.stringify(m)) reperesFixes = false;
          if (x.exercice_nom !== m.exercice_nom) {
            diff++;
            if (x.fonction !== m.fonction) memeFonction = false;
            if (!permis.has(x.exercice_nom)) praticable = false;
          }
        });
        if (new Set(l.map((x) => x.exercice_nom)).size !== l.length) sansDoublon = false;
        if (rang === 1 && diff > 0) rang1Modele = false;
        if (mode === "habituels" && diff > 0) habituelsModele = false;
        if (mode === "peu" && diff > 1) peuUnSeul = false;
        if (mode === "peu") changementsPeu += diff;
        if (mode === "beaucoup") changementsBeaucoup += diff;
      }
    }
  }
  verdict(`R7 · les repères ne bougent dans aucun mode (${cas} cas : 3 lieux, ${etapes.length} séances, 3 modes, rangs 1 à 14)`, reperesFixes, "");
  verdict("R7 · l'ordre et les emplacements ne changent jamais (le journal s'y rattache)", emplacementsFixes, "");
  verdict("R7 · un remplaçant a la MÊME fonction, il est praticable au lieu, et rien n'est en double", memeFonction && praticable && sansDoublon,
    JSON.stringify({ memeFonction, praticable, sansDoublon }));
  verdict("R7 · la première occurrence est le modèle tel qu'il est, et « habituels » le garde toujours", rang1Modele && habituelsModele, "");
  verdict("R7 · « un peu » change au plus un exercice par séance ; « beaucoup » en change davantage",
    peuUnSeul && changementsPeu > 0 && changementsBeaucoup > changementsPeu, `${changementsPeu} / ${changementsBeaucoup}`);
  verdict("R7 · pure : les mêmes réglages et le même rang donnent la même séance, sur tous les appareils", deterministe, "");

  /* Une séance manquée garde ses exercices : elle garde son rang (R6),
     donc le même contenu, quel que soit le jour où on la fait. */
  const ctxSalle = ctxDe("salle");
  const push = B.composerEtape("Haut du corps", ctxSalle);
  const r3 = V.varierLignes(push, 3, "peu", ctxSalle, 1).map((x) => x.exercice_nom);
  const r3plusTard = V.varierLignes(push, 3, "peu", ctxSalle, 1).map((x) => x.exercice_nom);
  const r4 = V.varierLignes(push, 4, "peu", ctxSalle, 1).map((x) => x.exercice_nom);
  verdict("R7 · une séance manquée garde ses exercices ; la suivante a sa propre nouveauté",
    JSON.stringify(r3) === JSON.stringify(r3plusTard) && JSON.stringify(r3) !== JSON.stringify(r4), JSON.stringify([r3, r4]));
  const ligneInconnue = { ...push[push.length - 1], statut: "complementaire" as const, fonction: "cardio" as const };
  verdict("R7 · un complémentaire sans équivalent dans la banque du lieu reste ce qu'il est",
    V.vivierDeFonction("charniere_hanche", "halteres").length === 0
      && JSON.stringify(V.varierLignes(B.composerEtape("Pull", ctxDe("poids")), 5, "beaucoup", ctxDe("poids"), 1).filter((x) => x.statut === "repere"))
        === JSON.stringify(B.composerEtape("Pull", ctxDe("poids")).filter((x) => x.statut === "repere"))
      && !!ligneInconnue, "");

  /* « Ton dos a travaillé hier » */
  const auj = "2026-10-06", hier = "2026-10-05";
  const fessiersDos = B.composerEtape("Fessiers & dos", ctxSalle);
  const lina = V.recouvrement(fessiersDos, [{ exercice_nom: "Rowing haltère", jour: hier }], auj, hier);
  verdict("R7 · Lina : le rowing de jeudi et le tirage de vendredi se recoupent → « Ton dos a travaillé hier. »",
    lina?.zone === "dos" && lina.quand === "hier" && V.phraseRecouvrement(lina) === "Ton dos a travaillé hier."
      && V.libelleAllege("dos") === "Version plus légère pour le dos", JSON.stringify(lina));
  verdict("R7 · rien à dire : séance d'avant-hier, abdos seuls, ou zone que la séance ne travaille pas",
    V.recouvrement(fessiersDos, [{ exercice_nom: "Rowing haltère", jour: "2026-10-04" }], auj, hier) === null
      && V.recouvrement(fessiersDos, [{ exercice_nom: "Crunch", jour: hier }], auj, hier) === null
      && V.recouvrement(B.composerEtape("Bas du corps", ctxSalle), [{ exercice_nom: "Développé couché", jour: hier }], auj, hier) === null, "");
  verdict("R7 · plus tôt aujourd'hui l'emporte sur hier, et la phrase s'accorde",
    V.phraseRecouvrement(V.recouvrement(B.composerEtape("Bas du corps", ctxSalle),
      [{ exercice_nom: "Squat", jour: hier }, { exercice_nom: "Presse à cuisses", jour: auj }], auj, hier)!) === "Tes jambes ont travaillé aujourd'hui.", "");
  const leger = V.allegerPourZone(fessiersDos, "dos");
  verdict("R7 · la version légère : une série de moins là où ça vient de travailler, mêmes exercices, mêmes emplacements",
    leger.every((x, i) => x.exercice_nom === fessiersDos[i].exercice_nom && x.emplacement === fessiersDos[i].emplacement
      && x.series === (V.zonesDeFonction(fessiersDos[i].fonction).includes("dos") ? Math.max(1, fessiersDos[i].series - 1) : fessiersDos[i].series))
      && leger.some((x, i) => x.series !== fessiersDos[i].series), "");
  const liste = B.projeterPrescription(fessiersDos);
  verdict("R7 · la même règle sur une séance déjà écrite (liste projetée)",
    V.allegerExercices(liste, "dos").every((e, i) => e.sets === leger[i].series), "");

  /* L'activation écrit, pour chaque remplacement, les lignes de SON rang. */
  const prog = C.composerProgramme({ priorites: ["dos", "fessiers"], seances: 3 });
  const gen = { ctx: "salle" as const, goals: ["Prise de masse"], level: "debutant" };
  const resas = [{ id: "a", date: "2026-10-07", titre: "Push" }, { id: "b", date: "2026-10-09", titre: "Pull" }, { id: "c", date: "2026-10-12", titre: "Bas" }, { id: "d", date: "2026-10-14", titre: "Full" }];
  const tous = { a: "remplacer", b: "remplacer", c: "remplacer", d: "remplacer" } as const;
  const dem = M.preparerActivation("act-1", null, prog, gen, resas, tous, "beaucoup")!;
  const ctxG = contexteDe(gen);
  verdict("R7 · l'activation : chaque séance remplacée porte les exercices de son rang, la première est le modèle",
    !!dem && JSON.stringify(dem.choix.a.lignes) === JSON.stringify(B.composerEtape(prog.etapes[0].nom, ctxG))
      && JSON.stringify(dem.choix.d.lignes) === JSON.stringify(V.lignesDeLOccurrence(B.composerEtape(prog.etapes[0].nom, ctxG), 4, "beaucoup", ctxG, prog.etapes.length).lignes)
      && JSON.stringify(dem.choix.d.lignes) !== JSON.stringify(dem.choix.a.lignes)
      && JSON.stringify(dem.choix.b.lignes) === JSON.stringify(B.composerEtape(prog.etapes[1].nom, ctxG))
      && JSON.stringify(dem.choix.c.lignes) === JSON.stringify(B.composerEtape(prog.etapes[2].nom, ctxG)), "");

  /* Revue finale (P2) · la rotation suit le PASSAGE de chaque étape, pas
     le rang global : toutes les longueurs de cycle, toutes les positions. */
  let premiereModele = true, tourneParPassage = true, rangGlobalFige = false;
  for (let k = 1; k <= 6; k++) for (let pos = 1; pos <= k; pos++) {
    const mod = B.composerEtape("Haut du corps", ctxSalle);
    const rangs = Array.from({ length: 6 }, (_, n) => pos + n * k);
    const vues = rangs.map((r) => JSON.stringify(V.varierLignes(mod, r, "peu", ctxSalle, k)));
    if (vues[0] !== JSON.stringify(mod)) premiereModele = false;
    for (let n = 0; n < rangs.length; n++) if (V.passageDuRang(rangs[n], k) !== n) tourneParPassage = false;
    if (k === 2 && pos === 2 && new Set(vues.slice(1)).size < 2) rangGlobalFige = true;
  }
  verdict("Revue · la première occurrence de chaque étape est son modèle (celui de l'aperçu), cycles de 1 à 6, toutes positions",
    premiereModele, "");
  verdict("Revue · le passage d'une étape avance d'un cran par tour, quelle que soit sa position",
    tourneParPassage, "");
  verdict("Revue · « Haut du corps » 2ᵉ d'un cycle de deux : ses passages successifs ne donnent plus tous la même variante",
    !rangGlobalFige, "");

  /* Le réglage : erreur ≠ absence. */
  type Rep = { data: unknown; error: { code?: string; message: string } | null };
  const cl = (rep: Rep) => {
    const ch: Record<string, unknown> = {};
    for (const m of ["select", "eq"]) ch[m] = () => ch;
    ch.maybeSingle = () => Promise.resolve(rep);
    ch.upsert = () => Promise.resolve(rep);
    return { from: () => ch } as unknown as Parameters<typeof VB.lireVariete>[1];
  };
  const lus = await Promise.all([
    VB.lireVariete("u", cl({ data: { variete: "beaucoup" }, error: null })),
    VB.lireVariete("u", cl({ data: null, error: null })),
    VB.lireVariete("u", cl({ data: { variete: null }, error: null })),
    VB.lireVariete("u", cl({ data: null, error: { code: "42703", message: "column contexte_entrainement.variete does not exist" } })),
    VB.lireVariete("u", cl({ data: null, error: { message: "timeout" } })),
  ]);
  verdict("R7 · le réglage : lu, absent (défaut), colonne pas encore créée (défaut), panne (on ne sait pas)",
    JSON.stringify(lus) === JSON.stringify(["beaucoup", "peu", "peu", "peu", null]), JSON.stringify(lus));
  const ecrits = await Promise.all([
    VB.ecrireVariete("u", "habituels", cl({ data: null, error: null })),
    VB.ecrireVariete("u", "habituels", cl({ data: null, error: { code: "PGRST204", message: "Could not find the 'variete' column" } })),
    VB.ecrireVariete("u", "habituels", cl({ data: null, error: { code: "23514", message: "violates check constraint contexte_variete_check" } })),
  ]);
  verdict("R7 · l'enregistrement nomme ses issues, et une contrainte refusée n'est pas « pas ouvert »",
    JSON.stringify(ecrits) === JSON.stringify(["ok", "pas_ouvert", "echec"]), JSON.stringify(ecrits));

  /* Le chemin. */
  const src = readFileSync("src/lib/variete.ts", "utf8");
  verdict("R7 · la variété est pure : ni hasard, ni horloge, ni stockage, ni base",
    !/Math\.random|new Date|Date\.now|localStorage|createClient|\.from\(/.test(src), "");
  const hook = readFileSync("src/hooks/useJournee.ts", "utf8");
  const gestes = readFileSync("src/lib/semaineGestes.ts", "utf8");
  verdict("R7 · l'affichage, la relecture avant lancement et « Changer de jour » passent tous par `modeleDeLOccurrence`",
    (hook.match(/modeleDeLOccurrence\(lu,/g) ?? []).length === 2 && gestes.includes("modeleDeLOccurrence(lu,")
      && !/\{ \.\.\.lu, etapeId/.test(hook) && !/\{ \.\.\.lu, etapeId/.test(gestes), "");
  verdict("R7 · un réglage illisible n'est jamais le défaut : l'écran garde ce qu'il montrait, l'écriture refuse",
    hook.includes("if (suivante && !variete) { indisponibleEtGarder(); return; }")
      && hook.includes('if (!variete) throw new Error("variete_illisible");')
      && gestes.includes('if (!variete) return { ok: false, raison: "illisible" };'), "");
  const sql = readFileSync("supabase/migrations/20261011_r7_variete.sql", "utf8");
  const sql9c = readFileSync("supabase/migrations/20261010_r9c_activer_programme.sql", "utf8");
  verdict("R7 · la base : un vocabulaire fermé, nul = défaut ; l'activation écrit les lignes propres à chaque remplacement",
    sql.includes("check (variete is null or variete in ('habituels', 'peu', 'beaucoup'))") && !/update public\.contexte_entrainement/i.test(sql)
      && sql9c.includes("v_lignes := v_rep->'lignes';"), "");
  const feuille = readFileSync("src/components/programme/MonProgrammeSheet.tsx", "utf8");
  verdict("R7 · le réglage dit la phrase commune et les trois choix, dans « Mon programme »",
    feuille.includes("Tes exercices repères restent pour suivre tes progrès.") && feuille.includes("VARIETES.map(")
      && feuille.includes("ecrireVariete(userId, v)"), "");
  const hero = readFileSync("src/components/entrainement/TodayHero.tsx", "utf8");
  verdict("R7 · le héros : un fait, puis « La faire comme prévu », la version légère, et changer de jour",
    hero.includes('recouvrement ? "La faire comme prévu"') && hero.includes("{recouvrement.leger}")
      && (hero.match(/<Fait texte=\{recouvrement\.phrase\} \/>/g) ?? []).length === 2, "");
}

/* ── LOT 0 DE LA BANQUE DE SÉANCES (2026-10-27) · LE RYTHME. « Pourquoi
   c'est tout le temps 12 ? » : les chiffres suivent maintenant le profil
   de l'exercice et le niveau, les complémentaires tournent volume →
   lourd → endurance d'un passage à l'autre, et les repères ne bougent
   pas (une hausse acceptée vise la prochaine occurrence à fourchette
   égale). La VRAIE banque, tous lieux, objectifs et niveaux. ── */
{
  const B = await import("@/lib/banqueEtapes");
  const V = await import("@/lib/variete");
  const RS = await import("@/lib/rythmeSeance");
  const { trouverExercice } = await import("@/lib/exerciseLibrary");
  const lieux = ["salle", "halteres", "poids"] as const;
  const orients = ["general", "masse", "force"] as const;
  const niveaux = ["debutant", "intermediaire", "avance", null] as const;
  const etapes = [...Object.keys(B.BANQUE.salle), "Dos & fessiers", "Pectoraux & épaules", "Jambes & abdos", "Bras & dos", "Fessiers & dos"];

  verdict("Lot 0 · la version suit le passage : volume (le modèle), lourd, endurance, puis volume",
    JSON.stringify([0, 1, 2, 3, 4, -1].map(RS.rythmeDuPassage)) === JSON.stringify(["volume", "lourd", "endurance", "volume", "lourd", "volume"]), "");

  const sansProfil = new Set<string>();
  for (const lieu of lieux) for (const liste of Object.values(B.BANQUE[lieu])) for (const e of liste) {
    const prop = B.PROPRIETES[e.nom];
    if (!prop || prop.fonction === "cardio" || prop.fonction === "pliometrie" || e.reps !== undefined || e.dureeS !== undefined) continue;
    if (trouverExercice(e.nom)?.mode === "temps") continue;
    if (!RS.PROFIL[e.nom]) sansProfil.add(e.nom);
  }
  verdict("Lot 0 · chaque exercice de la banque compté en répétitions a un profil (la fourchette d'objectif n'est plus qu'un repli)",
    sansProfil.size === 0, [...sansProfil].join(", ") || `${Object.keys(RS.PROFIL).length} profils`);

  let premierModele = true, cycleTrois = true, reperesFixes = true, compTournent = true, intacts = true, contraintes = true;
  let lignesReps = 0, douze = 0;
  for (const lieu of lieux) for (const nom of etapes) for (const o of orients) for (const niveau of niveaux) {
    const ctx = { lieu, orientation: o, niveau, version: B.COMPOSITION_VERSION };
    const modele = B.composerEtape(nom, ctx);
    const passages = [0, 1, 2, 3].map((p) => RS.rythmerLignes(modele, p, ctx));
    if (JSON.stringify(passages[0]) !== JSON.stringify(modele)) premierModele = false;
    if (JSON.stringify(passages[3]) !== JSON.stringify(passages[0])) cycleTrois = false;
    modele.forEach((m, i) => {
      const vus = passages.map((p) => p[i]);
      if (m.mesure !== "reps" || !RS.PROFIL[m.exercice_nom]) {
        if (vus.some((x) => JSON.stringify(x) !== JSON.stringify(m))) intacts = false;
        return;
      }
      if (m.statut === "repere" && vus.some((x) => JSON.stringify(x) !== JSON.stringify(m))) reperesFixes = false;
      if (m.statut === "complementaire" && new Set(vus.slice(0, 3).map((x) => `${x.reps_min}-${x.reps_max}`)).size !== 3) compTournent = false;
      for (const x of vus.slice(0, 3)) {
        lignesReps++;
        if (x.reps_cible === 12) douze++;
        if (!(x.series >= 1 && x.series <= 12 && x.reps_min! >= 1 && x.reps_min! <= x.reps_cible! && x.reps_cible! <= x.reps_max! && x.reps_max! <= 100)) contraintes = false;
      }
    });
  }
  verdict("Lot 0 · le premier passage d'une étape est son modèle, et le cycle revient au bout de trois passages", premierModele && cycleTrois, "");
  verdict("Lot 0 · les repères gardent exactement leurs chiffres à chaque passage (R4 : une hausse acceptée vise la prochaine occurrence à fourchette égale)",
    reperesFixes, "");
  verdict("Lot 0 · chaque complémentaire profilé prend trois fourchettes différentes sur trois passages", compTournent, "");
  verdict("Lot 0 · le cardio, les sauts et les exercices tenus ne bougent jamais", intacts, "");
  verdict("Lot 0 · toutes les lignes respectent les contraintes de la base (1 à 12 séries, 1 ≤ min ≤ cible ≤ max ≤ 100)", contraintes, `${lignesReps} lignes`);
  verdict("Lot 0 · 12 répétitions n'est plus la règle : moins d'une ligne sur dix", douze / lignesReps < 0.1, `${douze} sur ${lignesReps}`);

  const pushPoids = [0, 1, 2].map((p) => B.projeterPrescription(RS.rythmerLignes(B.composerEtape("Push", { lieu: "poids", orientation: "general", niveau: null, version: B.COMPOSITION_VERSION }), p, { orientation: "general", niveau: null }))
    .map((e) => `${e.sets}×${e.reps}`).join(" · "));
  verdict("Lot 0 · le cas de Louis : Push au poids du corps n'est plus cinq fois 3 × 12, et ses trois passages diffèrent",
    pushPoids.every((s) => !/^(3×12 reps · ){4}3×12 reps$/.test(s)) && new Set(pushPoids).size === 3, pushPoids.join(" | "));

  /* La base refuse une proposition sur un repère qui a moins de séries
     que son modèle écrit (`version_reduite`) : jamais moins que la
     version 1 (force 5, masse 4, général 3), à aucun niveau. */
  let seriesOk = true;
  for (const o of orients) for (const niveau of niveaux) for (const nom of Object.keys(RS.PROFIL)) for (const r of RS.RYTHMES) {
    const c = RS.chiffres(nom, "repere", r, { orientation: o, niveau });
    if (!c || c.series < B.fourchette(o, "repere").series) seriesOk = false;
  }
  const ligneV1 = { ...B.composerEtape("Push", { lieu: "salle", orientation: "general", niveau: null, version: B.COMPOSITION_VERSION })[0], series: 6 };
  verdict("Lot 0 · un repère ne perd jamais de séries face à un modèle écrit en version 1",
    seriesOk && RS.rythmerLignes([ligneV1], 1, { orientation: "general", niveau: null })[0].series === 6, "");
  verdict("Lot 0 · la force garde la décision 47 sur ses repères chargés (5 × 4 à 6) ; un débutant ne descend jamais sous 6 répétitions chargées",
    JSON.stringify(RS.chiffres("Développé couché", "repere", "lourd", { orientation: "force", niveau: "intermediaire" })) === JSON.stringify({ series: 5, min: 4, max: 6, repos: 180 })
      && orients.every((o) => RS.RYTHMES.every((r) => (["repere", "complementaire"] as const).every((s) => (RS.chiffres("Rowing haltère", s, r, { orientation: o, niveau: "debutant" })?.min ?? 0) >= 6))),
    "");
  verdict("Lot 0 · le niveau change les chiffres : débutant, intermédiaire et avancé ne reçoivent pas les mêmes",
    new Set((["debutant", "intermediaire", "avance"] as const).map((n) => JSON.stringify(RS.chiffres("Rowing haltère", "complementaire", "lourd", { orientation: "general", niveau: n })))).size === 3, "");

  /* Le chemin : un seul passage pour toutes les occurrences. */
  const srcRythme = readFileSync("src/lib/rythmeSeance.ts", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  verdict("Lot 0 · le rythme est pur : ni hasard, ni horloge, ni stockage, ni base",
    !/Math\.random|new Date|Date\.now|localStorage|createClient|\.from\(/.test(srcRythme), "");
  const directs = ["src/lib/prescription.ts", "src/lib/monProgramme.ts", "src/lib/semaineGestes.ts", "src/hooks/useJournee.ts", "src/components/planning/FilPlanning.tsx", "src/components/planning/FeuilleJour.tsx"]
    .filter((f) => readFileSync(f, "utf8").includes("varierLignes("));
  verdict("Lot 0 · l'occurrence passe toujours par `lignesDeLOccurrence` (exercices PUIS chiffres), jamais par la seule variété",
    directs.length === 0 && readFileSync("src/lib/prescription.ts", "utf8").includes("lignesDeLOccurrence(lu.lignes, occ.rang")
      && readFileSync("src/lib/monProgramme.ts", "utf8").includes("lignesDeLOccurrence(modeles.get(rep.position)"), directs.join(", "));
  verdict("Lot 0 · le modèle composé porte la version « volume » de `rythmeSeance`",
    readFileSync("src/lib/banqueEtapes.ts", "utf8").includes('chiffres(e.nom, e.statut, "volume", ctx)'), "");
  const occ = V.lignesDeLOccurrence(B.composerEtape("Push", { lieu: "poids", orientation: "general", niveau: null, version: B.COMPOSITION_VERSION }), 2, "habituels",
    { lieu: "poids", orientation: "general", niveau: null, version: B.COMPOSITION_VERSION }, 1);
  verdict("Lot 0 · l'occurrence dit sa version (le deuxième passage d'une étape seule est la version lourde)", occ.rythme === "lourd", occ.rythme);
  const hero = readFileSync("src/components/entrainement/TodayHero.tsx", "utf8");
  verdict("Lot 0 · le héros nomme la version de la séance", hero.includes("LIBELLE_RYTHME[rythme]"), "");
}

/* ── R8 · LA DURÉE LIBRE. La VRAIE banque, raccourcie minute par minute,
   et les règles de retrait vérifiées sur chaque cas. ── */
{
  const B = await import("@/lib/banqueEtapes");
  const D = await import("@/lib/dureeLibre");
  const { contexteDe } = await import("@/lib/planning");
  const lieux = ["salle", "halteres", "poids"] as const;
  const etapes = [...Object.keys(B.BANQUE.salle), "Dos & fessiers", "Fessiers & dos", "Pectoraux & épaules", "Jambes & abdos", "Bras & dos"];
  let tient = true, ordreGarde = true, reposIntacts = true, emplacements = true, retraitComplementaires = true;
  let reperesApres = true, unAuMoins = true, monotone = true, complete = true, compteJuste = true, deterministe = true;
  let cas = 0, comptes = 0, enPlus = 0;
  for (const lieu of lieux) {
    const ctx = contexteDe({ ctx: lieu, goals: ["Prise de masse"], level: "debutant" });
    for (const nom of etapes) {
      const lignes = B.composerEtape(nom, ctx);
      const liste = B.projeterPrescription(lignes);
      const items = liste.map(D.itemDExercice);
      const pleine = D.estimerMinutes(items);
      let seriesAvant = -1;
      for (let m = D.DUREE_MIN; m <= 60; m++) {
        cas++;
        const v = D.raccourcir(items, m);
        if (JSON.stringify(v) !== JSON.stringify(D.raccourcir(items, m))) deterministe = false;
        const courtes = D.lignesCourtes(lignes, v);
        const exos = D.exercicesCourts(liste, v);
        if (!v.auPlusCourt && D.estimerMinutes(exos.map(D.itemDExercice)) > m) tient = false;
        if (v.garde.length === 0) unAuMoins = false;
        v.garde.forEach((g, k) => { if (k && g.index <= v.garde[k - 1].index) ordreGarde = false; });
        courtes.forEach((l, k) => {
          const o = lignes[v.garde[k].index];
          if (l.repos_s !== o.repos_s || l.transition_s !== o.transition_s) reposIntacts = false;
          if (l.emplacement !== o.emplacement || l.exercice_nom !== o.exercice_nom) emplacements = false;
        });
        /* Les complémentaires partent du dernier au premier, et un seul
           d'entre eux peut avoir perdu des séries sans partir. */
        const comp = items.map((it, i) => ({ it, i })).filter(({ it }) => it.statut === "complementaire").map(({ i }) => i);
        const gardesComp = comp.filter((i) => !v.retires.includes(i));
        if (gardesComp.some((i, k) => i !== comp[k])) retraitComplementaires = false;
        if (gardesComp.filter((i) => v.reduits.includes(i)).length > 1) retraitComplementaires = false;
        /* Un repère ne perd rien tant qu'un complémentaire reste. */
        const repereTouche = items.some((it, i) => it.statut === "repere" && (v.retires.includes(i) || v.reduits.includes(i)));
        if (repereTouche && gardesComp.length > 0) reperesApres = false;
        const total = v.garde.reduce((a, g) => a + g.series, 0);
        if (total < seriesAvant) monotone = false;
        seriesAvant = total;
        if (m >= pleine && (!v.complete || !v.compte)) complete = false;
        const attendu = items.some((it) => it.statut === "repere")
          ? items.every((it, i) => it.statut !== "repere" || (!v.retires.includes(i) && v.garde.find((g) => g.index === i)!.series >= Math.min(2, it.series)))
          : v.retires.length === 0;
        if (v.compte !== attendu) compteJuste = false;
        if (v.compte) comptes++; else enPlus++;
      }
    }
  }
  verdict(`R8 · balayage de ${cas} cas (3 lieux, ${etapes.length} séances, 5 à 60 min) : la version tient dans le temps demandé, ou c'est le plus court possible`, tient, "");
  verdict("R8 · l'ordre, les emplacements et les exercices gardés ne changent pas", ordreGarde && emplacements, "");
  verdict("R8 · les repos et les transitions ne bougent jamais", reposIntacts, "");
  verdict("R8 · les complémentaires partent du dernier au premier, une série à la fois", retraitComplementaires, "");
  verdict("R8 · un repère ne perd rien tant qu'un complémentaire reste", reperesApres, "");
  verdict("R8 · il reste toujours au moins un exercice, et plus de temps ne retire jamais de séries", unAuMoins && monotone, "");
  verdict("R8 · assez de temps : la séance entière, qui compte", complete, "");
  verdict(`R8 · « ça compte » = chaque repère est là avec au moins deux séries (${comptes} comptent, ${enPlus} se font en plus)`, compteJuste && comptes > 0 && enPlus > 0, "");
  verdict("R8 · le calcul est déterministe", deterministe, "");

  /* Le cas de la maquette 06 écran 02 : 17 minutes. */
  const ctx = contexteDe({ ctx: "salle", goals: ["Prise de masse"], level: "debutant" });
  const liste = B.projeterPrescription(B.composerEtape("Dos & fessiers", ctx));
  const items = liste.map(D.itemDExercice);
  const v17 = D.raccourcir(items, 17);
  const reperes = items.flatMap((it, i) => (it.statut === "repere" ? [i] : []));
  verdict(`R8 · Dos & fessiers en 17 min : les repères restent, ça compte, ≈ ${v17.minutes} min sur ${v17.minutesCompletes}`,
    reperes.length > 0 && reperes.every((i) => v17.garde.some((g) => g.index === i)) && v17.compte && v17.minutes <= 17 && v17.retires.length > 0, "");

  /* Revue finale (P1) · l'identité de chaque ligne survit à la version
     courte, sur les deux chemins (étape figée, intention réservée). */
  {
    const J = await import("@/lib/journalSeance");
    const P = await import("@/lib/progression");
    const lignesDF = B.composerEtape("Dos & fessiers", ctx);
    const v11 = D.raccourcir(lignesDF.map((l) => D.itemDeLigne(l)), 11);
    const attendus = v11.garde.map((g) => lignesDF[g.index].emplacement);
    const marques = (liste: { sets: number }[]) => Object.fromEntries(liste.map((e, i) => [i, Object.fromEntries(
      Array.from({ length: e.sets }, (_, s2) => [s2, { statut: "terminee", validation: "bouton", dureeS: null, reps: 10, charge: null }]))]));
    const empl = (liste: Parameters<typeof J.lignesDuJournal>[0]) =>
      [...new Set(J.lignesDuJournal(liste, marques(liste) as never).map((l) => l.emplacement))];
    const etapeCourte = B.projeterPrescription(D.lignesCourtes(lignesDF, v11));
    const brute = B.projeterPrescription(lignesDF).map((e) => ({ ...e, prescription: { ...e.prescription!, emplacement: undefined } }));
    const intentionCourte = D.exercicesCourts(brute, v11);
    verdict("Revue · version courte d'une étape : le journal écrit les emplacements de la prescription, pas l'index compact",
      v11.retires.length > 0 && JSON.stringify(empl(etapeCourte)) === JSON.stringify(attendus), `${JSON.stringify(attendus)} / ${JSON.stringify(empl(etapeCourte))}`);
    verdict("Revue · version courte d'une réservation (liste sans emplacement) : l'identité est épinglée avant de compacter",
      JSON.stringify(empl(intentionCourte)) === JSON.stringify(attendus), JSON.stringify(empl(intentionCourte)));
    const reduite = etapeCourte.find((e) => e.prescription?.statut === "repere" && e.prescription.reduite);
    const pleine = B.projeterPrescription(lignesDF).find((e) => e.prescription?.statut === "repere");
    const series = (n: number) => Array.from({ length: n }, () => ({ exercice_cle: pleine!.prescription!.cle, statut: "terminee" as const, validation: "bouton", reps_declarees: 99, charge: 40, charge_type: pleine!.prescription!.charge_type }));
    const pr = P.prescriptionDe(pleine!)!;
    verdict("Revue · un repère réduit ne propose jamais de hausse ni de question ; entier, il le peut",
      P.prochaineCible(series(pr.series), { ...pr, reduite: true }, "3_plus", 2.5) === null
        && P.prochaineCible(series(pr.series), pr, "3_plus", 2.5) !== null
        && !P.questionUtile(series(pr.series), { ...pr, reduite: true })
        && (!reduite || P.prescriptionDe(reduite)?.reduite === true), reduite ? reduite.name : "aucun repère réduit à 11 min");
    const V2 = await import("@/lib/variete");
    const leg = V2.allegerPourZone(lignesDF, "dos");
    verdict("Revue · la version plus légère (R7) marque ses lignes réduites, et la projection le porte",
      leg.some((l) => l.reduite) && B.projeterPrescription(leg).some((e) => e.prescription?.reduite === true)
        && V2.allegerExercices(B.projeterPrescription(lignesDF), "dos").some((e) => e.prescription?.reduite === true), "");
    const sqlRev = readFileSync("supabase/migrations/20261012_revue_finale.sql", "utf8");
    verdict("Revue · la base refuse aussi : une ligne qui a moins de séries que son modèle rend `version_reduite`",
      sqlRev.includes("if v_series_modele is not null and v_ligne.series < v_series_modele then")
        && sqlRev.includes("return jsonb_build_object('resultat', 'version_reduite');"), "");

    const courtes = D.lignesCourtes(lignesDF, v11);
    const preuve = (l: { series: number; reduite?: boolean; series_completes?: number }, complet: number) =>
      l.reduite === true && l.series_completes === complet && l.series < complet;
    verdict("Vérif · chaque ligne réduite (courte R8, légère R7) porte le nombre de séries de sa version complète",
      courtes.some((l) => l.reduite)
        && courtes.every((l) => !l.reduite || preuve(l, lignesDF.find((x) => x.emplacement === l.emplacement)!.series))
        && leg.every((l, i) => !l.reduite || preuve(l, lignesDF[i].series))
        && courtes.filter((l) => !l.reduite).every((l) => l.series_completes === undefined), "");
    verdict("Vérif · la base garde cette preuve sans modèle écrit, et refuse sans aucune preuve",
      sqlRev.includes("add column if not exists series_completes smallint")
        && sqlRev.includes("if v_series_completes is not null and v_ligne.series < v_series_completes then")
        && sqlRev.includes("if v_series_completes is null and v_series_modele is null then"), "");
    verdict("Vérif · la restauration lit l'emplacement explicite du journal, l'ordinal n'est qu'un repli ancien",
      sqlRev.includes("create or replace function public.restaurer_copie_suivie")
        && sqlRev.includes("case when v_explicite then (e.ex->'prescription'->>'emplacement')::smallint"), "");
  }

  /* L'estimation compte ce qu'elle dit compter. */
  const base: Parameters<typeof D.estimerSecondes>[0][number] = { nom: "Squat", statut: "repere", series: 3, effortS: 30, cotes: 1, reposS: 90, transitionS: 90 };
  const seul = D.estimerSecondes([base]);
  verdict("R8 · estimation : échauffement + séries + repos entre les séries (pas après la dernière)",
    seul === D.ECHAUFFEMENT_S + 3 * 30 + 2 * 90, String(seul));
  verdict("R8 · estimation : un exercice « par jambe » compte ses deux côtés",
    D.estimerSecondes([{ ...base, cotes: 2 }]) === D.ECHAUFFEMENT_S + 3 * (60 + D.CHANGEMENT_COTE_S) + 2 * 90, "");
  /* Revue finale (P2) · l'estimation pose EXACTEMENT les attentes du
     tunnel : la transition déclarée, sinon le repos de série ; « 45s »
     sans `auto` dure 45 s, comme le chrono le décompte. */
  verdict("Revue · estimation = tunnel : la transition déclarée entre deux exercices, sans raccourci de matériel",
    D.estimerSecondes([base, base]) - 2 * seul + D.ECHAUFFEMENT_S === 90
      && D.itemDExercice({ name: "A", sets: 3, reps: "10", rest: 60, restAfter: 0 }).transitionS === 60
      && D.itemDExercice({ name: "A", sets: 3, reps: "10", rest: 60, restAfter: 120 }).transitionS === 120
      && D.itemDExercice({ name: "A", sets: 3, reps: "10" }).reposS === 0, "");
  verdict("Revue · « 45s » sans auto : 45 s dans l'estimation comme dans le chrono (pas 45 × 3 s)",
    D.itemDExercice({ name: "Gainage", sets: 3, reps: "45s" }).effortS === 45 && D.secondesDeReps("2 min") === 120
      && D.itemDExercice({ name: "Burpees", sets: 3, reps: "20 sec effort", rest: 0, hiit: true }).effortS === D.HIIT_EFFORT_S, "");
  const tunnelSrc = readFileSync("src/components/WorkoutGuideModal.tsx", "utf8");
  verdict("Revue · une seule lecture des durées : le tunnel importe `secondesDeReps` de dureeLibre",
    tunnelSrc.includes('import { secondesDeReps } from "@/lib/dureeLibre";') && !tunnelSrc.includes("function secondesDeReps("), "");
  verdict("R8 · estimation : un exercice « par jambe » est reconnu dans la projection",
    D.itemDExercice({ name: "Fentes", sets: 3, reps: "10 par jambe" }).cotes === 2 && D.itemDExercice({ name: "Squat", sets: 3, reps: "10" }).cotes === 1, "");

  /* Une séance sans repère déclaré : on ne sait pas ce qui est essentiel. */
  const libres = [0, 1, 2, 3].map((i) => ({ ...base, nom: `E${i}`, statut: "complementaire" as const }));
  const pleineLibre = D.estimerMinutes(libres);
  const presque = D.raccourcir(libres, pleineLibre - 1);
  const court = D.raccourcir(libres, 8);
  verdict("R8 · sans repère : retirer une série compte encore, retirer un exercice ne compte plus",
    presque.retires.length === 0 && presque.compte && court.retires.length > 0 && !court.compte, "");
  verdict("R8 · « Rowing, face pull et gainage retirés »",
    D.phraseRetires(["Rowing", "Face pull", "Gainage"]) === "Rowing, face pull et gainage retirés" && D.phraseRetires([]) === null, "");

  /* Le chemin. */
  const src = readFileSync("src/lib/dureeLibre.ts", "utf8");
  verdict("R8 · la durée libre est pure : ni hasard, ni horloge, ni base",
    !/Math\.random|new Date|Date\.now|localStorage|createClient|\.from\(/.test(src), "");
  const hook = readFileSync("src/hooks/useJournee.ts", "utf8");
  verdict("R8 · une version courte qui perd le rôle ne ferme rien : ni l'étape, ni l'intention",
    /if \(courte && !courte\.compte\) \{\s*launchWorkout\(\{[\s\S]*?exerciseList: liste,\s*\}\);\s*return;/.test(hook)
      && !hook.slice(hook.indexOf("if (courte && !courte.compte)"), hook.indexOf("if (courte && !courte.compte)") + 600).split("return;")[0].includes("cible")
      && hook.includes('cible: !options?.repetition && compte && d.id ?'), "");
  verdict("R8 · le lancement recalcule sur la liste relue, avec la règle de l'aperçu",
    hook.includes("raccourcir(projeterPrescription(pleines).map(itemDExercice), minutesCourtes)")
      && hook.includes("const minutesCourtes = courteMin ?? minutesSituation ?? minutesCible;")
      && hook.includes("raccourcir(base.map(itemDExercice), minutesVoulues)")
      && hook.includes("const minutesVoulues = options?.courte ??"), "");
  const hero = readFileSync("src/components/entrainement/TodayHero.tsx", "utf8");
  const jourSrc = readFileSync("src/components/planning/FeuilleJour.tsx", "utf8");
  const feuille = readFileSync("src/components/entrainement/VersionCourteSheet.tsx", "utf8");
  verdict("R8 · « J'ai moins de temps » sur le héros, « Version courte » sur la feuille d'un jour",
    (hero.match(/J&apos;ai moins de temps/g) ?? []).length === 2 && jourSrc.includes("Version courte") && jourSrc.includes("onLancerCourt("), "");
  verdict("R8 · la feuille dit ce qui reste, ce qui part, la durée et si ça compte",
    feuille.includes("Échauffement compris ≈") && feuille.includes("Compte comme ta séance") && feuille.includes("reste à faire")
      && feuille.includes("phraseRetires("), "");
}

/* ══ Entraînement repensé · lot 1 : le Planning ══ */
{
  const lire = (rel: string) => readFileSync(rel, "utf8").replace(/\r\n/g, "\n");
  const CQ = await import("@/lib/changerQuelqueChose");
  const ids = (t: string) => CQ.filtrerGestes(t).map((g) => g.id);
  verdict("Lot 1 · « Changer quelque chose » : une saisie vide montre tous les gestes", ids("").length === CQ.GESTES.length, "");
  verdict("Lot 1 · « je pars 4 jours » mène à l'absence", ids("je pars 4 jours").includes("absence"), ids("je pars 4 jours").join(","));
  verdict("Lot 1 · les accents et les majuscules ne comptent pas (« DÉCALER »)", ids("DÉCALER ma séance").includes("deplacer"), ids("DÉCALER ma séance").join(","));
  verdict("Lot 1 · « j'ai mal à l'épaule » propose de mettre une séance de côté", ids("j’ai mal à l’épaule").includes("gene"), ids("j’ai mal à l’épaule").join(","));
  verdict("Lot 1 · un mot inconnu ne rend rien (le Guide est proposé)", ids("kangourou").length === 0, ids("kangourou").join(","));
  verdict("Lot 1 · chaque geste a une porte et un groupe connus",
    CQ.GESTES.every((g) => CQ.GROUPES.some((x) => x.id === g.groupe)) && new Set(CQ.GESTES.map((g) => g.id)).size === CQ.GESTES.length, "");
  const cqSrc = lire("src/lib/changerQuelqueChose.ts").replace(/\/\*[\s\S]*?\*\//g, "");
  verdict("Lot 1 · le champ est compris sans IA : aucune requête, aucun appel",
    !/fetch\(|aiFetch|createClient|import\(/.test(cqSrc), "");

  const gestes = lire("src/lib/semaineGestes.ts");
  const ech = gestes.slice(gestes.indexOf("export async function echangerDeJour"));
  verdict("Lot 1 · échanger = deux « Changer de jour », la seconde séance relue par son identité, jamais une écriture à part",
    (ech.match(/await changerDeJour\(/g) ?? []).length === 2 && ech.includes("j.etape.id === b.etapeId && j.rang === b.rang")
      && !/ecrireOccurrence|\.update\(|\.insert\(/.test(ech.slice(0, ech.indexOf("export async function passerLaSeance"))), "");
  verdict("Lot 1 · un échange à moitié se dit « partiel »", ech.includes('return second.ok ? second : { ok: false, raison: "partiel" };'), "");
  const pas = gestes.slice(gestes.indexOf("export async function passerLaSeance"));
  verdict("Lot 1 · « Passer » relit la prochaine étape juste avant d'écrire, et refuse si ce n'est plus elle",
    pas.indexOf('viserEtape(userId, null, "prochaine")') > 0 && pas.indexOf("v.etape.id !== cible.etapeId") < pas.indexOf("sauterEtape("), "");
  const feuille = lire("src/components/planning/FeuilleJour.tsx");
  verdict("Lot 1 · « Passer » n'est proposé que pour la séance que l'app propose (la prochaine)",
    feuille.includes('const passable = !!p && element?.genre === "prevu" && element.proposee && !p.conflit;'), "");
  const fil = lire("src/components/planning/FilPlanning.tsx");
  verdict("Lot 1 · le fil n'écrit rien lui-même : il passe par les gestes",
    !/createClient|supabase\.|\.insert\(|\.update\(|\.upsert\(/.test(fil + feuille), "");
  verdict("Lot 1 · glisser ne vise ni un jour passé, ni un jour d'absence, ni un jour déjà fait",
    fil.includes('if (date === de || date < aujourdhui || !lignes) return false;') && fil.includes('l.etat === "absence"')
      && fil.includes('e.genre === "fait" || e.genre === "realisee"'), "");
  verdict("Lot 1 · une lecture ratée ne montre pas deux semaines vides", fil.includes("Je n&apos;arrive pas à lire ton planning"), "");
  const page = lire("src/app/progression/page.tsx");
  verdict("Lot 1 · quatre vues, Planning d'abord, et pas de bouton de lancement du jour dans le fil",
    page.includes('useState<VueEntrainement>("planning")') && !fil.includes("C’est parti") && !fil.includes("Lancer la séance"), "");
  const brouillon = lire("src/lib/brouillonGuide.ts");
  verdict("Lot 1 · « Demander à … » pose la phrase dans la saisie sans l'envoyer",
    page.includes("poserBrouillonGuide(phrase)") && page.includes("openAssistant();") && !brouillon.includes("sendMessage"), "");
}

/* ══ Entraînement repensé · lot 2 : « En ce moment » ══ */
{
  const lire = (rel: string) => readFileSync(rel, "utf8").replace(/\r\n/g, "\n");
  const Z = await import("@/lib/zonesMouvements");
  const ST = await import("@/lib/situations");
  verdict("Lot 2 · la silhouette a 39 zones", Z.ZONES_SILHOUETTE.length === 39, String(Z.ZONES_SILHOUETTE.length));
  verdict("Lot 2 · les 102 mouvements de la bibliothèque ont leur ligne", Z.mouvementsSansLigne().length === 0, Z.mouvementsSansLigne().join(", "));
  verdict("Lot 2 · chaque code de la table désigne un endroit connu", Z.codesInconnus().length === 0, Z.codesInconnus().join(","));
  verdict("Lot 2 · chaque zone de la silhouette se lit sans son côté", Z.ZONES_SILHOUETTE.every((z) => Z.baseZone(z) !== null), "");
  verdict("Lot 2 · une gêne aux pectoraux touche le développé couché et les pompes, pas le squat",
    Z.sollicite("Développé couché", ["Pectoraux"]) === true && Z.sollicite("Pompes", ["Pectoraux"]) === true && Z.sollicite("Squat", ["Pectoraux"]) === false, "");
  verdict("Lot 2 · une gêne au poignet touche les pompes (on s'appuie dessus)", Z.sollicite("Pompes", ["Poignet gauche"]) === true, "");
  verdict("Lot 2 · un mouvement inconnu rend « je ne sais pas », jamais « rien »", Z.endroitsDe("Truc inventé") === null && Z.sollicite("Truc inventé", ["Cou"]) === null, "");

  const gene = { genre: "gene" as const, zones: ["Genou droit"], mode: "eviter" as const, choix: {}, pauses: {} };
  const seances = [
    { id: "J", nom: "Jambes", exercices: ["Squat barre", "Presse à cuisses", "Leg extension", "Fentes", "Leg curl assis", "Mollets"] },
    { id: "H", nom: "Haut du corps", exercices: ["Développé couché", "Tirage poitrine", "Élévations latérales", "Curl haltères"] },
  ];
  const ef = ST.effetGene(seances, gene);
  const j = ef.find((x) => x.id === "J")!, h = ef.find((x) => x.id === "H")!;
  verdict("Lot 2 · un genou met Jambes en pause (moins de la moitié des mouvements reste)", j.pause && j.reste * 2 < j.total, JSON.stringify({ reste: j.reste, total: j.total }));
  verdict("Lot 2 · un genou ne touche pas le haut du corps", !h.pause && h.evites === 0, "");
  const gardee = ST.effetGene(seances, { ...gene, pauses: { J: false } }).find((x) => x.id === "J")!;
  verdict("Lot 2 · une séance en pause peut être gardée quand même", !gardee.pause, "");
  const allege = ST.effetGene(seances, { ...gene, mode: "alleger" }).find((x) => x.id === "J")!;
  verdict("Lot 2 · « les alléger » ne retire rien et ne met rien en pause", allege.evites === 0 && allege.legers > 0 && !allege.pause, "");
  const unParUn = ST.effetGene(seances, { ...gene, mode: "un", choix: { "J/Squat barre": "garder" } }).find((x) => x.id === "J")!;
  verdict("Lot 2 · « un par un » : un mouvement gardé reste dans la séance", !unParUn.touches.some((t) => t.nom === "Squat barre" && t.etat !== "garder"), "");

  const sit = (reglages: Parameters<typeof ST.effetCourt>[0]["reglages"], debut = "2026-11-18", fin = "2026-11-30"): Parameters<typeof ST.effetCourt>[0] =>
    ({ id: reglages.genre, debut, fin, statut: "active", motif: null, reglages });
  const liste = [{ name: "Squat barre", sets: 4 }, { name: "Développé couché", sets: 4 }, { name: "Mollets", sets: 3 }];
  const acces = { nom: (x: { name: string }) => x.name, series: (x: { sets: number }) => x.sets, avecSeries: (x: { name: string; sets: number }, n: number) => ({ ...x, sets: n }) };
  const a1 = ST.appliquerSituations(liste, [sit({ ...gene, pauses: { J: true } })], "2026-11-20", "J", acces);
  verdict("Lot 2 · au lancement, une gêne au genou retire le squat et garde le développé couché",
    !a1.liste.some((x) => x.name === "Squat barre") && a1.liste.some((x) => x.name === "Développé couché"), a1.liste.map((x) => x.name).join(","));
  const a2 = ST.appliquerSituations(liste, [sit({ genre: "energie", mode: "leger" })], "2026-11-20", null, acces);
  verdict("Lot 2 · moins d'énergie : une série de moins par exercice", a2.liste.every((x, i) => x.sets === liste[i].sets - 1), "");
  const a3 = ST.appliquerSituations(liste, [sit({ genre: "moins_de_temps", minutes: 25 })], "2026-11-20", null, acces);
  verdict("Lot 2 · moins de temps : la durée passe par la règle de la version courte", a3.minutes === 25 && a3.liste.length === liste.length, "");
  const a4 = ST.appliquerSituations(liste, [sit({ genre: "moins_de_temps", minutes: 25 }, "2026-11-18", "2026-11-19")], "2026-11-20", null, acces);
  verdict("Lot 2 · une situation finie n'agit plus, même si sa ligne dit encore « active »", a4.minutes === null, "");
  const tout = ST.appliquerSituations([{ name: "Squat barre", sets: 3 }], [sit({ ...gene })], "2026-11-20", null, acces);
  verdict("Lot 2 · on ne retire jamais tout : la liste reste, avec une note", tout.liste.length === 1 && tout.notes.length === 1, "");
  verdict("Lot 2 · une gêne en pause masque son étape, les autres non",
    ST.etapesEnPause([sit({ ...gene, pauses: { J: true, H: false } })], "2026-11-20").has("J")
      && !ST.etapesEnPause([sit({ ...gene, pauses: { J: true, H: false } })], "2026-11-20").has("H"), "");
  verdict("Lot 2 · « pas mon matériel » donne le lieu du jour", ST.lieuDuJour([sit({ genre: "materiel", lieu: "poids" })], "2026-11-20") === "poids", "");
  verdict("Lot 2 · une ligne mal formée ne devient pas une situation",
    ST.situationDeLigne({ id: "x", genre: "gene", debut: "2026-11-18", fin: "2026-11-20", statut: "active", motif: null, reglages: { zones: "Cou" } }) === null, "");

  const PB = await import("@/lib/projectionBase");
  const cycle = [{ id: "J", nom: "Jambes", position: 1 }, { id: "H", nom: "Haut", position: 2 }];
  const entree = PB.entreeResolution({
    cycle, etat: { depart: 1, fermes: [], reserves: [] },
    calendrier: { choisi: true, jours: [1, 2, 3, 4, 5, 6, 7], effetLe: null, exceptions: [], absences: [] },
    adaptations: [], aujourdhui: "2026-11-20", nbJours: 3, occupes: [],
    situations: [sit({ ...gene, pauses: { J: true } })],
  });
  verdict("Lot 2 · la projection traverse une étape mise en pause par une gêne", !!entree.masqueeLe && entree.masqueeLe(cycle[0], "2026-11-20") && !entree.masqueeLe(cycle[1], "2026-11-20"), "");

  const base = lire("src/lib/projectionBase.ts");
  verdict("Lot 2 · des situations illisibles rendent la résolution indisponible (jamais « aucune »)",
    base.includes("lireSituations(userId, aujourdhui)") && base.includes("if (!etat || !situations) return null;"), "");
  const cron = lire("src/app/api/cron/reminders/route.ts");
  verdict("Lot 2 · le rappel du soir lit aussi les situations", cron.includes("situations, aujourdhui: today"), "");
  const hook = lire("src/hooks/useJournee.ts");
  verdict("Lot 2 · le lancement applique les situations, pour une séance écrite comme pour une étape",
    (hook.match(/appliquerSituations\(/g) ?? []).length === 2 && hook.includes("lieuSituation ?? ctxFromLieu(location, equip)"), "");
  const feuille = lire("src/components/situations/FeuilleSituation.tsx");
  verdict("Lot 2 · la feuille montre « Ce que ça change » et n'écrit qu'au bouton",
    feuille.includes("Ce que ça change") && !/createClient|\.insert\(|\.update\(/.test(feuille), "");
  verdict("Lot 2 · la gêne rappelle de consulter si la douleur dure", feuille.includes("parle-en à un professionnel de santé"), "");
  const CQ = await import("@/lib/changerQuelqueChose");
  const idsQ = (t: string) => CQ.filtrerGestes(t).map((g) => g.id);
  verdict("Lot 2 · « j'ai des partiels » mène à « moins de temps »", idsQ("j’ai des partiels").includes("temps"), idsQ("j’ai des partiels").join(","));
  verdict("Lot 2 · « je suis malade » mène à l'énergie", idsQ("je suis malade").includes("energie"), idsQ("je suis malade").join(","));
}

/* ══ Entraînement repensé · lot 3 : « Programme » ══ */
{
  const lire = (rel: string) => readFileSync(rel, "utf8").replace(/\r\n/g, "\n");
  const V = await import("@/lib/vueProgramme");
  const RG = await import("@/lib/reglagesProgramme");
  const BE = await import("@/lib/banqueEtapes");
  const PL = await import("@/lib/planning");
  const VA = await import("@/lib/variete");

  verdict("Lot 3 · les jours se disent en toutes lettres", V.motJours([6, 1, 4, 2]) === "lundi, mardi, jeudi et samedi" && V.motJours([3]) === "mercredi", V.motJours([6, 1, 4, 2]));
  verdict("Lot 3 · « 4 fois », « une fois »", V.motFois(4) === "4 fois" && V.motFois(1) === "une fois", "");
  verdict("Lot 3 · la durée visée et « sans limite »", V.motDuree(45) === "environ 45 min" && V.motDuree(null) === "sans limite de temps", "");
  verdict("Lot 3 · l'objectif se dit comme une envie", V.motBut(["Prise de masse"]) === "prendre du muscle" && V.motBut([]) === "être en forme", "");
  verdict("Lot 3 · la zone : tout le corps, ou les priorités", V.motZone(null) === "sur tout le corps" && V.motZone(["dos", "bras"]) === "surtout le dos et les bras", V.motZone(["dos", "bras"]));
  verdict("Lot 3 · chaque lieu de la phrase écrit un lieu connu", V.LIEUX.every((l) => PL.ctxFromLieu(l.patch.location, l.patch.equip) === l.ctx), "");

  const cyc = [{ id: "c", position: 3 }, { id: "a", position: 1 }, { id: "b", position: 2 }, { id: "d", position: 4 }];
  verdict("Lot 3 · la pile commence par la prochaine et boucle", V.pileDuCycle(cyc, "c").map((e) => e.id).join("") === "cdab", V.pileDuCycle(cyc, "c").map((e) => e.id).join(""));
  verdict("Lot 3 · sans prochaine connue, la pile suit l'ordre du cycle", V.pileDuCycle(cyc, null).map((e) => e.id).join("") === "abcd", "");

  const ctx = { lieu: "salle" as const, orientation: "general" as const, niveau: null, version: BE.COMPOSITION_VERSION };
  const push = BE.composerEtape("Push", ctx);
  verdict("Lot 3 · rien de changé, rien à enregistrer", V.texteChangementSeance("Push", push, push.map((l) => ({ ...l }))) === null, "");
  const remplace = push.map((l, i) => (i === 2 ? { ...l, exercice_cle: "x", exercice_nom: "Pompes" } : l));
  const t1 = V.texteChangementSeance("Push", push, remplace) ?? "";
  verdict("Lot 3 · un remplacement se dit comme tel", t1.startsWith("Push : ") && t1.includes("remplacé par pompes"), t1);
  const plus = push.map((l, i) => (i === 0 ? { ...l, series: l.series + 1 } : l));
  const t2 = V.texteChangementSeance("Push", push, plus) ?? "";
  verdict("Lot 3 · une série de plus se dit avec le nouveau nombre", t2.includes(`en ${push[0].series + 1} séries`), t2);
  const ajoute = [...push, BE.prescrire({ nom: "Curl haltères", statut: "complementaire" }, push.length, ctx)];
  verdict("Lot 3 · un ajout se dit", (V.texteChangementSeance("Push", push, ajoute) ?? "").includes("curl haltères ajouté"), V.texteChangementSeance("Push", push, ajoute) ?? "");
  verdict("Lot 3 · la dose d'une ligne", V.doseLigne({ ...push[0], series: 4, reps_min: 6, reps_max: 8 }) === "4 × 6 à 8", V.doseLigne(push[0]));
  for (const lieu of ["salle", "halteres", "poids"] as const) {
    const presents = BE.composerEtape("Full Body", { ...ctx, lieu }).map((l) => l.exercice_nom);
    const possibles = V.ajoutsPossibles(lieu, presents);
    let ok = possibles.length > 0 && possibles.every((e) => !presents.includes(e.nom) && e.statut === "complementaire");
    try { possibles.forEach((e, i) => BE.prescrire(e, i, { ...ctx, lieu })); } catch { ok = false; }
    verdict(`Lot 3 · ce qu'on peut ajouter (${lieu}) se prescrit, sans doublon`, ok, String(possibles.length));
  }

  const j = (id: string, genre: string, creeLe: string, o: Partial<{ annuleeLe: string; programmeId: string }> = {}) => ({
    id, programmeId: o.programmeId ?? "P2", genre: genre as "duree", texte: id, auteur: "toi" as const, avant: {}, apres: {}, creeLe, annuleeLe: o.annuleeLe ?? null,
  });
  const progs = [{ id: "P1", nom: "Full Body", origine: "systeme" as const, creeLe: "2026-08-12T10:00:00Z" }, { id: "P2", nom: "Dos & bras", origine: "guide" as const, creeLe: "2026-09-14T10:00:00Z" }];
  const lv = V.lignesVersions([j("a", "duree", "2026-10-01T10:00:00Z"), j("b", "jours", "2026-10-12T10:00:00Z")], progs, "P2", "Sasha");
  verdict("Lot 3 · les versions vont du plus récent au plus ancien, programmes compris",
    lv.map((l) => l.texte).join("|") === "b|a|Nouveau programme : Dos & bras|Programme créé", lv.map((l) => l.texte).join("|"));
  verdict("Lot 3 · seule la dernière version se défait", !!lv[0].annulable && lv.slice(1).every((l) => !l.annulable), "");
  verdict("Lot 3 · l'auteur se dit (toi, avec le Guide, Vaiiya)", lv[2].auteur === "avec Sasha" && lv[3].auteur === "Vaiiya" && lv[0].auteur === "toi", "");
  verdict("Lot 3 · un retour ne se défait pas", !V.lignesVersions([j("r", "retour", "2026-10-12T10:00:00Z")], progs, "P2", null)[0].annulable, "");
  verdict("Lot 3 · une version annulée ne se défait pas deux fois", !V.lignesVersions([j("x", "duree", "2026-10-12T10:00:00Z", { annuleeLe: "2026-10-13" })], progs, "P2", null)[0].annulable, "");
  verdict("Lot 3 · le changement d'un ancien programme ne se défait pas", !V.lignesVersions([j("y", "seance", "2026-10-12T10:00:00Z", { programmeId: "P1" })], progs, "P2", null)[0].annulable, "");
  verdict("Lot 3 · un programme entier ne se défait pas d'un toucher", !V.lignesVersions([], progs, "P2", null)[0].annulable, "");

  verdict("Lot 3 · sans ligne, les règles valent le défaut", JSON.stringify(RG.reglagesDe(null)) === JSON.stringify(RG.REGLAGES_PAR_DEFAUT), "");
  verdict("Lot 3 · une valeur inconnue vaut le défaut", RG.reglagesDe({ rotation: "?", hausse: 3, prevenir: "x", duree_cible_min: 5 }).rotation === "alterner"
    && RG.reglagesDe({ duree_cible_min: 5 }).dureeMin === null && RG.reglagesDe({ prevenir: false }).prevenir === false, "");
  verdict("Lot 3 · chaque mot d'une règle tourne et revient", RG.REGLES.every((r) => {
    let v = r.choix[0].valeur;
    for (let k = 0; k < r.choix.length; k++) v = RG.valeurSuivante(r.cle, v);
    return v === r.choix[0].valeur;
  }), "");
  verdict("Lot 3 · la variété de la phrase est celle du moteur", RG.REGLES.find((r) => r.cle === "variete")!.choix.every((c) => (VA.VARIETES as readonly string[]).includes(c.valeur)), "");
  verdict("Lot 3 · « me prévient » écrit un booléen", RG.colonneRegle("prevenir", "non").prevenir === false && RG.colonneRegle("rotation", "garder").rotation === "garder", "");
  verdict("Lot 3 · aucune règle affichée ne reste sans effet (pas de « quand je manque une séance »)",
    !RG.REGLES.some((r) => /manque/.test(r.avant)), "");

  const genBase = { ctx: "salle" as const, goals: ["Prise de masse"], level: null };
  verdict("Lot 3 · par défaut, le contexte de composition ne change pas", !("rotation" in PL.contexteDe(genBase)), JSON.stringify(PL.contexteDe(genBase)));
  verdict("Lot 3 · « garder » passe dans le contexte", PL.contexteDe({ ...genBase, rotation: "garder" }).rotation === "garder", "");
  const ctxG = { ...ctx, rotation: "garder" as const };
  let rangLourd = -1;
  for (let r = 0; r < 20 && rangLourd < 0; r++) if (VA.lignesDeLOccurrence(push, r, "peu", ctx, 4).rythme !== "volume") rangLourd = r;
  const alt = VA.lignesDeLOccurrence(push, rangLourd, "peu", ctx, 4);
  const gar = VA.lignesDeLOccurrence(push, rangLourd, "peu", ctxG, 4);
  verdict("Lot 3 · « garde les mêmes chiffres » : le volume à chaque passage", rangLourd >= 0 && gar.rythme === "volume" && alt.rythme !== "volume", `${rangLourd} ${alt.rythme} ${gar.rythme}`);
  verdict("Lot 3 · « garde les mêmes chiffres » ne change pas les exercices du passage",
    gar.lignes.map((l) => l.exercice_cle).join() === alt.lignes.map((l) => l.exercice_cle).join(), "");

  const hook = lire("src/hooks/useJournee.ts");
  verdict("Lot 3 · « ne dit rien » coupe le signal de la veille", hook.includes("if (regl && !regl.prevenir) return null;"), "");
  verdict("Lot 3 · la durée visée raccourcit une étape au lancement, après la situation",
    hook.includes("const minutesCourtes = courteMin ?? minutesSituation ?? minutesCible;"), "");
  verdict("Lot 3 · la rotation passe par les réglages de composition", hook.includes(`reglagesLus?.rotation === "garder"`), "");
  const modal = lire("src/components/WorkoutGuideModal.tsx");
  verdict("Lot 3 · « Vaiiya ne propose rien » : aucune proposition à la fin", modal.includes(`reglagesFin?.hausse === "rien" ? [] : propositionsDeSeance(`), "");
  const vue = lire("src/components/programme/VueProgramme.tsx");
  const feuilleS = lire("src/components/programme/FeuilleSeanceProgramme.tsx");
  verdict("Lot 3 · la vue n'écrit le journal que par `noterVersion`", !vue.includes(`from("programme_versions")`) && vue.includes("noterVersion("), "");
  verdict("Lot 3 · l'éditeur n'écrit que par `modifierSeance`", feuilleS.includes("modifierSeance(") && !/createClient|\.from\(|\.rpc\(/.test(feuilleS), "");
  verdict("Lot 3 · l'éditeur dit que les séances déjà posées gardent leurs exercices", feuilleS.includes("Une séance déjà posée dans ton planning garde ses exercices."), "");
  const sql = lire("supabase/migrations/20261120_programme_versions.sql");
  verdict("Lot 3 · le journal ne se modifie ni ne s'efface depuis le navigateur",
    sql.includes("revoke update, delete on public.programme_versions from anon, authenticated;")
      && sql.includes("genre <> 'retour' and annulee_le is null and retour_de is null"), "");
  verdict("Lot 3 · une séance se réécrit et se note dans la même fonction",
    sql.includes("delete from public.etape_exercices where modele_id = v_modele;") && sql.includes("insert into public.programme_versions"), "");
  const page = lire("src/app/progression/page.tsx");
  verdict("Lot 3 · un changement de jours devient une version", page.includes(`genre: "jours"`) && page.includes("onEnregistre={(nouveaux) =>"), "");
}

/* ══ Entraînement repensé · lot 4 : « Progrès » ══ */
{
  const lire = (rel: string) => readFileSync(rel, "utf8").replace(/\r\n/g, "\n");
  const P = await import("@/lib/vueProgres");
  const G = await import("@/lib/guides");

  verdict("Lot 4 · le lundi d'un mercredi et d'un dimanche", P.lundiDe("2026-11-11") === "2026-11-09" && P.lundiDe("2026-11-15") === "2026-11-09", P.lundiDe("2026-11-15"));
  verdict("Lot 4 · une semaine se dit en toutes lettres, à cheval sur deux mois aussi",
    P.texteSemaine("2026-11-02") === "du 2 au 8 novembre" && P.texteSemaine("2026-10-26") === "du 26 octobre au 1er novembre", P.texteSemaine("2026-10-26"));
  verdict("Lot 4 · les durées", P.texteDuree(45) === "45 min" && P.texteDuree(185) === "3 h 05", P.texteDuree(185));

  const seances = [
    { jour: "2026-05-01", minutes: 30 }, // avant l'inscription : première semaine
    { jour: "2026-05-07", minutes: 40 },
    { jour: "2026-10-20", minutes: 50 },
    { jour: "2026-10-27", minutes: 45 }, { jour: "2026-10-29", minutes: 45 },
    { jour: "2026-11-03", minutes: 60 },
  ];
  const sem = P.semainesDepuis("2026-05-06", "2026-11-11", seances);
  verdict("Lot 4 · une semaine par semaine depuis l'inscription, la semaine en cours comprise", sem.length === 28 && sem[0].lundi === "2026-05-04" && sem[27].lundi === "2026-11-09", `${sem.length}`);
  verdict("Lot 4 · une séance d'avant l'inscription compte dans la première semaine", sem[0].seances === 2, String(sem[0].seances));
  const r = P.resumeDepuis(sem);
  verdict("Lot 4 · le résumé compte ce qui a été fait", r.seances === 6 && r.minutes === 270 && r.actives === 4, JSON.stringify(r));
  verdict("Lot 4 · la semaine en cours sans séance ne casse pas la suite", r.suite === 3, String(r.suite));
  const ph = P.phraseDepuis(r);
  verdict("Lot 4 · la phrase : séances, heures, semaines, et la suite d'affilée",
    ph === "⟦6⟧ séances, ⟦5⟧ heures. Au moins une séance ⟦4⟧ semaines sur ⟦28⟧, dont les ⟦3⟧ dernières d’affilée.", ph);
  verdict("Lot 4 · aucune séance : la phrase ne compte pas ce qui manque", !/0/.test(P.phraseDepuis(P.resumeDepuis(P.semainesDepuis("2026-11-01", "2026-11-11", [])))), "");
  verdict("Lot 4 · chaque semaine active : la phrase le dit sans chiffre de semaines",
    P.phraseDepuis({ semaines: 3, seances: 5, minutes: 100, actives: 3, suite: 3 }).includes("chaque semaine"), "");
  verdict("Lot 4 · la phrase ne dit jamais « raté » ni « manqué »", !/rat[ée]|manqu|seulement|que \d/.test(ph), "");

  const longues = P.semainesDepuis("2024-01-01", "2026-11-11", [{ jour: "2026-11-10", minutes: 30 }]);
  const barres = P.barresRelief(longues, "2026-11-11");
  verdict("Lot 4 · le relief ne montre jamais plus d'un an", barres.length === P.SEMAINES_MAX_RELIEF && barres[barres.length - 1].enCours, String(barres.length));
  verdict("Lot 4 · une seule séance ne remplit pas le cadre", barres[barres.length - 1].part === 0.25, String(barres[barres.length - 1].part));
  verdict("Lot 4 · une semaine sans séance est marquée vide", P.barresRelief(sem, "2026-11-11")[5].vide === true, "");

  const rec = (cle: string, nom: string, mesure: "reps" | "charge" | "duree", marches: [number, number | null, string][]) => {
    const m = marches.map(([valeur, reps, quand]) => ({ valeur, reps, quand }));
    return { cle, nom, mesure, meilleur: m[m.length - 1], marches: m, seances: m.length };
  };
  const records = [
    rec("tractions", "Tractions", "reps", [[3, null, "2026-08-20T10:00:00Z"], [7, null, "2026-10-28T10:00:00Z"], [8, null, "2026-11-05T10:00:00Z"]]),
    rec("squat", "Squat", "charge", [[50, 5, "2026-08-12T10:00:00Z"], [67.5, 5, "2026-10-30T10:00:00Z"], [70, 5, "2026-11-07T10:00:00Z"]]),
    rec("pompes", "Pompes", "reps", [[20, null, "2026-11-10T10:00:00Z"]]),
  ];
  const avm = P.avantMaintenant(records);
  verdict("Lot 4 · avant, maintenant : ce qui a monté d'abord, le plus récent en tête", avm.map((l) => l.record.cle).join() === "squat,tractions,pompes", avm.map((l) => l.record.cle).join());
  verdict("Lot 4 · une seule valeur notée n'a pas d'« avant »", avm[2].avant === null && avm[0].avant?.valeur === 50, "");
  verdict("Lot 4 · « depuis août »", P.depuisQuand(avm) === "août", String(P.depuisQuand(avm)));
  verdict("Lot 4 · les unités sous le chiffre", P.uniteAvantMaintenant(records[0]) === "d’affilée" && P.uniteAvantMaintenant(records[1]) === "kg, 5 répétitions", P.uniteAvantMaintenant(records[1]));

  verdict("Lot 4 · le dimanche, le bilan raconte la semaine qui finit", P.semaineDuBilan("2026-11-08") === "2026-11-02", P.semaineDuBilan("2026-11-08"));
  verdict("Lot 4 · en semaine, le bilan raconte la dernière semaine finie", P.semaineDuBilan("2026-11-11") === "2026-11-02", P.semaineDuBilan("2026-11-11"));
  const prog = P.progresDeLaSemaine(records, "2026-11-02");
  verdict("Lot 4 · ce qui a progressé : la valeur d'avant, la dernière de la semaine",
    prog.length === 2 && prog[0].record.cle === "squat" && prog[0].avant.valeur === 67.5 && prog[1].avant.valeur === 7, prog.map((l) => l.record.cle).join());
  const t = P.texteProgres(prog[1]);
  verdict("Lot 4 · « Tractions : 7 puis 8 d'affilée »", t.avant + t.apres === "Tractions : 7 puis 8 d’affilée", t.avant + t.apres);
  verdict("Lot 4 · une première valeur notée n'est pas un progrès", P.progresDeLaSemaine(records, "2026-11-09").length === 0, "");

  const b = P.bilanSemaine({ lundi: "2026-11-02", seances: [...seances, { jour: "2026-11-06", minutes: 60 }], prevues: 2, records, changements: [] });
  verdict("Lot 4 · le bilan compte les séances, le temps et les jours de la semaine", b.seances === 2 && b.minutes === 120 && b.jours.join() === "false,true,false,false,true,false,false", b.jours.join());
  verdict("Lot 4 · « 2 séances sur 2 »", P.titreBilan(b) === "2 séances sur 2" && P.cleBilan(b) === "bilan.toutes", P.titreBilan(b));
  const sansPlan = P.bilanSemaine({ lundi: "2026-11-02", seances, prevues: 0, records: [], changements: [] });
  verdict("Lot 4 · rien de posé : jamais « sur 0 »", sansPlan.prevues === null && P.libelleSeances(sansPlan) === "séance", P.libelleSeances(sansPlan));
  const calme = P.bilanSemaine({ lundi: "2026-09-07", seances, prevues: 3, records: [], changements: [] });
  verdict("Lot 4 · une semaine sans séance se dit calme, sans reproche", calme.seances === 0 && P.cleBilan(calme) === "bilan.calme" && P.titreBilan(calme) === "Une semaine calme", P.titreBilan(calme));
  verdict("Lot 4 · moins que prévu avec un progrès : on parle du progrès",
    P.cleBilan(P.bilanSemaine({ lundi: "2026-11-02", seances, prevues: 4, records, changements: [] })) === "bilan.progres", "");

  const phrase = G.voix(null, "bilan.toutes", { seances: 4, total: 4, titre: "tractions", paliers: 1 });
  verdict("Lot 4 · deux paliers se disent au pluriel", G.voix(null, "bilan.progres", { seances: 3, titre: "squat", paliers: 2 }) === "Trois séances, et deux paliers de plus.", "");
  verdict("Lot 4 · la phrase du Guide se tire des faits", phrase === "Quatre séances sur quatre, et un palier de plus : tractions.", phrase);
  const toutes = (["bilan.toutes", "bilan.progres", "bilan.seances", "bilan.calme"] as const).map((k) => G.voix(null, k, { seances: 1, total: 2, titre: "squat", duree: "45 min" }));
  verdict("Lot 4 · les phrases du bilan : aucun reproche, aucun accord de genre, aucun tiret cadratin",
    toutes.every((p) => !/rat[ée]|manqu|dommage|il faudrait|—|prêt|fier|content/i.test(p)), toutes.join(" | "));

  const vue = lire("src/components/progres/VueProgres.tsx");
  const feuille = lire("src/components/progres/FeuilleBilan.tsx");
  const lecture = lire("src/lib/progres.ts");
  verdict("Lot 4 · la vue et le bilan n'écrivent rien", !/\.insert\(|\.update\(|\.upsert\(|\.delete\(|createClient/.test(vue + feuille), "");
  verdict("Lot 4 · la lecture ne fait que lire", !/\.insert\(|\.update\(|\.upsert\(|\.delete\(/.test(lecture), "");
  verdict("Lot 4 · le bilan n'appelle aucune IA", !/aiFetch|\/api\//.test(vue + feuille + lecture), "");
  const page = lire("src/app/progression/page.tsx");
  verdict("Lot 4 · la vue Progrès est montée dans Entraînement, l'élan est parti",
    page.includes("<VueProgres ") && !page.includes("ElanStrip") && !page.includes("ElanSheet"), "");
  const profil = lire("src/app/profil/page.tsx");
  verdict("Lot 4 · les records, la constance et le poids ont quitté le profil",
    !/CourbePoids|CarteConstance|RecordsProgres|WeighInPrompt/.test(profil) && profil.includes('router.push("/progression?vue=progres")'), "");
  verdict("Lot 4 · la carte de constance est supprimée (le relief la remplace)", !existsSync("src/components/profil/CarteConstance.tsx"), "");
  verdict("Lot 4 · le poids garde son masquage de l'offre gratuite", vue.includes("debut={debutHisto}") && page.includes("debutHistorique(historiqueComplet(user))"), "");
}

/* ══ Entraînement repensé · lot 5 : les propositions du Guide ══ */
{
  const lire = (rel: string) => readFileSync(rel, "utf8").replace(/\r\n/g, "\n");
  const PG = await import("@/lib/propositionsGuide");
  const G = await import("@/lib/guides");
  /* Mercredi 11 novembre 2026. Jours choisis : lundi, mardi, jeudi. */
  const auj = "2026-11-11";
  const cal = { choisi: true, jours: [1, 2, 4], effetLe: "2026-09-01", exceptions: [], absences: [] };
  const base: import("@/lib/propositionsGuide").FaitsPropositions = {
    aujourdhui: auj, calendrier: cal, proposee: null, aujourdhuiLibre: true,
    joursFaits: ["2026-11-09", "2026-11-10"], derniereSeance: "2026-11-10", situations: [],
    etapesRefermees: [], dureePrevue: 45, dureeVisee: null, variete: "peu",
    programmeDepuis: "2026-10-20", vues: new Set<string>(),
  };
  const P = (o: Partial<import("@/lib/propositionsGuide").FaitsPropositions>) => PG.propositionDuMoment({ ...base, ...o }, null);

  verdict("Lot 5 · une semaine sans rien à dire : aucune proposition", P({}) === null, JSON.stringify(P({})));

  const glissee = { etapeId: "e2", nom: "Pull", date: "2026-11-12", attendaitLe: "2026-11-10" };
  const m = P({ proposee: glissee, joursFaits: ["2026-11-09"], derniereSeance: "2026-11-09" });
  verdict("Lot 5 · une séance qui a glissé : la faire aujourd'hui, posée sur aujourd'hui",
    m?.genre === "manquee" && m.date === auj && m.action.genre === "faire_aujourdhui" && m.laisser === "Laisser à demain", JSON.stringify(m));
  verdict("Lot 5 · sa phrase est celle de la maquette", m?.phrase === "Pull t’attendait hier. Elle est passée à demain. Tu veux la faire aujourd’hui ?", m?.phrase ?? "");
  verdict("Lot 5 · aujourd'hui déjà pris : on ne propose pas de la faire aujourd'hui",
    P({ proposee: glissee, joursFaits: ["2026-11-09"], aujourdhuiLibre: false })?.genre !== "manquee", "");
  verdict("Lot 5 · « Laisser à demain » : elle ne revient pas",
    P({ proposee: glissee, joursFaits: ["2026-11-09"], derniereSeance: "2026-11-09", vues: new Set([m!.cle]) }) === null, "");

  const chargee = P({ joursFaits: [], derniereSeance: "2026-11-07" });
  verdict("Lot 5 · deux jours d'entraînement passés sans séance : des séances plus courtes jusqu'à dimanche",
    chargee?.genre === "semaine_chargee" && chargee.action.genre === "raccourcir_semaine" && chargee.action.fin === "2026-11-15" && chargee.action.minutes === 25, JSON.stringify(chargee));
  verdict("Lot 5 · la phrase de la semaine chargée ne compte rien de manqué", !!chargee && !/manqu|rat[ée]|\d+ séance/i.test(chargee.phrase), chargee?.phrase ?? "");
  verdict("Lot 5 · un temps réduit déjà déclaré : pas de semaine chargée",
    P({ joursFaits: [], derniereSeance: "2026-11-07", situations: [{ id: "s", debut: "2026-11-01", fin: "2026-11-20", statut: "active", motif: null, reglages: { genre: "moins_de_temps", minutes: 30 } }] })?.genre !== "semaine_chargee", "");

  const ret = P({ proposee: { ...glissee, attendaitLe: null, date: auj }, joursFaits: ["2026-10-30"], derniereSeance: "2026-10-30" });
  verdict("Lot 5 · le retour après une semaine sans séance : une séance de 30 minutes",
    ret?.genre === "retour" && ret.action.genre === "reprendre_court" && ret.action.minutes === 30 && !/jours|semaine sans|manqu/i.test(ret.phrase), JSON.stringify(ret));
  verdict("Lot 5 · six jours sans séance ne font pas un retour",
    P({ proposee: { ...glissee, attendaitLe: null, date: auj }, joursFaits: ["2026-11-05"], derniereSeance: "2026-11-05" })?.genre !== "retour", "");

  const sit = { id: "g", debut: "2026-10-30", fin: "2026-11-12", statut: "active" as const, motif: null, reglages: { genre: "gene" as const, zones: ["Pectoraux"], mode: "eviter" as const } };
  const fin = P({ situations: [sit], proposee: glissee, joursFaits: ["2026-11-09"] });
  verdict("Lot 5 · une situation qui finit demain passe avant tout, posée sur demain",
    fin?.genre === "fin_situation" && fin.date === "2026-11-12" && fin.action.genre === "prolonger_situation" && fin.action.fin === "2026-11-19", JSON.stringify(fin));
  verdict("Lot 5 · on ne prolonge pas au-delà des 120 jours de la base",
    P({ situations: [{ ...sit, debut: "2026-07-20" }] })?.genre !== "fin_situation", "");

  const passe = (le: string) => ({ etapeId: "e3", nom: "Jambes", statut: "passee" as const, le, dureeMin: null });
  const ev = P({ etapesRefermees: [passe("2026-11-10"), { etapeId: "e1", nom: "Push", statut: "faite" as const, le: "2026-11-09", dureeMin: 44 }, passe("2026-11-05")] });
  verdict("Lot 5 · la même séance passée deux fois de suite : ouvrir le programme",
    ev?.genre === "evitee" && ev.action.genre === "ouvrir_programme" && ev.phrase.startsWith("Jambes a été passée deux fois"), JSON.stringify(ev));
  verdict("Lot 5 · passée puis faite : rien",
    P({ etapesRefermees: [passe("2026-11-10"), { ...passe("2026-11-05"), statut: "faite" as const }] }) === null, "");

  const courte = (le: string, d: number) => ({ etapeId: "e" + le, nom: "X", statut: "faite" as const, le, dureeMin: d });
  const rc = P({ etapesRefermees: [courte("2026-11-10", 28), courte("2026-11-09", 31), courte("2026-11-05", 30)] });
  verdict("Lot 5 · trois séances de suite nettement plus courtes : régler le programme sur leur durée",
    rc?.genre === "raccourcies" && rc.action.genre === "duree_visee" && rc.action.minutes === 30 && rc.geste === "Passer à 30 min", JSON.stringify(rc));
  verdict("Lot 5 · une durée visée déjà réglée sur ça : rien",
    P({ etapesRefermees: [courte("2026-11-10", 28), courte("2026-11-09", 31), courte("2026-11-05", 30)], dureeVisee: 30 }) === null, "");
  verdict("Lot 5 · une durée inconnue ne fait pas une séance courte",
    P({ etapesRefermees: [courte("2026-11-10", 28), { ...courte("2026-11-09", 31), dureeMin: null }, courte("2026-11-05", 30)] }) === null, "");

  /* Le mercredi pris trois fois, le jeudi jamais, sur quatre semaines. */
  const jf = ["2026-10-14", "2026-10-21", "2026-11-04", "2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09", "2026-10-20", "2026-10-27", "2026-11-03", "2026-11-10"];
  const jr = P({ joursFaits: jf });
  verdict("Lot 5 · tes jours réels ne sont plus tes jours prévus : mercredi à la place du jeudi",
    jr?.genre === "jours" && jr.action.genre === "changer_jours" && JSON.stringify(jr.action.jours) === "[1,2,3]" && jr.phrase === "Tu t’entraînes plutôt le mercredi. Je le mets à la place du jeudi ?", JSON.stringify(jr));

  const rn = P({ variete: "habituels", programmeDepuis: "2026-09-01" });
  verdict("Lot 5 · les mêmes exercices depuis huit semaines : les renouveler",
    rn?.genre === "renouveler" && rn.action.genre === "renouveler", JSON.stringify(rn));
  verdict("Lot 5 · un peu de nouveauté déjà réglé : rien", P({ variete: "peu", programmeDepuis: "2026-09-01" }) === null, "");

  const fp = PG.propositionFinProgramme({ aujourdhui: auj, parcoursId: "p1", titre: "Première traction", fin: "2026-11-14", suivant: { id: "cent-pompes", titre: "Cent pompes" }, vues: new Set() }, null);
  verdict("Lot 5 · un programme de Vaiiya finit samedi : voir la suite",
    fp?.phrase === "Tu termines Première traction samedi. Et après ?" && fp.action.genre === "voir_suite" && fp.date === "2026-11-14", JSON.stringify(fp));
  verdict("Lot 5 · plus d'une semaine avant la fin : rien",
    PG.propositionFinProgramme({ aujourdhui: auj, parcoursId: "p1", titre: "X", fin: "2026-11-25", suivant: { id: "y", titre: "Y" }, vues: new Set() }, null) === null, "");

  const cles = ["proposition.manquee", "proposition.semaine", "proposition.retour", "proposition.fin.gene", "proposition.fin.moins_de_temps", "proposition.fin.energie",
    "proposition.fin.materiel", "proposition.raccourcies", "proposition.evitee", "proposition.jours", "proposition.renouveler", "proposition.fin_programme"] as const;
  const phrases = cles.map((k) => G.voix(null, k, { etape: "Pull", jour: "mardi", prevu: "jeudi", minutes: 30, titre: "Cent pompes", total: 8 }));
  verdict("Lot 5 · les phrases : aucun reproche, aucun accord de genre, aucun tiret cadratin",
    phrases.every((p) => !/rat[ée]|manqu|dommage|il faudrait|—|prêt|fier|content|tu n.as pas/i.test(p)), phrases.join(" | "));

  const regle = lire("src/lib/propositionsGuide.ts");
  const base2 = lire("src/lib/propositionsBase.ts");
  const fil = lire("src/components/planning/FilPlanning.tsx");
  const carte = lire("src/components/planning/PropositionGuide.tsx");
  verdict("Lot 5 · la règle est pure (aucune lecture, aucune horloge)", !/createClient|supabase|new Date\(\)|Date\.now/.test(regle), "");
  verdict("Lot 5 · la lecture des faits ne fait que lire", !/\.insert\(|\.update\(|\.upsert\(|\.delete\(/.test(base2), "");
  verdict("Lot 5 · aucune IA appelée par les propositions", !/aiFetch|\/api\//.test(regle + base2 + carte + fil), "");
  verdict("Lot 5 · « En parler » pose la phrase dans la saisie, sans l'envoyer", fil.includes("onDemander(proposition.parler)") && !fil.includes("sendMessage"), "");
  verdict("Lot 5 · une seule proposition à la fois, posée sur son jour", fil.includes("proposition.date === l.date") && /const proposition = useMemo<Proposition \| null>/.test(fil), "");
  verdict("Lot 5 · chaque bouton passe par une écriture qui existe",
    ["creerSituation(", "modifierSituation(", "ecrireReglages(", "enregistrerJours(", "deplacer({ element: el.e"].every((x) => fil.includes(x)), "");
  verdict("Lot 5 · « La faire aujourd'hui » n'est pas dit deux fois", fil.includes(`proposition?.genre !== "manquee"`), "");
  const page = lire("src/app/progression/page.tsx");
  verdict("Lot 5 · pendant un programme daté, la suite est proposée au-dessus de sa semaine",
    page.includes("<PropositionFinProgramme ") && page.includes(`setVueParcours({ genre: "fiche", id })`), "");
}

/* ══ Entraînement repensé · ce qui manquait aux lots 1 à 3 ══ */
{
  const lire = (rel: string) => readFileSync(rel, "utf8").replaceAll(String.fromCharCode(13), "");
  const ST = await import("@/lib/situations");
  const PB = await import("@/lib/projectionBase");
  const PR = await import("@/lib/projection");
  const OC = await import("@/lib/ordreCycle");
  const BE = await import("@/lib/banqueEtapes");
  type Sit = import("@/lib/situations").Situation;
  const sit = (reglages: Sit["reglages"], debut: string, fin: string): Sit => ({ id: "s", debut, fin, statut: "active", motif: null, reglages });
  /* Lundi 23 novembre 2026, jours choisis : lundi, mercredi, vendredi. */
  const cal = { choisi: true, jours: [1, 3, 5], effetLe: null, exceptions: [], absences: [] };
  const cycle = [{ id: "A", nom: "Push", position: 1 }, { id: "B", nom: "Pull", position: 2 }];
  const jours = (situations: Sit[], calendrier: typeof cal | import("@/lib/projection").Calendrier = cal) => PR.projeterJours(PB.entreeResolution({
    cycle, etat: { depart: 1, fermes: [], reserves: [] }, calendrier, adaptations: [], aujourdhui: "2026-11-23", nbJours: 14, occupes: [], situations,
  })).map((j) => j.date.slice(8) + j.etape.nom);
  verdict("Manques · sans situation, le planning suit ses jours", jours([]).join() === "23Push,25Pull,27Push,30Pull,02Push,04Pull", jours([]).join());
  const ev = jours([sit({ genre: "evenement" }, "2026-11-24", "2026-11-25")]);
  verdict("Manques · le jour d'un événement ne porte pas de séance, elle passe au suivant", ev.join() === "23Push,27Pull,30Push,02Pull,04Push", ev.join());
  const sp = jours([sit({ genre: "autre_sport", jours: [3] }, "2026-11-23", "2026-11-29")]);
  verdict("Manques · un autre sport retire son jour, puis il revient à la fin", sp.join() === "23Push,27Pull,30Push,02Pull,04Push", sp.join());
  const jm = jours([sit({ genre: "jours_moment", jours: [2, 6] }, "2026-11-23", "2026-11-29")]);
  verdict("Manques · des jours qui changent une semaine, puis les habituels", jm.join() === "24Push,28Pull,30Push,02Pull,04Push", jm.join());
  const choisie = { ...cal, exceptions: [{ date: "2026-11-25", genre: "seance_en_plus" as const }] };
  verdict("Manques · un jour choisi à la main l'emporte sur la situation",
    jours([sit({ genre: "autre_sport", jours: [3] }, "2026-11-23", "2026-11-29")], choisie)[1] === "25Pull", "");
  verdict("Manques · un sport fini hier : ses jours ne passent pas pour manqués",
    PR.premierJourManque(ST.calendrierAvecSituations({ ...cal, jours: [3] }, [sit({ genre: "autre_sport", jours: [3] }, "2026-11-16", "2026-11-22")]), "2026-11-23", "2026-11-16") === null
    && PR.premierJourManque({ ...cal, jours: [3] }, "2026-11-23", "2026-11-16") === "2026-11-18", "");
  verdict("Manques · sans situation de ce genre, le calendrier est rendu tel quel", ST.calendrierAvecSituations(cal, [sit({ genre: "energie", mode: "leger" }, "2026-11-23", "2026-11-23")]) === cal, "");
  const acces = { nom: (x: { n: string; s: number }) => x.n, series: (x: { n: string; s: number }) => x.s, avecSeries: (x: { n: string; s: number }, s: number) => ({ ...x, s }) };
  const evt = [sit({ genre: "evenement" }, "2026-11-24", "2026-11-25")];
  verdict("Manques · la veille d'un événement : une série de moins, pas le jour même",
    ST.appliquerSituations([{ n: "Squat", s: 4 }], evt, "2026-11-24", null, acces).liste[0].s === 3
    && ST.appliquerSituations([{ n: "Squat", s: 4 }], evt, "2026-11-25", null, acces).liste[0].s === 4, "");
  verdict("Manques · la veille et l'énergie ne retirent qu'une série",
    ST.appliquerSituations([{ n: "Squat", s: 4 }], [...evt, sit({ genre: "energie", mode: "leger" }, "2026-11-24", "2026-11-24")], "2026-11-24", null, acces).liste[0].s === 3, "");
  verdict("Manques · les jours en toutes lettres", ST.lesJours([4, 2]) === "le mardi et le jeudi" && ST.lesJours([6]) === "le samedi", ST.lesJours([4, 2]));
  verdict("Manques · une ligne sans jours ne devient pas une situation",
    ST.situationDeLigne({ id: "x", genre: "autre_sport", debut: "2026-11-18", fin: "2026-11-20", statut: "active", motif: null, reglages: { jours: [9] } }) === null, "");

  /* L'ordre des séances */
  const ctx = { lieu: "salle" as const, orientation: "general" as const, niveau: null, version: BE.COMPOSITION_VERSION };
  const li = (n: string) => BE.composerEtape(n, ctx);
  const liste = [{ id: "B", nom: "Pull", lignes: li("Pull") }, { id: null, nom: "Full Body", lignes: li("Full Body") }, { id: "A", nom: "Push", lignes: li("Push") }];
  const res = [
    { id: "r1", date: "2026-11-26", titre: "Push", rang: 7, etapeId: "A" },
    { id: "r2", date: "2026-11-27", titre: "Jambes", rang: 8, etapeId: "C" },
    { id: "r3", date: null, titre: "Pull", rang: 9, etapeId: "B" },
  ];
  const d = OC.preparerOrdre({ activationId: "x", programme: { id: "p", nom: "Force", intention: "priorites:dos" }, liste, reservations: res, ctx, lieu: "salle", variete: "peu" });
  verdict("Manques · la nouvelle version suit la liste, garde le nom et l'intention",
    !!d && d.etapes.map((e) => e.nom).join() === "Pull,Full Body,Push" && d.etapes.map((e) => e.position).join() === "1,2,3" && d.nom === "Force" && d.intention === "priorites:dos", "");
  verdict("Manques · une réservation garde sa séance, au rang de sa place", !!d && d.choix.r1.choix === "remplacer" && d.choix.r1.position === 3 && d.choix.r1.rang === 3 && d.choix.r1.titre === "Push", JSON.stringify(d?.choix.r1?.position));
  verdict("Manques · une séance sortie ou sans date se retire, et c'est annoncé", !!d && d.choix.r2.choix === "retirer" && d.choix.r3.choix === "retirer"
    && OC.reservationsPerdues(res, liste).map((r) => r.id).join() === "r2,r3", "");
  verdict("Manques · chaque séance garde ses propres exercices", !!d && d.etapes[0].lignes.map((l) => l.exercice_cle).join() === li("Pull").map((l) => l.exercice_cle).join(), "");
  verdict("Manques · sept séances ou une séance vide sont refusées",
    OC.preparerOrdre({ activationId: "x", programme: { id: "p", nom: "F", intention: null }, liste: [{ id: null, nom: "Push", lignes: [] }], reservations: [], ctx, lieu: "salle", variete: "peu" }) === null, "");
  verdict("Manques · on n'ajoute pas une séance déjà là", !OC.seancesAjoutables("salle", ["Push"]).includes("Push") && OC.seancesAjoutables("salle", ["Push"]).includes("Pull"), "");
  const rg = OC.reporterGene({ genre: "gene", zones: ["Genou gauche"], mode: "eviter", pauses: { A: true, C: true }, choix: { "A/Squat barre": "leger" } }, new Map([["A", "A2"]]));
  verdict("Manques · une gêne suit les nouvelles étapes", rg.pauses?.A2 === true && Object.keys(rg.pauses ?? {}).length === 1 && rg.choix?.["A2/Squat barre"] === "leger", JSON.stringify(rg));

  const gestes = lire("src/lib/semaineGestes.ts"), posee = lire("src/lib/seancePosee.ts");
  const jour = lire("src/components/planning/FeuilleJour.tsx"), editeur = lire("src/components/programme/FeuilleSeanceProgramme.tsx");
  verdict("Manques · « Seulement ce jour-là » ne touche jamais le modèle du programme",
    !jour.includes("modifierSeance(") && editeur.includes("if (ceJour) {") && editeur.indexOf("if (ceJour) {") < editeur.indexOf("await modifierSeance("), "");
  verdict("Manques · une réservation se réécrit en une transaction, une version réduite le dit",
    gestes.includes('rpc("modifier_occurrence"') && gestes.includes("reduite: true, series_completes: a.series"), "");
  verdict("Manques · une séance posée se relit avant de bouger, jamais une réservation",
    posee.includes("d.date !== de") && posee.includes("|| d.etapeId"), "");
  verdict("Manques · un jour pris par une situation se remet par un choix écrit", jour.includes('ligne.parSituation ? "seance_en_plus" : null'), "");
  verdict("Manques · sans jours choisis, un sport demande d'abord les jours", lire("src/components/situations/FeuilleSituation.tsx").includes("JOURS_GENRE(genre) && !joursChoisis"), "");
  verdict("Manques · le rappel du soir relit aussi les situations finies depuis peu", lire("src/app/api/cron/reminders/route.ts").includes('.gte("fin", decaler(today, -8))'), "");
}

console.log("\n" + (echecs === 0 ? "Tout passe." : echecs + " échec(s)."));
process.exit(echecs === 0 ? 0 : 1);
