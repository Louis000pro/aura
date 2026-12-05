"use client";

/* ════════════════════════════════════════════════════════════════════
   V7A · CE QUE VAIIYA SAIT DE TA JOURNÉE, LU UNE SEULE FOIS.

   Le héros passe sur l'accueil, mais Entraînement garde sa semaine, son
   « Organiser » et son catalogue : les deux écrans lisent donc les mêmes
   lignes. Écrire deux lectures, c'était deux façons de décider si la
   journée est libre ou en repos, et deux occasions de diverger — celle
   qu'on paie déjà deux fois dans ce produit (l'EXP, la série).

   ⚠️ LIRE N'ÉCRIT RIEN (V5), À UNE EXCEPTION NOMMÉE. `creerProgramme`
   autorise la création du PREMIER programme, et il n'est vrai que sur
   Entraînement : c'est le repli pour les comptes qui ont répondu au
   questionnaire avant que celui-ci ne sache créer un programme. Ouvrir
   l'accueil ne crée jamais une structure, il la lit.

   ⚠️ CE HOOK NE DÉCIDE PAS DE CE QU'IL FAUT ÉCRIRE À LA FIN D'UNE
   SÉANCE. Il déclare ce qu'il lance (`CibleSeance`) ; c'est
   `terminerSeance` qui referme, depuis le lanceur global.
   ════════════════════════════════════════════════════════════════════ */

import { appliquerCibles, type CibleOuverte } from "@/lib/progression";
import { ciblesOuvertes } from "@/lib/progressionBase";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useWorkoutLaunch } from "@/context/WorkoutLaunchContext";
import { createClient } from "@/lib/supabase";
import { levelToDifficulty } from "@/lib/assistantActions";
import { heroImageForSeance } from "@/lib/workoutArt";
import { EVT_JOURNEE } from "@/lib/finSeance";
import { ecrireMemoire, lireMemoire, oublierSur } from "@/lib/memoireSession";
import { avecEtapeVerifiee, type ContexteEtape, deplacerReservation, etatJournee, lancementDuJour, libelleReservation, repetitionDuJour } from "@/lib/journee";
import {
  lireSemaine, saveDay, reservationDeLOccurrence, hasSeance, loadLieu, readVariant, ctxFromLieu,
  weekDates, todayYmd, dayTitle, dureeIntention, parDate, principale, supplements, seancesDuJour,
  weekdayIndex, prochainsJours, contexteDe, appliquerRegleDuJour, PLANNING_TYPE_BY_CATEGORY,
  type PlanningDay, type GenInput, type CycleSemaine,
} from "@/lib/planning";
import {
  getOrCreateProgramme, lireProgrammeActif, etapeSuivanteDe,
  type EtapeOccurrence, type ProgrammeEtCycle,
} from "@/lib/programme";
import {
  adaptationDuJour, etapeMasquee, etapesCompatibles, idsMasques, libelleJour,
  type Adaptation,
} from "@/lib/adaptation";
import type { EtatJournee } from "@/lib/journee";
import { projeterPrescription } from "@/lib/banqueEtapes";
import { ecrireOccurrence, empreinteModele, modeleDeLEtape, modeleDeLOccurrence, type ModeleDeLOccurrence } from "@/lib/prescription";
import type { Rythme } from "@/lib/rythmeSeance";
import { lireVariete, seriesRecentes } from "@/lib/varieteBase";
import type { Exercise } from "@/components/WorkoutGuideModal";
import { estimerMinutes, exercicesCourts, itemDExercice, lignesCourtes, raccourcir } from "@/lib/dureeLibre";
import { appliquerSituations, lieuDuJour, type Situation } from "@/lib/situations";
import { lireSituations } from "@/lib/situationsBase";
import { PROPRIETES, type LignePrescription } from "@/lib/banqueEtapes";
import { trouverExercice } from "@/lib/exerciseLibrary";
import { cleExercice } from "@/lib/exerciceCle";

/* Lot 2 · la même règle des situations pour une séance écrite et pour une
   prescription : seuls le nom et les séries changent de champ. */
const ACCES_EXO = {
  nom: (e: Exercise) => e.name,
  series: (e: Exercise) => e.sets,
  avecSeries: (e: Exercise, n: number): Exercise => ({ ...e, sets: n }),
  /* Une gêne qui remplace : le nom, la consigne et les muscles du
     remplaçant, la prescription d'origine (séries, répétitions, repos). */
  avecNom: (e: Exercise, nom: string): Exercise => {
    const lib = trouverExercice(nom);
    return { ...e, name: nom, tip: lib?.tip ?? "", benefit: lib?.benefit ?? e.benefit, muscles: lib?.muscles ?? [] };
  },
};
const ACCES_LIGNE = {
  nom: (l: LignePrescription) => l.exercice_nom,
  series: (l: LignePrescription) => l.series,
  avecSeries: (l: LignePrescription, n: number): LignePrescription => ({ ...l, series: n, reduite: true, series_completes: l.series_completes ?? l.series }),
  /* Un remplaçant n'est jamais un repère : il ne porte ni cible ni charge
     acceptée, et la fin de séance ne le compare à rien. */
  avecNom: (l: LignePrescription, nom: string): LignePrescription => ({
    ...l, exercice_nom: nom, exercice_cle: cleExercice(nom) ?? l.exercice_cle,
    fonction: PROPRIETES[nom]?.fonction ?? l.fonction, charge_type: PROPRIETES[nom]?.charge ?? null,
    statut: "complementaire", charge_cible: null, charge_origine: "aucune", cible_id: null,
  }),
};
import {
  allegerPourZone, allegerExercices, fonctionsDe, libelleAllege, phraseRecouvrement, recouvrement,
  type SerieRecente,
} from "@/lib/variete";
import type { Zone } from "@/lib/banqueEtapes";
import { resolutionDuProgramme, type ResolutionProgramme } from "@/lib/projectionBase";
import { choixSuite, libelleAttente, libelleJourProjete, type RelaisDuJour } from "@/lib/projection";
import { seanceDuRelais } from "@/lib/lancerRelais";
import { faitsDuParcours, lireParcours, type LectureParcours, type ParcoursLu } from "@/lib/parcoursBase";
import { reglagesEnCache } from "@/lib/reglagesProgramme";
import { useReglagesProgramme } from "@/hooks/useReglagesProgramme";
import {
  SEANCES, calendrierParcours, nomDuJour, quandDit, rangDit, semaineDuCalendrier, titreCreneau,
  type CalendrierParcours, type CreneauDate, type JourDeSemaine, type SeanceParcours,
} from "@/lib/parcours";

/** LES PROGRAMMES (GO du 2026-11-01) · le programme en cours, vu pour
 *  aujourd'hui. Le cycle est en pause tant qu'il existe : le héros montre
 *  le prochain créneau du programme, et rien du cycle. */
export type EtatParcours = {
  lu: ParcoursLu;
  cal: CalendrierParcours;
  /** Le prochain créneau, ou `null` quand tout est fait. */
  prochain: CreneauDate | null;
  /** « Première traction · semaine 2 ». */
  pastille: string;
  /** « Séance 5 sur 18 ». */
  rang: string | null;
  /** « Dos large », « Le test », « Le test final ». */
  titre: string;
  /** « aujourd’hui », « demain », « mercredi 12 ». */
  quand: string | null;
  /** « venue de lundi », quand la séance a glissé. */
  venueDe: string | null;
  /** La semaine de calendrier, vue par le programme. */
  semaine: JourDeSemaine[];
  /** La séance du prochain créneau (`null` pour un test). */
  seance: SeanceParcours | null;
};

const DAY_FULL = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

/* Ce que la mémoire de session garde d'une journée lue : exactement les
   états publiés par `charger`, rien de dérivé (le reste se recalcule). */
type JourneeMemorisee = {
  semaine: PlanningDay[] | null;
  besoinSetup: boolean;
  programme: ProgrammeEtCycle | null;
  gen: GenInput | null;
  etape: EtapeOccurrence | null;
  reservation: PlanningDay | null;
  projection: ResolutionProgramme | null;
  indisponible: boolean;
  modele: ModeleDeLOccurrence | null;
  adaptation: Adaptation | null;
  niveau: string | null;
  doneStats: { minutes: number; kcal: number } | null;
  recentes: SerieRecente[] | null;
  parcours: LectureParcours | null;
};
/* Une écriture faite ailleurs (fin de séance, le Guide, « Organiser », un
   changement de lieu) rend la journée gardée périmée : on l'oublie, et le
   prochain montage relit comme avant. Branché ici, au niveau du module,
   pour valoir même quand aucun écran n'écoute. */
oublierSur("journee:", [EVT_JOURNEE, "lieu-updated"]);

/** Traduit les objectifs de l'onboarding en libellés lisibles par le
 *  générateur. C'est la même table qu'avant, elle n'a pas bougé d'une
 *  entrée : elle a juste suivi la lecture qu'elle sert. */
const goalLabels: Record<string, string> = {
  masse: "Prise de masse", poids: "Perte de poids", sante: "Santé générale",
  force: "Force", endurance: "Endurance", souplesse: "Souplesse",
};

export type Journee = {
  /** L'état du héros. `loading` tant qu'on ne sait pas : on n'affirme
   *  jamais « rien de prévu » avant d'avoir lu. */
  etat: EtatJournee;
  /** L'intention PRINCIPALE du jour (l'étape du cycle d'abord, sinon la
   *  plus ancienne). Le héros n'a la place que pour une séance. */
  jour: PlanningDay | null;
  /** Ce qui vient EN PLUS aujourd'hui (V6b). */
  extras: PlanningDay[];
  etape: EtapeOccurrence | null;
  /** La réservation EN ATTENTE de l'étape suivante, où qu'elle soit datée
   *  (elle vit souvent hors de la semaine chargée). `null` = l'étape n'a
   *  pas encore de jour, et « quand tu veux » est alors la vérité. */
  reservation: PlanningDay | null;
  /** Le jour de cette réservation, dit à voix haute : « mardi 8 ». */
  reserveLe: string | null;
  /**
   * R9a · LA PROJECTION sur cette semaine et la suivante : le programme
   * posé sur les jours d'entraînement, jamais écrit. `null` = lecture
   * ratée ou pas encore revenue ; `jours: []` = aucun jour choisi.
   */
  projection: ResolutionProgramme | null;
  /** Le jour prévu de la prochaine séance, dit à voix haute, quand des
   *  jours sont choisis et qu'elle n'a pas de réservation. */
  prevuLe: string | null;
  /** « t'attendait mercredi », ou `null`. */
  attendait: string | null;
  /** R9a · la résolution du programme a raté : ce qui est affiché date de
   *  la dernière lecture réussie (tour 40). */
  indisponible: boolean;
  /**
   * V8 · L'ADAPTATION QUI S'APPLIQUE AUJOURD'HUI, ou `null`.
   *
   * ⚠️ ELLE EST LUE, ELLE N'EST JAMAIS APPLIQUÉE AU PROGRAMME. Le cycle
   * persisté ne bouge pas d'une ligne : c'est la SÉLECTION de l'étape qui
   * la traverse. Quand l'adaptation expire, il n'y a donc rien à
   * réécrire, la lecture cesse simplement de filtrer.
   */
  adaptation: Adaptation | null;
  /** Sa fin, dite à voix haute : « 17 sept. ». `null` sans adaptation. */
  adaptationJusquau: string | null;
  /** Le cycle du programme actif et les étapes que l'adaptation masque,
   *  pour les DEUX chemins qui composent une semaine (« Refais ma
   *  semaine » et « refais ma semaine » dit au Guide). C'est lui qui leur
   *  donne de quoi écrire la provenance de chaque séance posée. `null`
   *  quand il n'y a pas de programme : la semaine se compose alors comme
   *  avant, sans lien. */
  cycleSemaine: CycleSemaine | null;
  /** La taille de l'instance de l'étape, calculée sans rien écrire. */
  nbExos: number;
  /** Lot 0 · la version de la prochaine étape (volume, lourde, endurance),
   *  celle de ses complémentaires. `null` tant que son modèle n'est pas lu. */
  rythme: Rythme | null;
  nextLabel: string | null;
  doneStats: { minutes: number; kcal: number } | null;
  semaine: PlanningDay[] | null;
  setSemaine: React.Dispatch<React.SetStateAction<PlanningDay[] | null>>;
  gen: GenInput | null;
  programme: ProgrammeEtCycle | null;
  besoinSetup: boolean;
  niveau: string | null;
  recharger: () => void;
  /** Lance la séance du jour : l'intention datée si elle existe, sinon
   *  l'étape du cycle, matérialisée à cet instant et jamais avant. */
  lancerAujourdhui: () => void;
  /** La séance de relais d’aujourd’hui, quand la séance du cycle
   *  reviendrait deux jours de suite à cause d’une gêne (relaisGene.ts). */
  relaisDuJour: RelaisDuJour | null;
  /** La lance comme une séance du catalogue : rien n’est refermé. */
  lancerRelais: () => void;
  /** Lance une intention précise (un supplément, un autre jour). */
  lancerIntention: (d: PlanningDay, options?: { repetition?: boolean; courte?: number }) => void;
  /** Relance la séance DÉJÀ TERMINÉE aujourd'hui (« Refaire la séance »).
   *  C'est une répétition, donc un supplément : elle ne referme aucune
   *  étape et ne fait pas avancer le cycle. Ne fait rien s'il n'y a rien
   *  à refaire. */
  refaire: () => void;
  /** Donne un jour à la prochaine étape du cycle. L'intention créée PORTE
   *  son étape, donc la faire refermera bien le cycle. Rend `false` si
   *  l'écriture n'a pas pris. */
  daterEtape: (date: string) => Promise<boolean>;
  /** R7 · « Ton dos a travaillé hier » : la phrase et le choix léger, ou `null`. */
  recouvrement: { phrase: string; leger: string } | null;
  /** R7 · la même séance, moins de séries là où ça vient de travailler. */
  lancerAllege: () => void;
  /** R8 · ce que le bouton principal lancerait, vu par l'estimation, ou
   *  `null` s'il ne lance rien. Sert à la feuille « J'ai moins de temps ». */
  aLancer: { titre: string; exercices: Exercise[] } | null;
  /** R8 · son estimation, échauffement compris, en minutes. */
  dureeMin: number | null;
  /** R8 · la même séance raccourcie à `minutes`. Elle ne referme la
   *  séance prévue que si elle en garde le rôle (décision 38). */
  lancerCourt: (minutes: number) => void;
  /** LES PROGRAMMES · le programme en cours vu pour aujourd'hui, ou `null`. */
  parcours: EtatParcours | null;
  /** Ce que la base a dit des programmes (`null` : pas encore lu, ou on ne
   *  sait pas). La pause du cycle et la rangée s'en servent. */
  lectureParcours: LectureParcours | null;
  /** Lance la séance du prochain créneau. Un test ne se lance pas ici :
   *  il a son écran, ouvert par l'accueil. */
  lancerParcours: () => void;
  /** Lot 2 · les situations « En ce moment » encore en cours ou à venir.
   *  `null` = pas encore lues, ou illisibles. */
  situations: Situation[] | null;
};

export function useJournee({ creerProgramme = false }: { creerProgramme?: boolean } = {}): Journee {
  const { user } = useAuth();
  const { launchWorkout } = useWorkoutLaunch();

  /* ⚡ 2026-10-27 · REVENIR SUR L'ACCUEIL OU SUR ENTRAÎNEMENT NE REPART PLUS
     DE ZÉRO. Ce que ce hook a publié en dernier, dans cette session, pour ce
     compte et ce jour, est repris tel quel au montage (voir
     `lib/memoireSession.ts`) ; `charger` relit quand même juste après, et
     ce qui a changé arrive par-dessus. Les gestes, eux, relisent toujours
     leur contexte avant d'écrire (`relireContexte`) : la mémoire ne sert
     qu'à l'affichage. Effacée par `EVT_JOURNEE` et `lieu-updated` (voir le
     bas du fichier) : une écriture faite ailleurs ne laisse jamais
     remontrer une journée périmée. */
  const cleMemoire = user ? `journee:${user.id}:${todayYmd()}` : null;
  const [memoire] = useState(() => lireMemoire<JourneeMemorisee>(cleMemoire));

  const [semaine, setSemaine] = useState<PlanningDay[] | null>(memoire?.semaine ?? null);
  const [pret, setPret] = useState(!!memoire);
  const [besoinSetup, setBesoinSetup] = useState(memoire?.besoinSetup ?? false);
  const [programme, setProgramme] = useState<ProgrammeEtCycle | null>(memoire?.programme ?? null);
  const [gen, setGen] = useState<GenInput | null>(memoire?.gen ?? null);
  const [etape, setEtape] = useState<EtapeOccurrence | null>(memoire?.etape ?? null);
  const [reservation, setReservation] = useState<PlanningDay | null>(memoire?.reservation ?? null);
  const [projection, setProjection] = useState<ResolutionProgramme | null>(memoire?.projection ?? null);
  const [indisponible, setIndisponible] = useState(memoire?.indisponible ?? false);
  /* Le programme dont l'écran montre la suite : une résolution ratée ne
     garde l'affichage que pour CE programme. Une ref, lue dans `charger`
     sans en faire une dépendance. */
  const programmeAfficheRef = useRef<string | null>(memoire?.programme?.programme.id ?? null);
  /* R2 · le modèle de l'étape suivante pour ce lieu : écrit, ou composé
     en mémoire. `null` = pas d'étape, ou lecture ratée (on ne lance pas).
     ⚠️ Il porte l'occurrence pour laquelle il a été lu (tour 22). */
  const [modele, setModele] = useState<ModeleDeLOccurrence | null>(memoire?.modele ?? null);
  /* Tour 22 · seule la DERNIÈRE lecture publie : une réponse arrivée en
     retard ne remet pas à l'écran une étape ou un modèle périmés. */
  const lectureEnCours = useRef(0);
  const enLectureRef = useRef(false);
  const [adaptation, setAdaptation] = useState<Adaptation | null>(memoire?.adaptation ?? null);
  const [situations, setSituations] = useState<Situation[] | null>(null);
  /* Lue au lancement (un geste), jamais pendant le rendu. */
  const situationsRef = useRef<Situation[] | null>(null);
  useEffect(() => { situationsRef.current = situations; }, [situations]);
  /* Le lieu, pour une gêne qui remplace : lu au lancement, jamais au rendu. */
  const genRef = useRef<GenInput | null>(null);
  useEffect(() => { genRef.current = gen; }, [gen]);
  /* Lot 3 · les règles du programme : le signal « zone travaillée la
     veille » et la durée visée se lisent ici ; la rotation passe par les
     réglages de composition (`gen.rotation`). */
  const regl = useReglagesProgramme(user?.id);
  const dureeCibleRef = useRef<number | null>(null);
  useEffect(() => { dureeCibleRef.current = regl?.dureeMin ?? null; }, [regl]);
  const [niveau, setNiveau] = useState<string | null>(memoire?.niveau ?? null);
  const [doneStats, setDoneStats] = useState<{ minutes: number; kcal: number } | null>(memoire?.doneStats ?? null);

  /* R7 · les séries faites hier et aujourd'hui, pour dire un recouvrement.
     `null` = pas lu : on se tait, rien n'est bloqué. */
  const [recentes, setRecentes] = useState<SerieRecente[] | null>(memoire?.recentes ?? null);

  /* LES PROGRAMMES · ce que la base a dit (`null` : pas encore lu, ou on
     ne sait pas). Une lecture ratée garde ce qui était affiché. */
  const [parcoursLecture, setParcoursLecture] = useState<LectureParcours | null>(memoire?.parcours ?? null);
  /* Les exercices de la prochaine séance du programme, chargés à part :
     l'accueil ne télécharge pas le catalogue entier pour une seule séance. */
  const [exosParcours, setExosParcours] = useState<{ id: string; liste: Exercise[] } | null>(null);

  /* Ce qui est publié est gardé, une fois la journée lue au moins une fois,
     et jamais au milieu d'une relecture. */
  useEffect(() => {
    if (!pret || enLectureRef.current) return;
    ecrireMemoire<JourneeMemorisee>(cleMemoire, {
      semaine, besoinSetup, programme, gen, etape, reservation, projection,
      indisponible, modele, adaptation, niveau, doneStats, recentes, parcours: parcoursLecture,
    });
  }, [cleMemoire, pret, semaine, besoinSetup, programme, gen, etape, reservation, projection,
    indisponible, modele, adaptation, niveau, doneStats, recentes, parcoursLecture]);

  const today = todayYmd();
  const semaineDates = useMemo(() => weekDates(new Date(today + "T00:00:00")), [today]);

  const charger = useCallback(async () => {
    if (!user) return;
    const numero = ++lectureEnCours.current;
    const derniere = () => numero === lectureEnCours.current;
    /* La mémoire de session ne garde que des journées LUES EN ENTIER : pendant
       une relecture, un état publié en avance (les séries récentes) ne doit
       pas être gardé avec le reste encore ancien. */
    enLectureRef.current = true;
    try {
      const supabase = createClient();
      /* ⚡ 2026-10-20 · LES LECTURES PARTENT ENSEMBLE. Elles s'enchaînaient
         une par une (profil, lieu, semaine, programme, adaptation…), donc
         l'accueil se montait morceau par morceau. Tout ce qui ne dépend de
         rien part tout de suite ; l'ordre de PUBLICATION, lui, ne change
         pas. Seules les lectures partent en avance : la création d'un
         programme (`creerProgramme`) attend toujours le profil. Le `.catch`
         vide ne fait que marquer la promesse comme suivie : l'`await` plus
         bas reçoit l'erreur comme avant. */
      const enAvance = <T,>(p: Promise<T>) => { p.catch(() => {}); return p; };
      const lieuP = enAvance(loadLieu(user.id));
      const semaineP = enAvance(lireSemaine(user.id, weekDates()));
      /* LES PROGRAMMES · ne lève jamais : `undefined` = on ne sait pas. */
      const parcoursP = lireParcours(user.id);
      const actifP = creerProgramme ? null : enAvance(lireProgrammeActif(user.id));
      const varieteP = enAvance(lireVariete(user.id));
      /* Lot 2 · « pas mon matériel » change le lieu de composition : elle
         se lit avant les réglages. Illisible, on compose comme d'habitude. */
      const situationsP = lireSituations(user.id, todayYmd()).catch(() => null);
      const reglagesP = reglagesEnCache(user.id);
      const { data: prof, error: errProfil } = await supabase
        .from("mon_profil")
        .select("onboarding_level, onboarding_sessions_week, onboarding_goals")
        .eq("id", user.id)
        .maybeSingle();
      /* Revue finale (P2) · ERREUR ≠ ABSENCE : un profil illisible n'est pas
         un questionnaire jamais rempli. On garde ce qui est affiché et on dit
         que la lecture a échoué, au lieu d'ouvrir la mise en route. */
      if (errProfil) {
        console.error("[journee] profil illisible :", errProfil.message);
        if (!derniere()) return;
        setIndisponible(true);
        setPret(true);
        return;
      }
  
      const aRepondu = !!(prof && (prof.onboarding_level || prof.onboarding_sessions_week
        || (Array.isArray(prof.onboarding_goals) && prof.onboarding_goals.length > 0)));
      const { location, equip } = await lieuP;
      if (!derniere()) return;
      {
        const debutHier = new Date(todayYmd() + "T00:00:00");
        debutHier.setDate(debutHier.getDate() - 1);
        void seriesRecentes(user.id, debutHier).then((r) => { if (derniere()) setRecentes(r); });
      }
      setNiveau(prof?.onboarding_level ?? null);
  
      if (!aRepondu) {
        // Vraiment rien à lire (onboarding pas fait) → héros de mise en route.
        /* Un programme commencé sans questionnaire se montre quand même. */
        const lp = await parcoursP;
        if (!derniere()) return;
        if (lp !== undefined) setParcoursLecture(lp);
        if (lp?.enCours) {
          try { setSemaine(await semaineP); } catch { setSemaine(null); }
        } else {
          setSemaine(null);
        }
        setBesoinSetup(true);
        setPret(true);
        return;
      }
      /* Lieu OPTIONNEL : tant que la synchro cross-device n'a pas eu lieu, le
         localStorage de cet appareil peut être vide. On retombe sur le poids
         du corps et la personne affine son lieu via « Organiser ». */
      const situationsLues = await situationsP;
      const reglagesLus = await reglagesP;
      const lieuSituation = situationsLues ? lieuDuJour(situationsLues, todayYmd()) : null;
      const reglages: GenInput = {
        ctx: lieuSituation ?? ctxFromLieu(location, equip),
        sessions: prof!.onboarding_sessions_week ?? 3,
        goals: ((prof!.onboarding_goals as string[] | null) ?? []).map((g) => goalLabels[g] ?? g),
        level: prof!.onboarding_level,
        variant: readVariant(user.id),
        seed: user.id,
        ...(reglagesLus?.rotation === "garder" ? { rotation: "garder" as const } : {}),
      };
      try {
        /* ⚠️ LIRE N'ÉCRIT PLUS RIEN (V5). Une semaine sans ligne est une
           semaine sans rien de prévu, et c'est une réponse valide. */
        const lue = await semaineP;
        if (!derniere()) return;
        setSemaine(lue);
        setGen(reglages);
        setSituations(situationsLues);
        setBesoinSetup(false);
      } catch (e) {
        console.error("Planning load error", e);
      }
      {
        /* LES PROGRAMMES · publié avant le cycle : une panne du cycle ne
           doit pas cacher le programme en cours. */
        const lp = await parcoursP;
        if (!derniere()) return;
        if (lp !== undefined) setParcoursLecture(lp);
      }
  
      /* ⚠️ LE PROGRAMME NE NAÎT QUE LÀ OÙ ON L'AUTORISE (V7A). Il se crée
         normalement à la sortie du questionnaire, là où la personne vient
         de donner ses réponses. Ici c'est le REPLI, pour les comptes qui
         ont répondu avant que le questionnaire ne sache le faire, et il
         n'est armé que sur Entraînement. L'accueil, lui, lit. */
      /* ⚠️ Tour 41 · TOUTE CETTE LECTURE CONVERGE VERS UN SEUL « JE NE SAIS
         PAS ». Une panne, où qu'elle survienne (programme, adaptation,
         occurrences, résolution, modèle), garde l'ensemble déjà affiché et
         le dit (« Programme non relu · Réessayer »), y compris au premier
         chargement. Seule la dernière lecture publie. Un autre programme,
         lui, ne garde rien de l'ancien. */
      let actifLu: ProgrammeEtCycle | null | undefined;
      let coucheLue: Adaptation | null = null;
      const indisponibleEtGarder = () => {
        if (!derniere()) return;
        const memeProgramme = actifLu === undefined
          || (!!actifLu && programmeAfficheRef.current === actifLu.programme.id);
        setIndisponible(true);
        if (!memeProgramme) {
          setProgramme(actifLu ?? null);
          programmeAfficheRef.current = actifLu?.programme.id ?? null;
          setAdaptation(coucheLue);
          setEtape(null);
          setModele(null);
          setReservation(null);
          setProjection(null);
        }
        setPret(true);
      };
      try {
        /* ⚠️ LE PROGRAMME NE NAÎT QUE LÀ OÙ ON L'AUTORISE (V7A). Il se crée
           normalement à la sortie du questionnaire, là où la personne vient
           de donner ses réponses. Ici c'est le REPLI, pour les comptes qui
           ont répondu avant que le questionnaire ne sache le faire, et il
           n'est armé que sur Entraînement. L'accueil, lui, lit. */
        const actif = actifP ? await actifP : await getOrCreateProgramme(user.id);
        actifLu = actif;
        /* ⚠️ V8 · L'ADAPTATION SE LIT AVANT L'ÉTAPE, PARCE QU'ELLE DÉCIDE
           DE L'ÉTAPE. Une requête, et seulement s'il y a un programme :
           sans programme il n'y a pas de cycle à adapter. Elle est
           rattachée au programme ACTIF, donc une nouvelle version du
           programme cesse d'être adaptée d'elle-même, sans écriture. */
        /* La résolution ne dépend pas de l'adaptation : les deux partent
           ensemble, et c'est l'étape suivante qui les attend toutes les deux. */
        const projP = enAvance(resolutionDuProgramme(user.id, actif, todayYmd()));
        const couche = actif ? await adaptationDuJour(user.id, actif.programme.id, todayYmd()) : null;
        coucheLue = couche;
        /* R9a · AVEC UN CALENDRIER CHOISI, LA SÉANCE PROPOSÉE VIENT DE LA
           RÉSOLUTION PARTAGÉE (décision 21) : la tête de la suite hors
           réservations futures. Sans calendrier choisi, la suite brute fait
           foi, et elle ne se lit QUE dans ce cas (tour 41). */
        const proj = await projP;
        const choix = choixSuite(proj);
        /* ⚠️ Tour 40 · RÉSOLUTION INDISPONIBLE : jamais la suite brute à sa
           place, ce serait annoncer autre chose que le calendrier. */
        if (choix.genre === "indisponible") { indisponibleEtGarder(); return; }
        const suivante = choix.genre === "historique"
          ? (actif ? await etapeSuivanteDe(user.id, actif, (e) => etapeMasquee(e.id, couche)) : null)
          : choix.proposee ? { ...choix.proposee.etape, rang: choix.proposee.rang } : null;
        /* ⚠️ R2 · tour 22 · L'ÉTAPE ET SON MODÈLE SE PUBLIENT ENSEMBLE.
           Publier l'étape avant d'avoir lu son modèle laissait l'écran,
           le temps d'une requête, avec l'étape B et le modèle de A. */
        const ctxModele = contexteDe(reglages);
        /* Le modèle, la variété et la réservation ne dépendent que de
           l'étape : ils se lisent en même temps. */
        const [lu, varieteLue, resa] = suivante
          ? await Promise.all([
              modeleDeLEtape({ id: suivante.id, nom: suivante.nom }, ctxModele),
              varieteP,
              actif ? reservationDeLOccurrence(user.id, actif.programme.id, suivante.rang) : Promise.resolve(null),
            ])
          : [null, null, null];
        /* R7 · le réglage de variété décide des complémentaires : illisible,
           on ne publie pas un contenu que l'écriture ne reprendrait pas. */
        const variete = suivante ? varieteLue : null;
        if (suivante && !variete) { indisponibleEtGarder(); return; }
        /* ⚠️ R9a · tour 43 · `modeleDeLEtape` rend `null` quand il ne sait
           pas (panne, modèle sans lignes) ; l'absence de modèle, elle, rend
           la composition. Une étape sans modèle lisible n'est donc pas
           publiable : on garde ce qui est affiché et on le dit. */
        if (suivante && !lu) { indisponibleEtGarder(); return; }
        /* ⚠️ ET ON DEMANDE À LA BASE SI CETTE ÉTAPE A DÉJÀ UN JOUR.
           C'est la réparation du défaut du 2026-09-06 : une étape réservée
           pour mardi ne doit pas être reproposée « quand tu veux ». On la
           cherche en base, jamais dans la semaine chargée.
           R6 · LA RÉSERVATION DE CETTE OCCURRENCE-LÀ, pas de l'étape en
           général : une occurrence = une ligne (`uniq_occurrence`). */
        if (!derniere()) return;
        setIndisponible(false);
        setProjection(proj);
        setProgramme(actif);
        programmeAfficheRef.current = actif?.programme.id ?? null;
        setAdaptation(couche);
        setEtape(suivante);
        setModele(suivante && lu && variete
          ? modeleDeLOccurrence(lu, suivante, ctxModele, variete, actif?.cycle.length ?? 1)
          : null);
        setReservation(resa);
      } catch (e) {
        console.error("Programme load error", e);
        indisponibleEtGarder();
        return;
      }
      if (derniere()) setPret(true);
    } finally {
      if (derniere()) enLectureRef.current = false;
    }
  }, [user, creerProgramme]);

  useEffect(() => { void charger(); }, [charger]);

  /* Se remet d'accord avec la base dès que quelqu'un d'autre a écrit :
     une fin de séance, l'orbe, « Organiser », un changement de lieu. */
  useEffect(() => {
    const handler = () => { void charger(); };
    window.addEventListener(EVT_JOURNEE, handler);
    window.addEventListener("lieu-updated", handler);
    return () => {
      window.removeEventListener(EVT_JOURNEE, handler);
      window.removeEventListener("lieu-updated", handler);
    };
  }, [charger]);

  const parJour = useMemo(() => parDate(semaine), [semaine]);
  /* Revue finale (P2) · une réservation EN CONFLIT aujourd'hui (absence,
     jour retiré, adaptation qui la masque) ne se propose pas d'elle-même
     sur l'accueil : « Ma semaine » dit la même chose, et c'est là qu'on
     choisit explicitement de la faire quand même. */
  const resolutionAffichee = projection && projection.userId === (user?.id ?? null) ? projection : null;
  const enConflit = useMemo(() => new Set((resolutionAffichee?.resolution?.jours ?? [])
    .filter((j) => j.date === today && j.reservee && !!j.conflit)
    .map((j) => `${resolutionAffichee?.programmeId}|${j.rang}`)), [resolutionAffichee, today]);
  const intentionsDuJour = useMemo(
    () => (parJour[today] ?? []).filter((d) => !(d.etapeId && enConflit.has(`${d.programmeId}|${d.rang}`))),
    [parJour, today, enConflit],
  );
  const jour = principale(intentionsDuJour);
  const relaisDuJour = resolutionAffichee?.resolution?.relais.find((r) => r.date === today) ?? null;
  const lancerRelais = useCallback(() => {
    if (!relaisDuJour) return;
    void seanceDuRelais(relaisDuJour).then((w) => { if (w) launchWorkout(w); });
  }, [relaisDuJour, launchWorkout]);
  const extras = useMemo(() => supplements(intentionsDuJour), [intentionsDuJour]);

  /* L'INSTANCE de l'étape : la PROJECTION de son modèle (R2). Rien n'est
     écrit tant que la séance n'est pas faite ou datée ; la copie se fige
     au lancement et voyage avec lui. */
  const modeleDeLEtapeAffichee = etape && modele && modele.etapeId === etape.id && modele.rang === etape.rang ? modele : null;
  const instance = useMemo(
    () => (modeleDeLEtapeAffichee ? projeterPrescription(modeleDeLEtapeAffichee.lignes) : []),
    [modeleDeLEtapeAffichee],
  );

  /* ⚠️ « AUCUNE ÉTAPE COMPATIBLE » N'EST PAS « PAS DE PROGRAMME ». Les
     deux rendent `etape = null`, et l'écran ne dit pas du tout la même
     chose : sans programme, la journée est libre ; avec un programme
     entièrement masqué, c'est l'adaptation qui bloque, et il faut le
     dire au lieu d'écrire « rien de prévu » comme si personne n'avait
     rien décidé. */
  const adaptationBloque =
    !!adaptation && !!programme && programme.cycle.length > 0
    && etapesCompatibles(programme.cycle, adaptation).length === 0;

  const etatBase = etatJournee({ pret, besoinSetup, jour, etape, adaptationBloque, indisponible });

  /* ── LES PROGRAMMES (GO du 2026-11-01) ──
     ⚠️ TANT QU'UN PROGRAMME EST EN COURS, LE CYCLE EST EN PAUSE. Le héros
     montre le prochain créneau du programme ; une séance du programme
     faite aujourd'hui donne l'état « fait » ; les séances posées
     aujourd'hui hors du programme passent « en plus ». Le cycle, lui, ne
     bouge pas d'une ligne : il reprendra au même endroit. */
  const enCours = parcoursLecture?.enCours ?? null;
  const calParcours = useMemo(
    () => (enCours ? calendrierParcours(enCours.def, faitsDuParcours(enCours), today) : null),
    [enCours, today],
  );
  const prochainParcours = calParcours?.prochain ?? null;
  const faitParcoursDuJour = enCours?.faits.find((f) => f.date === today) ?? null;
  const jourParcoursFait = faitParcoursDuJour
    ? (parJour[today] ?? []).find((d) => d.id === faitParcoursDuJour.id) ?? null
    : null;
  const etat: EtatJournee = !enCours || etatBase === "loading" ? etatBase
    : jourParcoursFait ? "done"
    : prochainParcours ? "parcours" : etatBase;
  const jourAffiche = enCours ? jourParcoursFait : jour;
  const extrasAffiches = useMemo(
    () => (enCours ? intentionsDuJour.filter((d) => d.id !== jourParcoursFait?.id) : extras),
    [enCours, intentionsDuJour, jourParcoursFait, extras],
  );
  const seanceParcoursId = prochainParcours?.genre === "seance" ? prochainParcours.seance : null;
  /* Les exercices de la prochaine séance du programme, à part. */
  useEffect(() => {
    if (!seanceParcoursId) return;
    let vivant = true;
    void import("@/lib/exercicesCatalogue").then((m) => {
      if (vivant) setExosParcours({ id: seanceParcoursId, liste: m.exerciseData[seanceParcoursId] ?? [] });
    });
    return () => { vivant = false; };
  }, [seanceParcoursId]);
  const listeParcours = seanceParcoursId && exosParcours?.id === seanceParcoursId ? exosParcours.liste : null;
  const etatParcours = useMemo<EtatParcours | null>(() => {
    if (!enCours || !calParcours) return null;
    const p = calParcours.prochain;
    return {
      lu: enCours,
      cal: calParcours,
      prochain: p,
      pastille: `${enCours.def.titre} · semaine ${p?.semaine ?? enCours.def.semaines}`,
      rang: p ? rangDit(p.rang, calParcours.total) : null,
      titre: p ? titreCreneau(p) : enCours.def.titre,
      quand: p ? quandDit(p.date, today) : null,
      venueDe: p?.venueDe ? `venue de ${nomDuJour(p.venueDe)}` : null,
      semaine: semaineDuCalendrier(calParcours, today),
      seance: p?.seance ? SEANCES[p.seance] ?? null : null,
    };
  }, [enCours, calParcours, today]);

  /* R9a · la projection ne parle de la prochaine séance que si c'est la
     MÊME occurrence que celle du héros (même rang). */
  const prochaine = projection && user && projection.userId === user.id
    && projection.programmeId === (programme?.programme.id ?? null)
    ? projection.resolution?.jours.find((j) => !j.reservee && !!etape && j.rang === etape.rang) ?? null
    : null;

  /* Ce qu'il faut pour composer une semaine QUI SAIT D'OÙ ELLE VIENT :
     le cycle avec ses identifiants, et les étapes que l'adaptation
     masque. Le masquage se fait donc par identifiant partout, jusque
     dans le générateur de semaine. */
  const cycleSemaine = useMemo<CycleSemaine | null>(
    () => (programme
      ? {
        programmeId: programme.programme.id,
        etapes: programme.cycle.map((e) => ({ id: e.id, nom: e.nom })),
        masquees: idsMasques(programme.cycle, adaptation),
      }
      : null),
    [programme, adaptation],
  );

  /* Prochaine séance de la semaine (états repos et libre) */
  const nextLabel = useMemo(() => {
    if (!semaine) return null;
    const demain = prochainsJours(2)[1];
    for (const date of semaineDates) {
      if (date <= today) continue;
      /* La prochaine séance À FAIRE de la journée, pas la première ligne :
         une journée peut porter une séance déjà faite et un extra prévu. */
      const suivante = seancesDuJour(parJour[date]).find((x) => x.status !== "done");
      if (suivante) {
        const when = date === demain ? "demain" : DAY_FULL[weekdayIndex(date)];
        return `${dayTitle(suivante)} · ${when}`;
      }
    }
    return null;
  }, [semaine, parJour, semaineDates, today]);

  /* Durée / kcal de la séance faite aujourd'hui (une seule petite requête) */
  useEffect(() => {
    if (etat !== "done" || !user) return;
    let annule = false;
    (async () => {
      const supabase = createClient();
      const debutDuJour = new Date(today + "T00:00:00").toISOString();
      const { data } = await supabase
        .from("workout_sessions")
        .select("duration_minutes, elapsed_seconds, calories_burned")
        .eq("user_id", user.id)
        .gte("started_at", debutDuJour)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!annule && data) {
        setDoneStats({
          minutes: data.elapsed_seconds ? Math.max(1, Math.round(data.elapsed_seconds / 60)) : (data.duration_minutes ?? 0),
          kcal: data.calories_burned ?? 0,
        });
      }
    })();
    return () => { annule = true; };
  }, [etat, user, today]);

  /* R6 · tours 15 et 16 · UN GESTE SUR L'ÉTAPE AFFICHÉE SE FAIT SUR UN
     CONTEXTE RELU, JAMAIS SUR CE QUE L'ÉCRAN GARDAIT. Le contexte entier
     (programme, occurrence, étape, adaptation tracée, étapes masquées) est
     relu en mode STRICT : une adaptation illisible n'est pas une
     adaptation absente. Différent de l'affiché → refus, l'écran se relit. */
  /* R2 · tour 22 · LA PRESCRIPTION FAIT PARTIE DU CONTEXTE VÉRIFIÉ. Sans
     modèle de CETTE étape (pas encore lu, illisible, ou celui d'une autre),
     il n'y a pas de contexte affiché, donc aucun geste. */
  type ContexteHook = ContexteEtape & {
    occ: EtapeOccurrence; adaptationLue: Adaptation | null;
    prescription: string; modele: ModeleDeLOccurrence;
    /* R4 · les cibles acceptées encore ouvertes, relues avec le contexte.
       Une lecture ratée n'en recopie aucune : elles restent ouvertes, donc
       rien n'est perdu. */
    cibles?: CibleOuverte[];
  };
  const contexteAffiche = useMemo<ContexteHook | null>(() => (
    etape && programme && modeleDeLEtapeAffichee ? {
      programmeId: programme.programme.id,
      etapeId: etape.id, rang: etape.rang, nom: etape.nom,
      adaptationId: adaptation?.id ?? null,
      masquees: idsMasques(programme.cycle, adaptation),
      prescription: empreinteModele(modeleDeLEtapeAffichee),
      occ: etape, adaptationLue: adaptation, modele: modeleDeLEtapeAffichee,
    } : null
  ), [etape, programme, adaptation, modeleDeLEtapeAffichee]);

  const relireContexte = useCallback(async (): Promise<ContexteHook | null> => {
    if (!user || !programme) return null;
    const actif = await lireProgrammeActif(user.id);
    if (!actif || actif.programme.id !== programme.programme.id) return null;
    const couche = await adaptationDuJour(user.id, actif.programme.id, todayYmd(), "stricte");
    const brute = await etapeSuivanteDe(user.id, actif, (e) => etapeMasquee(e.id, couche));
    /* R9a · la MÊME résolution que l'affichage, relue stricte. */
    const choix = choixSuite(await resolutionDuProgramme(user.id, actif, todayYmd()));
    if (choix.genre === "indisponible") throw new Error("resolution_illisible");
    const occ = choix.genre === "historique"
      ? brute
      : choix.proposee ? { ...choix.proposee.etape, rang: choix.proposee.rang } : null;
    if (!occ || !gen) return null;
    /* Le modèle de l'étape RELUE, pour le lieu des réglages : une lecture
       ratée est un refus (« illisible »), jamais une composition. */
    const ctx = contexteDe(gen);
    const lu = await modeleDeLEtape({ id: occ.id, nom: occ.nom }, ctx);
    if (!lu) throw new Error("modele_illisible");
    const variete = await lireVariete(user.id);
    if (!variete) throw new Error("variete_illisible");
    const frais: ModeleDeLOccurrence = modeleDeLOccurrence(lu, occ, ctx, variete, actif.cycle.length);
    const cibles = (await ciblesOuvertes(user.id, actif.programme.id, occ.id)) ?? [];
    return {
      cibles,
      programmeId: actif.programme.id,
      etapeId: occ.id, rang: occ.rang, nom: occ.nom,
      adaptationId: couche?.id ?? null,
      masquees: idsMasques(actif.cycle, couche),
      prescription: empreinteModele(frais),
      occ, adaptationLue: couche, modele: frais,
    };
  }, [user, programme, gen]);

  /* Refusé : on le dit, et on relit pour que l'écran montre la vraie suite. */
  const refuser = useCallback((raison: "illisible" | "changee") => {
    console.warn("[journee] étape non vérifiée :", raison);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(EVT_JOURNEE));
  }, []);

  /* R8 · CE QUE LE BOUTON LANCERAIT, VU PAR L'ESTIMATION. La même
     résolution que `lancer`, donc l'aperçu de la version courte porte sur
     la séance qui partira, et pas sur une voisine. */
  const aLancer = useMemo(() => {
    /* Le programme : sa prochaine séance (un test n'a rien à estimer). */
    if (etat === "parcours") {
      return etatParcours?.seance && listeParcours?.length
        ? { titre: etatParcours.seance.titre, exercices: listeParcours }
        : null;
    }
    if (etat !== "seance" && etat !== "etape") return null;
    const quoi = lancementDuJour({ jour, reservation, etape, instancePrete: instance.length > 0 });
    if (!quoi) return null;
    if (quoi.genre === "intention") {
      return hasSeance(quoi.intention)
        ? { titre: dayTitle(quoi.intention), exercices: quoi.intention.exerciseList }
        : null;
    }
    return etape && instance.length > 0 ? { titre: etape.nom, exercices: instance } : null;
  }, [etat, jour, reservation, etape, instance, etatParcours, listeParcours]);

  const lancerIntention = useCallback((d: PlanningDay, options?: { repetition?: boolean; allegerZone?: Zone; courte?: number }) => {
    if (!hasSeance(d)) return;
    const titre = dayTitle(d);
    /* R8 · la version courte se calcule ICI, sur la liste qu'on lance, avec
       la même règle que l'aperçu. Elle ne déclare la séance prévue comme
       cible que si elle en garde le rôle : sinon elle se fait en plus et la
       séance prévue reste à faire (décision 45). */
    /* Lot 2 · les situations du jour d'abord (gêne, énergie), puis la durée :
       « moins de temps » passe par la même règle que la version courte. */
    const sit = appliquerSituations(d.exerciseList, situationsRef.current ?? [], todayYmd(), d.etapeId ?? null, ACCES_EXO, genRef.current?.ctx);
    const base = sit.liste;
    const minutesVoulues = options?.courte ?? (sit.minutes && !options?.repetition && sit.minutes < dureeIntention(d) ? sit.minutes : null);
    const courte = minutesVoulues ? raccourcir(base.map(itemDExercice), minutesVoulues) : null;
    const compte = !courte || courte.compte;
    launchWorkout({
      sessionId: `planning-${d.id ?? d.date}`,
      title: titre,
      duration: courte?.minutes ?? dureeIntention(d),
      difficulty: d.difficulty,
      category: d.type,
      /* ⚠️ LA PHOTO SE RÉSOUT PAR LE TITRE, PAS PAR LA CATÉGORIE. Le
         `type` d'une intention est un libellé de planning (« Force »,
         « HIIT »), pas une catégorie de séance : le passer à `resolveArt`
         le ferait chercher une famille qui n'existe pas. Le titre suffit,
         et c'est déjà lui qui décide de la photo du héros. */
      heroImage: heroImageForSeance({ title: `${titre} ${d.type}` }),
      /* R7 · « Version plus légère » : moins de séries là où ça vient de
         travailler, mêmes exercices, même séance. */
      exerciseList: courte ? exercicesCourts(base, courte)
        : options?.allegerZone ? allegerExercices(base, options.allegerZone) : base,
      /* Sans identité, rien à refermer : une ligne sans `id` ne peut pas
         être marquée, et la marquer par sa date créditerait aussi le
         supplément du même jour (V6b).

         ⚠️ ET UNE RÉPÉTITION NE DÉCLARE AUCUNE CIBLE, C'EST CE QUI LA
         REND INOFFENSIVE. Refaire une séance déjà terminée en la visant
         par son `id` rejouerait la fermeture (`finSeance`) sur elle : le fait
         d'origine verrait sa `date` et son `consommee_le` réécrits à
         l'instant de la répétition. Sans cible, la fin de séance n'écrit
         rien dans les intentions et le journal enregistre la séance pour
         ce qu'elle est, un supplément hors programme. */
      cible: !options?.repetition && compte && d.id ? { genre: "intention", intentionId: d.id } : undefined,
    });
  }, [launchWorkout]);

  /* ⚠️ L'ÉTAT `done` NE PASSE PAS PAR `lancementDuJour`, ET C'EST LE
     CŒUR DU CORRECTIF. Cette résolution-là répond à « qu'est-ce qui
     vient ensuite » ; « Refaire la séance » demande l'inverse. Le bouton
     promettait donc une action et en exécutait une autre. */
  const refaire = useCallback(() => {
    const quoi = repetitionDuJour(jourAffiche);
    if (quoi) lancerIntention(quoi, { repetition: true });
  }, [jourAffiche, lancerIntention]);

  /* LES PROGRAMMES · lance la séance du prochain créneau, avec sa cible :
     la fin de séance écrira le fait, porté par le programme et son
     créneau, et ne refermera aucune étape du cycle. */
  const lancerParcours = useCallback(() => {
    const p = prochainParcours;
    if (!enCours || !p || p.genre !== "seance" || !p.seance) return;
    const id = p.seance;
    const s = SEANCES[id];
    if (!s) return;
    const partir = (exos: Exercise[]) => {
      if (!exos.length) return;
      launchWorkout({
        sessionId: id,
        title: s.titre,
        duration: s.minutes,
        difficulty: s.difficulte,
        category: s.categorie,
        heroImage: heroImageForSeance({ title: s.titre, category: s.categorie }),
        exerciseList: exos,
        cible: {
          genre: "parcours",
          parcoursId: enCours.id,
          rang: p.rang,
          seanceId: id,
          type: PLANNING_TYPE_BY_CATEGORY[s.categorie] ?? "Force",
          title: s.titre,
          difficulty: s.difficulte,
          location: gen?.ctx ?? null,
          exerciseList: exos,
        },
      });
    };
    if (listeParcours) partir(listeParcours);
    else void import("@/lib/exercicesCatalogue").then((m) => partir(m.exerciseData[id] ?? []));
  }, [enCours, prochainParcours, listeParcours, launchWorkout, gen]);

  const lancer = useCallback((allegerZone: Zone | null, courteMin: number | null = null) => {
    /* Un programme en cours : le cycle est en pause, on lance son créneau. */
    if (enCours) { lancerParcours(); return; }
    /* ⚠️ LA DÉCISION EST UNE FONCTION PURE, ET ELLE VIT DANS `journee.ts`.
       Elle porte l'ordre qui compte : la séance datée aujourd'hui, puis
       la RÉSERVATION de l'étape où qu'elle soit posée, puis l'étape libre
       et elle seule. Décider dimanche de faire l'étape réservée mardi est
       légitime ; c'est cette ligne-là qu'on termine, jamais une seconde. */
    const quoi = lancementDuJour({ jour, reservation, etape, instancePrete: instance.length > 0 });
    if (quoi?.genre === "intention") {
      lancerIntention(quoi.intention, courteMin ? { courte: courteMin } : allegerZone ? { allegerZone } : undefined);
      return;
    }
    /* Lancer une étape du cycle : on matérialise son instance À CET
       INSTANT, en mémoire, et on n'écrit RIEN. Si la séance n'est pas
       terminée, il n'en reste aucune trace. */
    if (!quoi || !programme) return;
    const difficulte = levelToDifficulty(gen?.level ?? null);
    /* ⚠️ UNE ÉTAPE LIBRE FERMERA UNE OCCURRENCE À LA FIN : on vérifie
       qu'elle est toujours la suite avant de la lancer (tour 15). */
    if (!contexteAffiche) return;
    void avecEtapeVerifiee(contexteAffiche, relireContexte, (c) => {
      /* La liste ET la prescription viennent du modèle RELU (tour 22). */
      /* R4 · les cibles acceptées se recopient dans la prescription figée. */
      const brutes = appliquerCibles(c.modele.lignes, c.cibles ?? [], c.rang)
        .slice().sort((a, b) => a.emplacement - b.emplacement);
      /* Lot 2 · les situations du jour, sur la prescription elle-même : les
         lignes gardées gardent leur emplacement, le journal les relie. */
      const sit = appliquerSituations(brutes, situationsRef.current ?? [], todayYmd(), c.etapeId, ACCES_LIGNE, genRef.current?.ctx);
      const pleines = sit.liste;
      const minutesSituation = sit.minutes && sit.minutes < estimerMinutes(projeterPrescription(pleines).map(itemDExercice)) ? sit.minutes : null;
      /* Lot 3 · la durée visée : une séance du programme plus longue se
         raccourcit avec la même règle, sans toucher au programme. */
      const estimee = estimerMinutes(projeterPrescription(pleines).map(itemDExercice));
      const minutesCible = dureeCibleRef.current && dureeCibleRef.current < estimee ? dureeCibleRef.current : null;
      const minutesCourtes = courteMin ?? minutesSituation ?? minutesCible;
      /* R8 · la version courte, calculée sur la liste RELUE avec la règle
         de l'aperçu. Les emplacements gardés restent les leurs : le
         journal les relie toujours à leur ligne. */
      const courte = minutesCourtes ? raccourcir(projeterPrescription(pleines).map(itemDExercice), minutesCourtes) : null;
      const lignesFigees = courte ? lignesCourtes(pleines, courte)
        : allegerZone ? allegerPourZone(pleines, allegerZone) : pleines;
      const liste = projeterPrescription(lignesFigees);
      /* ⚠️ UNE VERSION COURTE QUI PERD LE RÔLE NE FERME RIEN (décision 45).
         Sans cible, la fin de séance n'écrit aucune occurrence : l'étape
         reste la suivante, et la séance est enregistrée pour ce qu'elle
         est. */
      if (courte && !courte.compte) {
        launchWorkout({
          sessionId: `courte-${c.etapeId}`,
          title: c.nom,
          duration: courte.minutes,
          difficulty: difficulte,
          category: "Force",
          heroImage: heroImageForSeance({ title: c.nom }),
          exerciseList: liste,
        });
        return;
      }
      launchWorkout({
      sessionId: `etape-${c.etapeId}`,
      title: c.nom,
      duration: courte?.minutes ?? (c.occ.dureeMin ?? estimerMinutes(liste.map(itemDExercice))),
      difficulty: difficulte,
      category: "Force",
      heroImage: heroImageForSeance({ title: c.nom }),
      exerciseList: liste,
      cible: {
        genre: "etape",
        programmeId: c.programmeId,
        etapeId: c.etapeId,
        /* R6 · l'occurrence est FIGÉE au lancement (décision 22) : la fin
           de séance ferme celle-ci, même si une autre a été fermée
           entre-temps. */
        rang: c.rang,
        adaptationId: c.adaptationId,
        type: "Force",
        title: c.nom,
        difficulty: difficulte,
        location: gen?.ctx ?? null,
        exerciseList: liste,
        /* R2 · la prescription FIGÉE à cet instant : la fin de séance (et
           son rejeu depuis l'attente locale) l'écrit telle quelle. */
        prescription: lignesFigees.map((l) => ({ ...l })),
        modeleId: c.modele.modeleId,
      },
      });
    }).then((v) => { if (!v.ok) refuser(v.raison); });
  }, [jour, reservation, lancerIntention, etape, instance, programme, gen, launchWorkout, contexteAffiche, relireContexte, refuser, enCours, lancerParcours]);

  const lancerAujourdhui = useCallback(() => lancer(null), [lancer]);
  const lancerCourt = useCallback((minutes: number) => lancer(null, minutes), [lancer]);


  /* R7 · « TON DOS A TRAVAILLÉ HIER » (décision 36). Un fait, calculé sur
     la séance que le bouton lancerait VRAIMENT (la même résolution que
     `lancer`), contre les séries faites hier et aujourd'hui. Seulement
     quand le héros propose une séance à faire. */
  const recouvre = useMemo(() => {
    if (!recentes || (etat !== "seance" && etat !== "etape")) return null;
    /* Lot 3 · « ne dit rien » : la règle coupe le signal. */
    if (regl && !regl.prevenir) return null;
    const quoi = lancementDuJour({ jour, reservation, etape, instancePrete: instance.length > 0 });
    if (!quoi) return null;
    const liste = quoi.genre === "intention" ? quoi.intention.exerciseList : instance;
    const hier = new Date(today + "T00:00:00");
    hier.setDate(hier.getDate() - 1);
    const p = (n: number) => String(n).padStart(2, "0");
    const hierYmd = `${hier.getFullYear()}-${p(hier.getMonth() + 1)}-${p(hier.getDate())}`;
    return recouvrement(fonctionsDe(liste), recentes, today, hierYmd);
  }, [recentes, etat, jour, reservation, etape, instance, today, regl]);
  const lancerAllege = useCallback(() => { if (recouvre) lancer(recouvre.zone); }, [recouvre, lancer]);

  /* ⚠️ LE SEUL ENDROIT DU PRODUIT QUI DATE UNE ÉTAPE, ET DONC LE SEUL
     QUI CRÉE UNE INTENTION PORTANT SON LIEN VERS LE PROGRAMME. Sans ce
     lien, « Lui donner un jour » écrivait une séance ordinaire : on la
     faisait, elle passait « faite », et le cycle n'avançait pas — le
     héros reproposait la même étape le lendemain, indéfiniment. La
     consommation vient de l'INTENTION du geste, jamais du titre. */
  const daterEtape = useCallback(async (date: string): Promise<boolean> => {
    if (!user || !programme) return false;
    /* ⚠️ UNE SEULE RÉSERVATION PAR ÉTAPE, ET C'EST LA BASE QUI L'IMPOSE
       (`uniq_intention_par_etape`, V6). Redonner un jour à une étape déjà
       datée est donc un DÉPLACEMENT, pas un second ajout : sans ça, la
       base refuserait l'écriture et le geste échouerait sans rien dire.

       ⚠️ ET ON LA CHERCHE EN BASE, PAS DANS LA SEMAINE CHARGÉE. Depuis
       que le sélecteur propose quinze jours, la réservation peut vivre
       hors de la semaine courante, donc hors de tout ce que cet écran a
       lu : la chercher là aurait rendu le défaut intermittent, ce qui
       est pire qu'un défaut franc. */
    if (!contexteAffiche) return false;
    let v;
    try {
      /* ⚠️ L'ÉTAPE AFFICHÉE PEUT ÊTRE UN AFFICHAGE CONSERVÉ (tour 15) :
         on relit la suite avant d'écrire, et on refuse si on ne sait pas.
         Chercher la réservation ne remplace pas lire les occurrences. */
      v = await avecEtapeVerifiee(contexteAffiche, relireContexte, async (c) => {
      /* La lecture est DANS le `try` : elle interroge la base comme
         l'écriture, donc elle échoue de la même façon. */
      const dejaPosee = await reservationDeLOccurrence(user.id, c.programmeId, c.rang);
      /* R2 · UNE OCCURRENCE NEUVE S'ÉCRIT AVEC SA PRESCRIPTION, en une
         transaction. Rejouée, elle rend celle qui existe sans recalculer
         ses lignes. */
      if (!dejaPosee) {
        const r = await ecrireOccurrence({
          programme_id: c.programmeId,
          etape_consommee_id: c.etapeId,
          programme_seance_id: c.etapeId,
          rang: c.rang,
          statut: "prevue",
          date,
          type: "Force",
          title: c.nom,
          difficulty: levelToDifficulty(gen?.level ?? null),
          location: gen?.ctx ?? null,
          origine: "utilisateur",
          adaptation_id: c.adaptationId ?? null,
          consommee_le: null,
          lancement_id: null,
        }, c.modele.modeleId, appliquerCibles(c.modele.lignes, c.cibles ?? [], c.rang));
        if (r.resultat !== "ok" && r.resultat !== "deja") throw new Error("occurrence non écrite");
        if (r.resultat === "ok") { await appliquerRegleDuJour(user.id, date, r.id); return; }
        /* `deja` : elle existait (écrite ailleurs entre-temps) ; on la déplace. */
        const relue = await reservationDeLOccurrence(user.id, c.programmeId, c.rang);
        if (!relue) throw new Error("occurrence introuvable");
        await saveDay(user.id, deplacerReservation(relue, date), "utilisateur");
        return;
      }
      /* ⚠️ UN DÉPLACEMENT NE CHANGE QUE LA DATE (tour 22). Contenu, lieu,
         difficulté, adaptation et prescription restent ceux de la
         réservation : les reconstruire depuis les réglages du moment
         ferait d'une séance préparée en salle une séance « maison » qui
         garde ses machines. Changer le contenu est un autre geste. */
      await saveDay(user.id, deplacerReservation(dejaPosee, date), "utilisateur");
      });
    } catch (e) {
      console.error("[journee] impossible de dater l'étape :", e);
      return false;
    }
    if (!v.ok) { refuser(v.raison); return false; }
    /* Les deux écrans se remettent d'accord : la semaine gagne une ligne,
       et le héros passe de « quand tu veux » à la journée qui la porte. */
    if (typeof window !== "undefined") window.dispatchEvent(new Event(EVT_JOURNEE));
    return true;
  }, [user, programme, gen, contexteAffiche, relireContexte, refuser]);

  /* « t'attendait mercredi » ne se dit pas d'un jour passé pendant un
     programme : le cycle était en pause. */
  const finParcours = parcoursLecture?.dernierFiniLe ?? null;
  const attendaitLe = prochaine?.attendaitLe && !(finParcours && finParcours >= prochaine.attendaitLe)
    ? prochaine.attendaitLe : null;

  return {
    etat, jour: jourAffiche, extras: extrasAffiches, etape, reservation,
    /* ⚠️ AUCUNE DATE À AFFICHER SI ELLE EST DÉJÀ AUJOURD'HUI : dans ce
       cas l'intention EST celle du jour, donc l'état vaut « seance » et
       le héros ne montre plus l'étape. */
    reserveLe: reservation?.date ? libelleReservation(reservation.date, today) : null,
    projection,
    indisponible,
    /* Le cycle en pause ne prévoit rien pendant un programme. */
    prevuLe: prochaine && !enCours ? libelleJourProjete(prochaine.date, today) : null,
    attendait: attendaitLe && !enCours ? libelleAttente(attendaitLe) : null,
    adaptation,
    adaptationJusquau: adaptation ? libelleJour(adaptation.fin) : null,
    cycleSemaine,
    nbExos: enCours ? (etatParcours?.seance?.exercices ?? 0) : instance.length,
    rythme: enCours ? null : modeleDeLEtapeAffichee?.rythme ?? null, nextLabel, doneStats,
    semaine, setSemaine, gen, programme, besoinSetup, niveau,
    recharger: () => { void charger(); },
    lancerAujourdhui, lancerIntention, refaire, daterEtape,
    relaisDuJour: enCours ? null : relaisDuJour, lancerRelais,
    recouvrement: recouvre ? { phrase: phraseRecouvrement(recouvre), leger: libelleAllege(recouvre.zone) } : null,
    lancerAllege,
    aLancer,
    /* La durée d'une séance du programme est celle de sa carte au
       catalogue (l'estimation de l'app, échauffement compris). */
    dureeMin: etat === "parcours" ? (etatParcours?.seance?.minutes ?? null)
      : aLancer ? estimerMinutes(aLancer.exercices.map(itemDExercice)) : null,
    lancerCourt,
    parcours: etatParcours,
    lectureParcours: parcoursLecture,
    lancerParcours,
    situations,
  };
}
