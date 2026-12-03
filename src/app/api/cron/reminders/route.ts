import { situationDeLigne, type Situation } from "@/lib/situations";
import { debutPush, finPush } from "@/lib/journalPush";
import { enParallele, lireParLots, lireToutesLesPages } from "@/lib/lectureParLots";
/**
 * GET /api/cron/reminders : LE RAPPEL DU SOIR
 *
 * Déclenché par Vercel Cron (voir vercel.json). Deux entrées UTC pointent
 * ici, et la route ne travaille qu'à 19 h heure de Paris : Vercel ne sait
 * planifier qu'en UTC, donc une seule entrée dérivait d'une heure deux fois
 * par an au changement d'heure. L'entrée qui tombe à côté sort en no-op.
 *
 * Cette route ne DÉCIDE rien : elle rassemble les faits, les donne à
 * `rappelsProfil.ts` (qui porte les règles de cadence et de sujet), et
 * exécute. Tout ce qu'on peut relire sans base de données vit là-bas, et
 * les MOTS vivent encore ailleurs, dans `guides.ts`, parce qu'ils changent
 * selon le Guide de la personne.
 *
 * Ce qu'elle garantit, elle :
 *  · un seul push par personne et par soir, le relais passant avant ;
 *  · chaque famille respecte le réglage de l'utilisateur ;
 *  · tout est lu en un nombre FIXE de requêtes, quel que soit le nombre de
 *    comptes (avant : trois requêtes par personne, en série).
 *
 * Sécurité : header « Authorization: Bearer <CRON_SECRET> » (ajouté auto par
 * Vercel quand la variable existe). Fail-closed : sans CRON_SECRET en
 * production, la route refuse tout (401). Une serrure optionnelle n'est pas
 * une serrure.
 */
import { lireCalendriers } from "@/lib/joursEntrainement";
import { calendrierChoisi, decaler, enAbsence, resoudreJournee, seanceARappeler } from "@/lib/projection";
import { entreeResolution, joursOccupes, type FaitsResolution } from "@/lib/projectionBase";
import type { EtatOccurrences } from "@/lib/occurrences";
import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase-admin";
import { parisDateStr, parisHour, shiftDateStr } from "@/lib/dates";
import { preferencesDeLot, PAR_DEFAUT } from "@/lib/notificationPrefs";
import { EXP_BIENVENUE } from "@/lib/aura";
import {
  palierDe,
  rappelPour,
  formuler,
  JOURS_JOURNAL,
  type Envoi,
  type Rappel,
} from "@/lib/rappelsProfil";
import { schemaIntentions } from "@/lib/planning";
import type { GuideRef } from "@/lib/guides";
import { ANNOUNCEMENTS, JOURS_ANNONCE_POUSSABLE, type Announcement } from "@/lib/announcements";

const VAPID_PUBLIC_KEY  = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? "";
const VAPID_SUBJECT     = process.env.VAPID_SUBJECT ?? "mailto:bonjour@vaiiya.fr";

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

/** L'heure du rappel, en heure de Paris. Un seul endroit pour la changer. */
const HEURE_ENVOI = 19;

/** Fenêtre qui définit « cette personne note ses repas ». */
const JOURS_HABITUDE_REPAS = 7;

/** Fenêtre d'observation de l'engagement. */
const JOURS_OBSERVATION = 28;

/**
 * Ce que le relais donne au rappel : les MOTS viennent de `guides.ts`
 * comme pour les huit autres rappels du soir, et ils ne peuvent pas être
 * choisis ici parce qu'on ignore encore quel Guide accompagne chacun (les
 * profils se lisent en parallèle). On rend donc les ingrédients, et la
 * boucle principale les habille avec la bonne voix.
 */
type IngredientsRelais = { maillons: number; url: string };

/**
 * Le rappel du relais, envoyé UNIQUEMENT au moment décisif : le jour
 * où il reste exactement autant de jours que de maillons manquants.
 * Rater ce jour-là, c'est l'affiche qui ne pourra plus être terminée.
 *
 * Rare par construction, c'est ce qui fait qu'il veut dire quelque
 * chose quand il arrive. Il ne part pas à celui qui a franchi la
 * veille : ce n'est pas son tour, la règle le lui interdit.
 */
async function rappelsRelais(
  admin: ReturnType<typeof createAdminClient>,
  today: string,
): Promise<Map<string, IngredientsRelais>> {
  const cibles = new Map<string, IngredientsRelais>();

  const { data: runs } = await admin
    .from("challenge_runs")
    .select("id, conversation_id, target_days, ends_on")
    .eq("statut", "en_cours");

  if (!runs?.length) return cibles;

  for (const run of runs) {
    const [actionsRes, membresRes] = await Promise.all([
      admin.from("challenge_actions").select("jour, user_id").eq("run_id", run.id),
      admin.from("challenge_run_members").select("user_id").eq("run_id", run.id),
    ]);

    const actions = actionsRes.data ?? [];
    const membres = (membresRes.data ?? []).map((m) => m.user_id as string);
    const objectif = run.target_days as number;

    // Jours restants, aujourd'hui compris.
    const fin = new Date((run.ends_on as string) + "T12:00:00Z");
    const jour = new Date(today + "T12:00:00Z");
    const restants = Math.floor((fin.getTime() - jour.getTime()) / 86_400_000) + 1;
    if (restants <= 0) continue;

    /* Le relais co-op (duo ou groupe) : chacun grimpe SES maillons, deux
       par jour au plus, et on n'avance que quand tout le monde a fait le
       maillon en cours. Le jour est décisif pour quelqu'un quand ce qui lui
       reste ne tient plus qu'en jouant AUJOURD'HUI. On ne rappelle jamais
       quelqu'un qui ne PEUT pas jouer (il attend les autres) ni quelqu'un
       qui a déjà joué aujourd'hui : rien ne doit ressembler à un reproche. */
    const faits = (id: string) => actions.filter((a) => a.user_id === id).length;
    for (const uid of membres) {
      const mine = faits(uid);
      const reste = objectif - mine;
      if (reste <= 0) continue;
      if (actions.some((a) => a.user_id === uid && a.jour === today)) continue;
      const autres = membres.filter((m) => m !== uid);
      const bloque = autres.some((m) => faits(m) < mine);
      if (bloque) continue;
      if (Math.ceil(reste / 2) < restants) continue;       // pas encore décisif
      cibles.set(uid, {
        maillons: reste,
        url: run.conversation_id ? `/communaute/${run.conversation_id}` : "/defi",
      });
    }
  }

  return cibles;
}

/**
 * L'annonce de mise à jour à pousser ce soir, s'il y en a une.
 *
 * La source est `ANNOUNCEMENTS`, celle qui alimente déjà la cloche et le
 * récap : pas de second endroit où écrire la même chose. Deux conditions,
 * et les deux comptent :
 *  · l'annonce porte un bloc `push` (donc c'est une GROSSE mise à jour, pas
 *    une correction de bug) ;
 *  · sa date remonte à moins d'une semaine, pour qu'ajouter `push` après
 *    coup sur une vieille annonce ne réveille pas tout le monde.
 */
function annonceDuSoir(today: string): { id: string; push: NonNullable<Announcement["push"]> } | null {
  for (const a of ANNOUNCEMENTS) {
    if (!a.push) continue;
    const age = Math.round(
      (new Date(today + "T12:00:00Z").getTime() - new Date(a.date + "T12:00:00Z").getTime()) / 86_400_000,
    );
    if (age < 0 || age > JOURS_ANNONCE_POUSSABLE) continue;
    return { id: a.id, push: a.push };
  }
  return null;
}

type Portrait = {
  seancesTotal: number;
  seances28: number;
  presences28: number;
  joursDepuisVenue: number | null;
  seanceFaite: boolean;
  repasNotes: boolean;
  noteHabituellement: boolean;
  serie: number;
  seancePrevue: string | null;
  /** R9a · la séance prévue nommée vient d'une réservation du programme :
   *  elle passe par la résolution partagée avant d'être rappelée. */
  seanceProgramme: boolean;
  /** Revue finale (P1) · le programme de la réservation nommée : une
   *  réservation GARDÉE d'une version archivée n'est pas du programme
   *  actif, elle se rappelle pour elle-même. */
  programmeDuJour: string | null;
  /** Les intentions du jour (toutes) : les MÊMES occupations que l'écran
   *  (`lireOccupes`), lues dans la même requête. */
  intentionsDuJour: { etape: string | null; programme: string | null }[];
  jourDeRepos: boolean;
  exp: number | null;
  pseudo: string | null;
  guide: GuideRef;
  envois: Envoi[];
};

/**
 * Le profil, avec le Guide quand la colonne existe.
 *
 * ⚠️ Deux requêtes plutôt qu'une seule, et seulement quand il le faut.
 * `guide_id` n'arrive qu'avec `20260818_guide_id.sql`, une migration qui
 * se colle à la main : tant qu'elle n'est pas passée, demander la colonne
 * fait échouer la requête ENTIÈRE, donc on perdrait aussi le pseudo, et
 * tous les rappels du soir se mettraient à tutoyer un inconnu. On retente
 * donc sans elle, et l'absence de Guide se contente de rendre la voix
 * commune. Le cas normal (colonne présente) ne coûte qu'une requête.
 */
async function lireProfils(admin: ReturnType<typeof createAdminClient>, ids: string[]) {
  const avec = await lireParLots(ids, (lot) => admin.from("profiles").select("id, pseudo, guide_id").in("id", lot).order("id"));
  if (!avec.error) return { data: avec.data, guideLisible: true };

  console.warn("[reminders] guide_id illisible, voix commune :", avec.error.message);
  const sans = await lireParLots(ids, (lot) => admin.from("profiles").select("id, pseudo").in("id", lot).order("id"));
  return { data: sans.data, guideLisible: false };
}

/**
 * Tout le monde en sept requêtes, au lieu de trois PAR PERSONNE en série.
 * Même compromis que /api/admin/stats : on lit large et on agrège en JS,
 * ce qui est le bon choix à quelques dizaines de comptes. Le jour où le
 * nombre de comptes change d'ordre de grandeur, c'est ici qu'il faudra
 * borner les lectures (les séances et les crédits d'EXP en premier, ce
 * sont les deux seules sans filtre de date).
 */
async function portraits(
  admin: ReturnType<typeof createAdminClient>,
  ids: string[],
  today: string,
): Promise<{ carte: Map<string, Portrait>; presenceFiable: boolean; journalFiable: boolean }> {
  const debutHabitude    = shiftDateStr(today, -JOURS_HABITUDE_REPAS);
  const debutObservation = shiftDateStr(today, -JOURS_OBSERVATION);
  const debutJournal     = shiftDateStr(today, -JOURS_JOURNAL);

  const sc = await schemaIntentions(admin as unknown as Parameters<typeof schemaIntentions>[0]);

  const [seancesRes, repasRes, presenceRes, planningRes, expRes, journalRes, profilsRes] =
    await Promise.all([
      lireParLots(ids, (lot) => admin.from("workout_sessions").select("user_id, started_at").in("user_id", lot).order("id")),
      lireParLots(ids, (lot) => admin.from("nutrition_logs").select("user_id, date").in("user_id", lot).gte("date", debutHabitude).order("id")),
      lireParLots(ids, (lot) => admin.from("daily_stats").select("user_id, date, streak").in("user_id", lot).gte("date", debutObservation).order("id")),
      /* ⚠️ `nature` PLUTÔT QUE LE LIBELLÉ `type` : la nature d'une ligne se
         déduisait d'un mot d'AFFICHAGE (« Repos »), donc renommer un badge
         aurait changé qui reçoit un push. La colonne existe depuis V2 et
         elle est renseignée sur toutes les lignes.

         ⚠️ ET LA TABLE COMME LE STATUT SE RÉSOLVENT (V6) : le cron tourne
         côté serveur, donc il ne profite pas du sondage du navigateur.
         S'il gardait l'ancien contrat en dur, la première nuit après le
         renommage serait une nuit sans aucun rappel. */
      lireParLots(ids, (lot) => admin.from(sc.table).select(`user_id, type, title, exercise_list, nature, etape_consommee_id, programme_id, ${sc.colStatut}`).in("user_id", lot).eq("date", today).order("id")),
      lireParLots(ids, (lot) => admin.from("aura_mission_credits").select("user_id, points").in("user_id", lot).order("id")),
      lireParLots(ids, (lot) => admin.from("notification_rappels").select("user_id, jour, cle, variante").in("user_id", lot).gte("jour", debutJournal).order("jour", { ascending: false }).order("id")),
      lireProfils(admin, ids),
    ]);

  const carte = new Map<string, Portrait>();
  for (const id of ids) {
    carte.set(id, {
      seancesTotal: 0, seances28: 0, presences28: 0, joursDepuisVenue: null,
      seanceFaite: false, repasNotes: false, noteHabituellement: false, serie: 0,
      seancePrevue: null, seanceProgramme: false, programmeDuJour: null, intentionsDuJour: [], jourDeRepos: false, exp: null, pseudo: null, guide: null, envois: [],
    });
  }

  const ecart = (jour: string) =>
    Math.round((new Date(today + "T12:00:00Z").getTime() - new Date(jour + "T12:00:00Z").getTime()) / 86_400_000);

  // Les séances sont horodatées (timestamptz) alors que le jour métier est
  // parisien : on convertit chaque horodatage en jour de Paris plutôt que
  // de borner en SQL, ce qui décalerait d'une à deux heures selon la saison
  // et ferait compter une séance de 00 h 30 pour la veille.
  for (const s of seancesRes.data ?? []) {
    const p = carte.get(s.user_id as string);
    if (!p) continue;
    p.seancesTotal += 1;
    const jour = parisDateStr(new Date(s.started_at as string));
    if (jour === today) p.seanceFaite = true;
    if (ecart(jour) < JOURS_OBSERVATION) p.seances28 += 1;
  }

  for (const r of repasRes.data ?? []) {
    const p = carte.get(r.user_id as string);
    if (!p) continue;
    p.noteHabituellement = true;
    if (r.date === today) p.repasNotes = true;
  }

  for (const d of presenceRes.data ?? []) {
    const p = carte.get(d.user_id as string);
    if (!p) continue;
    p.presences28 += 1;
    const jours = ecart(d.date as string);
    if (p.joursDepuisVenue === null || jours < p.joursDepuisVenue) p.joursDepuisVenue = jours;
    if (d.date === today) p.serie = (d.streak as number) ?? 0;
  }

  /* Le `select` est composé (le nom de la colonne de statut varie), donc
     l'inférence du client ne peut rien en dire : on décrit la forme ici. */
  type LigneIntention = {
    user_id: string; type: string | null; title: string | null;
    exercise_list: unknown; nature: string | null;
  } & Record<string, unknown>;
  for (const j of ((planningRes.data ?? []) as unknown as LigneIntention[])) {
    const p = carte.get(j.user_id as string);
    if (!p) continue;
    p.intentionsDuJour.push({
      etape: typeof j.etape_consommee_id === "string" ? j.etape_consommee_id : null,
      programme: typeof j.programme_id === "string" ? j.programme_id : null,
    });
    const type = String(j.type ?? "");
    const exos = Array.isArray(j.exercise_list) ? j.exercise_list.length : 0;

    /* Un repos EXPLICITEMENT posé : la personne a choisi de ne pas
       s'entraîner, on se tait. Depuis V5 c'est le seul repos qui existe,
       les 225 repos que l'ancien moteur posait tout seul ont été
       supprimés : ils faisaient taire le rappel au nom d'un choix que
       personne n'avait fait. */
    if (j.nature === "repos") { p.jourDeRepos = true; continue; }

    const statut = sc.versCode[String(j[sc.colStatut] ?? "")] ?? "planned";
    if (statut === "done") { p.seanceFaite = true; continue; }

    /* ⚠️ SEULE UNE INTENTION ENCORE PRÉVUE SE RAPPELLE. Un jour
       délibérément passé (`skipped`) mettait `seancePrevue` comme les
       autres, donc l'app écrivait « ta séance t'attend » le soir même où
       la personne l'avait écartée. Et une séance sans exercice n'a rien à
       nommer : dans le doute, on se tait. */
    if (statut !== "planned" || exos === 0) continue;

    /* ⚠️ UNE SÉANCE PRÉVUE L'EMPORTE SUR UN REPOS DU MÊME JOUR. Les deux
       ne coexistent pas aujourd'hui (`UNIQUE (user_id, date)`), mais V6
       retire cette contrainte : un rappel qui NOMME une vraie séance
       n'est jamais à côté de la plaque, un silence de trop l'est. */
    p.jourDeRepos = false;
    /* R9a · une séance posée HORS programme l'emporte : elle se rappelle
       pour elle-même. Une réservation du programme passe ensuite par la
       résolution partagée (tour 40). */
    const duProgramme = typeof j.etape_consommee_id === "string";
    if (!duProgramme) { p.seancePrevue = String(j.title || type); p.seanceProgramme = false; }
    else if (!p.seancePrevue) {
      p.seancePrevue = String(j.title || type); p.seanceProgramme = true;
      p.programmeDuJour = typeof j.programme_id === "string" ? j.programme_id : null;
    }
  }

  /* ⚠️ R9a · LES JOURS D'ENTRAÎNEMENT (décision 26). Un jour choisi peut
     déclencher un rappel, résolu au moment de l'envoi avec la même
     logique que l'accueil : la prochaine séance du programme, jamais une
     séance écrite pour l'occasion. Une absence fait taire le rappel
     d'entraînement. Sans jour choisi, rien ne change. */
  await appliquerJoursEntrainement(admin, ids, today, carte, sc);

  // Le socle de bienvenue, comme la RPC `etat_missions_aura`.
  if (!expRes.error) {
    for (const id of ids) {
      const p = carte.get(id);
      if (p) p.exp = EXP_BIENVENUE;
    }
    for (const c of expRes.data ?? []) {
      const p = carte.get(c.user_id as string);
      if (p && p.exp !== null) p.exp += Number(c.points ?? 0);
    }
  }

  // Trié par jour décroissant à la requête : `envois` reste donc du plus
  // récent au plus ancien, ce sur quoi `habiller` s'appuie pour ne jamais
  // reprendre la formulation précédente.
  for (const e of journalRes.data ?? []) {
    carte.get(e.user_id as string)?.envois.push({
      jour: e.jour as string,
      cle: e.cle as string,
      variante: Number(e.variante ?? 0),
    });
  }

  for (const pr of profilsRes.data ?? []) {
    const p = carte.get(pr.id as string);
    if (!p) continue;
    p.pseudo = (pr.pseudo as string) ?? null;
    // La colonne peut valoir NULL (personne qui n'a pas encore choisi) ou
    // manquer (migration pas collée) : les deux mènent à la voix commune,
    // ce qui est exactement le repli voulu.
    const g = "guide_id" in pr ? (pr as { guide_id?: string | null }).guide_id : null;
    p.guide = g === "nora" || g === "sasha" ? g : null;
  }

  /* Deux filets, et ils tirent dans des sens OPPOSÉS, à dessein.
     Présence illisible : on ne fait taire personne à tort, une requête ratée
     ne doit pas couper tous les rappels d'un coup.
     Journal illisible : on se TAIT. Le journal porte le plafond ; sans lui,
     « une fois par semaine » et « une fois par mois » deviennent « tous les
     soirs ». Tant que la migration n'est pas passée, mieux vaut aucun rappel
     qu'un rappel quotidien à quelqu'un qui n'a rien demandé. */
  if (journalRes.error) {
    console.warn("[reminders] notification_rappels illisible, rappels suspendus :", journalRes.error.message);
  }

  return { carte, presenceFiable: !presenceRes.error, journalFiable: !journalRes.error };
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "non_autorisé" }, { status: 401 });
  }

  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return NextResponse.json({ error: "VAPID non configuré" }, { status: 500 });
  }

  // ── L'heure de Paris, pas celle d'UTC ──
  const maintenant = new Date();
  if (parisHour(maintenant) !== HEURE_ENVOI) {
    return NextResponse.json({ ok: true, ignore: "hors_heure", heure: parisHour(maintenant) });
  }

  const admin = createAdminClient();
  const today = parisDateStr(maintenant);

  /* ⚠️ V8 · LE BALAI DES ADAPTATIONS EXPIRÉES, ET IL NE DÉCIDE DE RIEN.
     L'affichage a déjà sa réponse sans lui : `adaptationActive` recalcule
     l'expiration à la lecture, donc une adaptation périmée cesse
     d'agir à la seconde où le jour change, même si personne n'a écrit
     son statut. C'est le remède au défaut de `challenge_runs`, restée
     `en_cours` à vie parce que rien ne la fermait.

     Il sert à autre chose : une adaptation qui reste `active` en base
     BLOQUE la suivante, l'`EXCLUDE` refusant deux périodes actives qui
     se chevauchent. On range donc, une fois par soir, et son échec est
     sans conséquence pour le rappel qui suit. */
  {
    const { error } = await admin
      .from("adaptations_entrainement")
      .update({ statut: "terminee", fermee_le: new Date().toISOString() })
      .eq("statut", "active")
      .lt("fin", today);
    /* La table n'existe pas tant que la migration V8 n'est pas collée :
       on le dit une fois, on ne casse pas la nuit pour autant. */
    if (error) console.warn("[cron] adaptations expirées :", error.message);
  }

  const { data: subs } = await lireToutesLesPages(() => admin
    .from("push_subscriptions")
    .select("user_id, endpoint, p256dh, auth")
    .order("id"));
  if (!subs || subs.length === 0) {
    return NextResponse.json({ ok: true, users: 0, sent: 0 });
  }

  const byUser = new Map<string, { endpoint: string; p256dh: string; auth: string }[]>();
  for (const s of subs) {
    const arr = byUser.get(s.user_id) ?? [];
    arr.push({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth });
    byUser.set(s.user_id, arr);
  }

  const ids = [...byUser.keys()];

  const annonce = annonceDuSoir(today);

  // Qui l'a déjà reçue ? Une annonce ne part qu'une fois par personne, même
  // si le cron est rejoué ou si la personne était prioritaire sur le relais
  // hier soir (auquel cas elle la reçoit ce soir).
  const dejaAnnonce = new Set<string>();
  let annonceEnvoyable = annonce !== null;
  if (annonce) {
    const { data, error } = await lireParLots(ids, (lot) => admin
      .from("notification_annonces")
      .select("user_id")
      .eq("annonce_id", annonce.id)
      .in("user_id", lot)
      .order("user_id"));
    // Même raisonnement que le journal : sans la table qui retient à qui
    // l'annonce est déjà partie, elle repartirait CHAQUE soir. On préfère
    // ne pas l'annoncer du tout.
    if (error) {
      annonceEnvoyable = false;
      console.warn("[reminders] notification_annonces illisible, annonce suspendue :", error.message);
    }
    for (const r of data ?? []) dejaAnnonce.add(r.user_id as string);
  }

  const [relais, portraitsRes, prefs] = await Promise.all([
    rappelsRelais(admin, today),
    portraits(admin, ids, today),
    preferencesDeLot(admin, ids),
  ]);

  const { carte, presenceFiable, journalFiable } = portraitsRes;

  let sent = 0;
  let usersNotified = 0;
  let silencieux = 0;
  const parPalier: Record<string, number> = {};

  /* Vingt personnes à la fois (2026-12-03) : un par un, à un tiers de
     seconde chacun, quelques centaines d'abonnés dépassaient la durée
     maximale d'une fonction, et la fin de la liste ne recevait rien.
     Les compteurs partagés restent justes : JavaScript n'exécute qu'un
     morceau de code à la fois, les attentes seules se chevauchent. */
  await enParallele([...byUser], 20, async ([uid, userSubs]) => {
    const pref = prefs.get(uid) ?? PAR_DEFAUT;
    const p = carte.get(uid);

    /* Un seul push par personne et par soir, dans cet ordre de priorité :
       le relais décisif (daté, le rater coûte l'affiche), puis l'annonce de
       mise à jour (qui peut attendre un jour, et qui repartira demain), puis
       le rappel du soir. */
    const ingredients = pref.relais ? relais.get(uid) : undefined;
    let rappel: Rappel | null = ingredients
      ? formuler(
          "relais_decisif",
          ingredients.url,
          p?.guide ?? null,
          { maillons: ingredients.maillons },
          p?.envois ?? [],
          today,
        )
      : null;
    const duRelais = rappel !== null;

    // L'annonce part à TOUT LE MONDE, y compris aux endormis : c'est
    // justement la seule chose qu'on ait de neuf à leur dire, et elle ne
    // consomme pas leur cadence.
    const pourAnnonce = Boolean(
      !rappel && annonce && annonceEnvoyable && pref.maj && !dejaAnnonce.has(uid),
    );
    if (pourAnnonce && annonce) {
      rappel = {
        cle: "maj",
        variante: 0,
        title: annonce.push.title,
        body: annonce.push.body,
        url: annonce.push.url ?? "/notifications",
      };
    }

    if (!rappel && pref.rappel && journalFiable && p) {
      // Une présence illisible ne doit pas faire passer tout le monde
      // « endormi » : dans ce cas on considère la personne venue aujourd'hui.
      const signaux = {
        seancesTotal: p.seancesTotal,
        seances28: p.seances28,
        presences28: p.presences28,
        joursDepuisVenue: presenceFiable ? p.joursDepuisVenue : 0,
      };
      const palier = palierDe(signaux);
      parPalier[palier] = (parPalier[palier] ?? 0) + 1;

      rappel = rappelPour({
        aujourdHui: today,
        palier,
        pseudo: p.pseudo,
        guide: p.guide,
        joursDepuisVenue: signaux.joursDepuisVenue,
        seancePrevue: p.seancePrevue,
        jourDeRepos: p.jourDeRepos,
        seanceFaite: p.seanceFaite,
        repasNotes: p.repasNotes,
        noteHabituellement: p.noteHabituellement,
        serie: p.serie,
        exp: p.exp,
        seancesTotal: p.seancesTotal,
        envois: p.envois,
      });
    }

    if (!rappel) { silencieux += 1; return; }

    const suivi = await debutPush(admin, uid, rappel.title, pourAnnonce ? "maj" : duRelais ? "relais" : "rappel", userSubs.length);
    const payload = JSON.stringify({
      suivi,
      title: rappel.title,
      body: rappel.body,
      // Le visage du Guide choisi (Louis, 2026-11-17) ; sans Guide, l'icône de Vaiiya.
      icon: p?.guide ? `/guides/push/${p.guide}-v1.png` : "/icons/icon-192.png",
      url: rappel.url,
    });

    const results = await Promise.allSettled(
      userSubs.map((sub) =>
        webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        ).catch(async (err: { statusCode?: number }) => {
          if (err?.statusCode === 410 || err?.statusCode === 404) {
            await admin.from("push_subscriptions").delete().match({ endpoint: sub.endpoint });
          }
          throw err;
        })
      )
    );
    await finPush(admin, suivi, results);
    const ok = results.filter((r) => r.status === "fulfilled").length;
    sent += ok;
    if (ok === 0) return;

    usersNotified += 1;

    if (pourAnnonce && annonce) {
      await admin.from("notification_annonces")
        .insert({ user_id: uid, annonce_id: annonce.id })
        .then(undefined, () => {});
      return;
    }

    // Le journal sert à la fois de plafond et de mémoire des formulations.
    // Ni le relais décisif ni l'annonce n'y entrent : ils ne sont pas soumis
    // à la cadence, et les y écrire consommerait le quota du rappel du soir.
    // `UNIQUE (user_id, jour)` fait la même garantie côté base : un seul
    // rappel par personne et par soir, même si la route est rejouée.
    if (!duRelais) {
      await admin.from("notification_rappels")
        .insert({ user_id: uid, jour: today, cle: rappel.cle, variante: rappel.variante })
        .then(undefined, () => {});
    }
  });

  return NextResponse.json({
    ok: true,
    users: usersNotified,
    sent,
    silencieux,
    paliers: parPalier,
    ...(journalFiable ? {} : { migration_manquante: "notification_rappels" }),
  });
}

/**
 * R9a · Pose `seancePrevue` sur un jour d'entraînement, et le silence
 * pendant une absence. ⚠️ AUCUN CALCUL À PART (tour 38) : les lectures sont
 * groupées, mais elles nourrissent `entreeResolution` puis
 * `resoudreJournee`, exactement comme l'accueil. Une lecture ratée, y
 * compris celle des adaptations, ne pose rien : on se tait plutôt que de
 * nommer une séance peut-être masquée.
 */
async function appliquerJoursEntrainement(
  admin: ReturnType<typeof createAdminClient>,
  ids: string[],
  today: string,
  carte: Map<string, Portrait>,
  sc: Awaited<ReturnType<typeof schemaIntentions>>,
): Promise<void> {
  /* Une lecture ratée : aucune séance du PROGRAMME ne se rappelle, même
     déjà nommée par l'intention du jour (on ne sait pas si elle tient). */
  const taire = (qui: Iterable<string>) => {
    for (const id of qui) {
      const p = carte.get(id);
      if (p) p.seancePrevue = seanceARappeler({ seancePrevue: p.seancePrevue, seanceProgramme: p.seanceProgramme, resolution: undefined });
    }
  };
  const calendriers = await lireCalendriers(ids, decaler(today, -7), admin as unknown as Parameters<typeof lireCalendriers>[2]);
  if (!calendriers) { taire(ids); return; }
  const candidats: string[] = [];
  for (const [id, cal] of calendriers) {
    const p = carte.get(id);
    if (!p) continue;
    if (enAbsence(cal, today)) { p.jourDeRepos = true; p.seancePrevue = null; continue; }
    if (!calendrierChoisi(cal) || p.seanceFaite || p.jourDeRepos) continue;
    if (!p.seancePrevue || p.seanceProgramme) candidats.push(id);
  }
  if (candidats.length === 0) return;

  /* LES PROGRAMMES (GO du 2026-11-01) · un programme de quelques semaines
     en cours met le cycle en pause : sa projection ne se rappelle pas. Une
     séance datée à la main, elle, garde son rappel. Table absente (SQL pas
     encore collé) ou lecture ratée : personne n’est en pause. */
  const enProgramme = await lireParLots(candidats, (lot) => admin.from("parcours").select("user_id").in("user_id", lot).eq("statut", "en_cours").order("id"));
  const enPause = new Set(enProgramme.error ? [] : (enProgramme.data ?? []).map((x) => x.user_id as string));
  const aResoudre = candidats.filter((id) => !enPause.has(id));
  if (aResoudre.length === 0) return;

  const progs = await lireParLots(aResoudre, (lot) => admin.from("programmes").select("id, user_id, rang_depart, position_initiale").in("user_id", lot).eq("statut", "actif").order("id"));
  if (progs.error) { taire(aResoudre); return; }
  const progIds = (progs.data ?? []).map((x) => x.id as string);
  if (progIds.length === 0) return;
  const comptes = (progs.data ?? []).map((x) => x.user_id as string);
  const [etapes, lignes, adapt, sits] = await Promise.all([
    lireParLots(progIds, (lot) => admin.from("programme_seances").select("id, programme_id, nom, position").in("programme_id", lot).order("id")),
    lireParLots(progIds, (lot) => admin.from(sc.table).select(`programme_id, rang, etape_consommee_id, consommee_le, date, ${sc.colStatut}`).in("programme_id", lot).not("rang", "is", null).order("id")),
    lireParLots(progIds, (lot) => admin.from("adaptations_entrainement").select("programme_id, debut, fin, axes, statut").in("programme_id", lot).eq("statut", "active").order("id")),
    /* Lot 2 · une gêne met une séance en pause : on ne la rappelle pas. */
    lireParLots(comptes, (lot) => admin.from("situations").select("id, user_id, genre, debut, fin, statut, motif, reglages").in("user_id", lot).eq("statut", "active").gte("fin", decaler(today, -8)).order("id")),
  ]);
  const sitAbsente = sits.error?.code === "42P01" || sits.error?.code === "PGRST205";
  const adaptAbsente = adapt.error?.code === "42P01" || adapt.error?.code === "PGRST205";
  if (etapes.error || lignes.error || (adapt.error && !adaptAbsente) || (sits.error && !sitAbsente)) { taire(aResoudre); return; }
  for (const prog of progs.data ?? []) {
    const p = carte.get(prog.user_id as string);
    const cal = calendriers.get(prog.user_id as string);
    if (!p || !cal) continue;
    /* Revue finale (P1) · une réservation gardée d'une AUTRE version (le
       programme a changé) n'est pas une séance du programme actif : elle
       se rappelle telle qu'elle est nommée, jamais remplacée par la
       résolution du nouveau. */
    if (p.seanceProgramme && p.programmeDuJour !== prog.id) { p.seanceProgramme = false; continue; }
    const cycle = (etapes.data ?? []).filter((e) => e.programme_id === prog.id)
      .map((e) => ({ id: e.id as string, nom: String(e.nom ?? ""), position: Number(e.position) }));
    const etat: EtatOccurrences = {
      depart: Number(prog.rang_depart ?? prog.position_initiale ?? 1),
      fermes: [], reserves: [],
    };
    for (const l of ((lignes.data ?? []) as unknown as Record<string, unknown>[]).filter((x) => x.programme_id === prog.id)) {
      if (typeof l.rang !== "number" || typeof l.etape_consommee_id !== "string") continue;
      const statut = sc.versCode[String(l[sc.colStatut] ?? "")];
      if (statut === "planned") etat.reserves.push({ rang: l.rang, etapeId: l.etape_consommee_id, date: (l.date as string | null) ?? null });
      else etat.fermes.push({ rang: l.rang, etapeId: l.etape_consommee_id, consommeeLe: (l.consommee_le as string | null) ?? null });
    }
    const adaptations = adaptAbsente ? [] : (adapt.data ?? []).filter((a) => a.programme_id === prog.id) as unknown as FaitsResolution<{ id: string; position: number }>["adaptations"];
    const situations = sitAbsente ? [] : ((sits.data ?? []) as { id: string; user_id: string; genre: string; debut: string; fin: string; statut: string; motif: string | null; reglages: unknown }[])
      .filter((x) => x.user_id === prog.user_id).map(situationDeLigne).filter((x): x is Situation => !!x);
    const resolution = resoudreJournee(entreeResolution({ cycle, etat, calendrier: cal, adaptations, situations, aujourdhui: today, nbJours: 1, occupes: joursOccupes(p.intentionsDuJour.map((l) => ({ ...l, date: today })), prog.id as string) }));
    p.seancePrevue = seanceARappeler({ seancePrevue: p.seancePrevue, seanceProgramme: p.seanceProgramme, resolution });
  }
}
