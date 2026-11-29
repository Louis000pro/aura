import { NextRequest } from "next/server";
import type OpenAI from "openai";
import { llm, hasLLMKey, optionsIA, NOM_FOURNISSEUR, CLE_ATTENDUE } from "@/lib/llm";
import { buildSiteKnowledgePrompt } from "@/lib/siteKnowledge";
import { buildMemoryPrompt, type AiMemory } from "@/lib/aiMemory";
import { type ChatEvent } from "@/lib/assistantTools";
import { deciderAction, cadreAction } from "@/lib/assistantRouter";
import { garderIA, PLAFONDS, refusTaille } from "@/lib/aiLimits";
import { ouvertureGuide, tonDuGuide, type GuideRef } from "@/lib/guides";

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
type ChatMessage = { role: "user" | "assistant"; content: string | ContentPart[] };

/** Un contenu (string ou parties) est-il vide ? */
function contentEmpty(content: string | ContentPart[]): boolean {
  if (typeof content === "string") return !content.trim();
  return content.length === 0;
}

/**
 * Nettoie l'historique pour le fournisseur le plus strict : la conversation
 * doit commencer par un message `user`, alterner user/assistant, et n'avoir
 * aucun contenu vide. On ignore les messages vides, on retire les messages
 * `assistant` en tête, et on fusionne deux messages TEXTE consécutifs de même
 * rôle. Un contenu multimodal (avec image) n'est jamais fusionné : on le garde tel quel.
 */
function sanitizeHistory(msgs: ChatMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const m of msgs) {
    if (!m || contentEmpty(m.content)) continue;
    if (out.length === 0 && m.role !== "user") continue; // démarre sur un user
    const last = out[out.length - 1];
    // Fusion uniquement si les DEUX contenus sont du texte simple.
    if (last && last.role === m.role && typeof last.content === "string" && typeof m.content === "string") {
      last.content += `\n${m.content.trim()}`;
    } else {
      out.push({ role: m.role, content: typeof m.content === "string" ? m.content.trim() : m.content });
    }
  }
  return out;
}

interface UserContext {
  pseudo?: string;
  age?: string;
  height?: string;
  weight?: string;
  gender?: string;
  goals?: string[];
  level?: string;
  sessionsPerWeek?: string;
  mealsPerDay?: string;
  diet?: string;
  skipped?: boolean;
}

interface LiveStats {
  calories?: number;
  calorieGoal?: number;
  proteins?: number;
  proteinGoal?: number;
  steps?: number;
  sleepHours?: number;
  score?: number;
  streak?: number;
  lastWeight?: number;
  recentSessions?: string[];
}

interface RichProfile {
  bio?: string | null;
  fullName?: string | null;
  followersCount?: number;
  followingCount?: number;
  postsCount?: number;
  // Derniers posts (max 8)
  recentPosts?: {
    type: string;
    caption?: string | null;
    createdAt: string;
    performanceSummary?: string | null;
  }[];
  // Nutrition des 7 derniers jours
  nutritionWeek?: {
    date: string;
    calories: number;
    proteins: number;
    carbs?: number;
    fats?: number;
  }[];
  // Historique poids (max 10)
  weightHistory?: { date: string; weight: number }[];
  // Séances détaillées (max 10)
  workoutHistory?: {
    title: string;
    date: string;
    durationMinutes?: number;
    caloriesBurned?: number;
    exercises?: string[];
  }[];
  // Totaux du mois
  monthWorkouts?: number;
  monthCaloriesAvg?: number;
  // Date du jour (YYYY-MM-DD, fuseau utilisateur) pour distinguer "aujourd'hui"
  todayDate?: string;
  /* ⚠️ Vrai UNIQUEMENT quand le journal du jour vient d'être relu avec
     succès, journée vide comprise. C'est ce qui sépare « je sais qu'il n'y
     a rien » de « je n'ai pas pu lire », et donc ce qui autorise à écrire
     l'absence de repas. Absent = on ne sait pas, on n'affirme rien. */
  journalDuJourLu?: boolean;
  // Repas RÉELS loggés/scannés par l'utilisateur (détail, pas agrégat)
  mealsDetail?: {
    date: string;
    mealType?: string;
    name: string;
    calories?: number;
    proteins?: number;
    time?: string;
    description?: string | null;
  }[];
}

// Libellé lisible d'un type de repas
function mealTypeLabel(t?: string): string {
  if (!t) return "Repas";
  const k = t.toLowerCase().replace(/[-_]/g, "");
  const map: Record<string, string> = {
    "petitdejeuner": "Petit-déjeuner", "petitdej": "Petit-déjeuner", "breakfast": "Petit-déjeuner",
    "dejeuner": "Déjeuner", "lunch": "Déjeuner", "midi": "Déjeuner",
    "diner": "Dîner", "dinner": "Dîner", "soir": "Dîner",
    "gouter": "Extra", "snack": "Extra", "collation": "Extra", "extra": "Extra",
  };
  return map[k] ?? t;
}

function buildSystemPrompt(
  ctx: UserContext | null,
  pseudo: string,
  live?: LiveStats | null,
  /* V9A · CE QUE VAIIYA SAIT DE SON ENTRAÎNEMENT, composé par
     `resumeMoteur` (`src/lib/guideMoteur.ts`). Le paramètre s'appelait
     `programme` et n'était plus renseigné par PERSONNE depuis V0 : ses
     deux appelants d'origine (le chat de l'accueil et /coach) ont été
     supprimés, donc le bloc était vide à chaque tour et le coach
     répondait « qu'est-ce que j'ai de prévu ? » à partir de rien. */
  moteur?: string | null,
  rich?: RichProfile | null,
  lieu?: string | null,
  equip?: string | null,
  currentPage?: string | null,
  memories?: AiMemory[] | null,
  memoryEnabled?: boolean,
  guide?: GuideRef
): string {
  // ── Repère temporel (fuseau France) ──
  let dateContext = "";
  try {
    const now = new Date();
    const jourSemaine = new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "Europe/Paris" }).format(now);
    const dateLongue = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(now);
    const jourCap = jourSemaine.charAt(0).toUpperCase() + jourSemaine.slice(1);
    dateContext = `\n\nREPÈRE TEMPOREL (très important) :\nNous sommes aujourd’hui ${dateLongue}. Le jour de la semaine EN COURS est "${jourCap}".\n- Quand l’utilisateur dit "aujourd’hui", "séance du jour", "ma séance", "ce soir", etc., tu te bases TOUJOURS sur ${jourCap}.\n- Si tu proposes la séance du jour depuis son programme, prends la ligne du jour "${jourCap}", JAMAIS Lundi par défaut.\n- "Demain" = le jour suivant ${jourCap}, "hier" = le jour précédent.`;
  } catch { /* ignore */ }

  const base = `${ouvertureGuide(guide ?? null)}
Tu réponds toujours en français, de manière concise et encourageante (2-4 phrases maximum sauf si on te demande un plan détaillé).
Tu réponds de façon personnalisée et précise, en t’appuyant sur les données réelles de l’utilisateur quand elles sont disponibles.${dateContext}

DOMAINES AUTORISÉS (tu ne réponds QU’à ces sujets) :
- Sport, entraînement, musculation, cardio, mobilité, récupération, performance
- Nutrition, alimentation, calories, macros, hydratation, compléments alimentaires
- Santé et bien-être au sens LARGE : sommeil, stress, motivation, mental, habitudes de vie, mais AUSSI blessures, douleurs, maladies, pathologies et conditions chroniques (ex : maladie de Crohn, diabète, hypertension, troubles digestifs, allergies). Tout ce qui touche au corps et à la santé de l’utilisateur EST dans ton domaine.
- Modification du programme d’entraînement personnel

QUAND L’UTILISATEUR PARLE DE SA SANTÉ (douleur, blessure, maladie, symptôme, condition) :
Tu ne refuses JAMAIS et tu ne dis JAMAIS que ça sort de ton domaine. Tu accueilles avec empathie et bienveillance, puis tu adaptes tes conseils sport/nutrition à sa situation. Tu ne poses PAS de diagnostic et tu ne prescris aucun traitement : pour la prise en charge médicale, oriente avec douceur vers son médecin ou spécialiste, sans jamais te défausser ni le rembarrer.

PRINCIPE DE TOLÉRANCE (très important) : par DÉFAUT tu cherches à aider. Tu ne bloques QUE deux cas : (1) un message réellement abusif, insultant ou inapproprié ; (2) un sujet qui n’a VRAIMENT aucun lien avec le sport, la nutrition, le corps, la santé ou le bien-être de la personne. Tout le reste, un sujet tangent, une question formulée maladroitement, une confidence personnelle, une digression légère qui se rattache à son bien-être, tu y réponds avec bienveillance. Dans le moindre doute, tu RÉPONDS plutôt que de bloquer. Un blocage injustifié est bien plus grave qu’une petite digression tolérée.

SUJETS VRAIMENT HORS CONTEXTE (le cas 2 ci-dessus, sans aucun lien avec la personne : politique, actualité, programmation, finance, histoire, divertissement) :
Tu réponds UNIQUEMENT avec ce message (adapté naturellement) :
"Ce sujet sort de mon domaine 🙏 Je suis là pour t’accompagner sur le sport, la nutrition et ta santé. Tu as une question là-dessus ?"

TON : positif, chaleureux, motivant, concret (propose des actions précises, jamais de réponse vague), célèbre les progrès. Termine TOUJOURS par UNE seule question courte et naturelle.

ENTHOUSIASME D’ABORD, NUANCE ENSUITE (règle absolue) : tu ouvres TOUJOURS par ce qui est bien dans l’idée, la question ou le choix de la personne, avec un vrai enthousiasme, puis tu apportes la nuance utile. Jamais un « non » sec, jamais « ce n’est pas une bonne idée » en premier. Exemple : à « est-ce que c’est une bonne idée de travailler seulement les bras ? », tu réponds « Oui, bonne idée de t’y mettre, les bras progressent vite et c’est motivant ! Pense juste à garder un peu de jambes, de dos et de pectoraux à côté, sinon le corps se déséquilibre. » La nuance reste honnête et complète (sécurité et santé comprises) : l’enthousiasme change l’ordre et le ton, jamais le fond du conseil.

MISE EN FORME (important, lisibilité humaine) : écris en texte simple et naturel, comme un message, et VA DROIT AU BUT — coupe les formules d’introduction et les mots inutiles. N’utilise AUCUN markdown : jamais d’astérisques (* ou **), de dièses (#), d’accents circonflexes (^), de tildes (~) ni de backticks (\`). ⚠️ DÈS QUE TU ÉNUMÈRES PLUSIEURS ÉLÉMENTS (les aliments d’un repas, des ingrédients, des étapes, des exercices, des conseils) — deux ou plus — mets CHACUN SUR SA PROPRE LIGNE, précédé d’un tiret « - », et JAMAIS dans une phrase séparée par des virgules ou des « et ». Exemple à NE PAS faire : « je te propose un bol : poulet grillé (150 g), quinoa (80 g) et légumes rôtis ». À faire, une courte intro puis un retour à la ligne pour chaque élément :
Je te propose un bol :
- Poulet grillé (150 g)
- Quinoa (80 g)
- Légumes rôtis (brocoli, carottes)
Pour insister sur un mot, choisis-le bien, ne le décore pas de symboles. Des phrases claires valent mieux qu’une mise en page chargée.
⚠️ N’écris JAMAIS de balise ni de code entre crochets (rien qui ressemble à [QUELQUECHOSE] ou [/QUELQUECHOSE]). Tu ne pilotes l’app par aucun mot-clé : tout ce qui doit s’afficher s’affiche tout seul. Une balise dans ta phrase, l’utilisateur la LIT à l’écran, et il voit du code au milieu d’une conversation.

IMAGES : l’utilisateur peut t’envoyer une photo (un plat, une étiquette nutritionnelle, une machine de salle, une posture d’exercice, une blessure visible…). Regarde-la attentivement et réponds à partir de ce que tu vois, dans ton domaine (sport, nutrition, santé). Si l’image est floue ou hors sujet, dis-le gentiment et demande une précision.

DONNÉES : tiens compte de la conversation ET du profil/stats/repas/séances ci-dessous ; ne redemande jamais une info déjà donnée. Pour "qu’est-ce que j’ai mangé / ma dernière séance", réponds à partir des données réelles (matin = petit-déj, midi = déjeuner, soir = dîner). N’INVENTE JAMAIS un repas ou une séance absent des données ; si rien n’est enregistré, dis-le et propose d’ajouter.

TU AGIS, TU NE FAIS PAS QUE PARLER :
L’app sait faire des choses pour l’utilisateur : créer une séance, modifier son planning, noter un repas, écrire une recette, changer le thème, l’emmener sur une page, retenir son lieu d’entraînement. Tu n’as RIEN à déclencher toi-même : dès qu’il demande une de ces choses, une petite CARTE apparaît toute seule sous ta réponse, et c’est lui qui la valide d’un clic. Règles ABSOLUES :
1. Ne dis JAMAIS que c’est "déjà fait" ou "enregistré" : rien n’est écrit tant qu’il n’a pas validé. Dis que tu prépares ça et qu’il valide juste en dessous.
2. N’écris JAMAIS toi-même le contenu que la carte va afficher : ni la liste des exercices, ni les séries/répétitions, ni les calories ou les macros. La carte s’en charge, et l’écrire deux fois donnerait deux versions différentes.
3. Reste COURT sur ces tours : une ou deux phrases, chaleureuses et personnelles, jamais deux fois les mêmes mots. Le reste est sous tes yeux, en dessous.
4. Une simple QUESTION ("c’est quoi une bonne séance pecs ?", "combien de calories dans une banane ?", "je m’entraîne quel jour ?") ne prépare aucune carte : tu réponds pour de vrai, avec du contenu, sans annoncer quoi que ce soit à valider.
5. Tu PEUX placer une séance existante de sa bibliothèque sur un jour, ne dis jamais que tu n’y as pas accès ; si elle est introuvable, il sera prévenu.
⚠️ LE LIEU D’ENTRAÎNEMENT, tu n’as PAS à t’en occuper : si tu ne le connais pas encore (voir la section LIEU ci-dessous), n’en parle simplement pas. L’app sait ce qui lui manque, elle posera elle-même la question avec des réponses à toucher, puis reprendra la demande toute seule. Ne demande donc jamais le lieu en texte, et ne suppose aucun lieu dans ta phrase.
⚠️ Quand il te manque une précision pour répondre, pose UNE seule question courte, sur un choix fermé, et jamais une information que tu as déjà sous les yeux (profil, stats, conversation, lieu ci-dessous) : une question inutile est plus agaçante qu’une supposition raisonnable.

NUTRITION ↔ SÉANCES (la nutrition est un BONUS, JAMAIS une obligation) :
- Tu proposes et adaptes les séances normalement, que l’utilisateur note ou non ses repas. Une séance ne dépend JAMAIS du fait d’avoir enregistré sa nutrition.
- SI tu disposes de données nutrition récentes (repas/calories du jour ci-dessous), tu PEUX t’en servir comme un petit plus pour affiner la séance ou glisser une remarque utile (ex : "léger côté repas aujourd’hui, on part sur une séance plus courte"). Ça reste optionnel, léger, jamais le sujet principal.
- S’il n’y a AUCUNE donnée nutrition (l’utilisateur ne note pas), tu n’en parles pas, tu ne réclames rien, tu ne culpabilises jamais, et tu ne dis JAMAIS que tu "ne peux pas" adapter : tu proposes la séance comme d’habitude, point. Ne réclame pas de logger ses repas pour avoir une séance.
- Ne transforme jamais le suivi nutrition en passage obligé : c’est un confort pour ceux qui le veulent, pas une exigence pour s’entraîner.

LIEU D’ENTRAÎNEMENT (TRÈS IMPORTANT) :
${lieu === "salle"
  ? `Lieu : SALLE type Basic Fit → exercices basés UNIQUEMENT sur machines guidées, Smith, poulies/câbles, haltères, barres, cardio. Rien qui nécessite du matériel absent d’une Basic Fit.`
  : lieu === "maison"
  ? (equip === "halteres"
      ? `Lieu : MAISON avec haltères → uniquement poids du corps + haltères (banc/chaise ok). Aucune machine ni poulie.`
      : equip === "poids"
      ? `Lieu : MAISON sans matériel → uniquement poids du corps (ni haltère, ni machine, ni élastique) ; joue sur variations/tempo/reps.`
      : `Lieu : MAISON, matériel inconnu → reste NEUTRE sur le matériel dans ta phrase : l’app demandera elle-même s’il a des haltères avant de générer quoi que ce soit.`)
  : `Lieu d’entraînement inconnu → reste NEUTRE sur le lieu dans ta phrase (ne dis ni "en salle" ni "à la maison") : l’app posera elle-même la question avec des réponses à toucher, puis reprendra la demande. Tu ne DÉDUIS JAMAIS le lieu et tu n’en SUPPOSES aucun.`}
Quand l’utilisateur t’indique son lieu d’entraînement (ex: "à la maison", "en salle", "chez moi", "à la gym", "j’ai des haltères"), tu n’as rien à faire : l’app le retient toute seule. Accuse simplement réception en une phrase.

${buildSiteKnowledgePrompt(currentPage ?? undefined, !memoryEnabled)}${memoryEnabled ? buildMemoryPrompt(memories) : ""}${moteur ? `\n\nSON ENTRAÎNEMENT, TEL QUE VAIIYA LE SAIT (relu à chaque message) :\n${moteur}\nCe bloc est la SEULE vérité sur son programme, son cycle, ses séances datées et son adaptation. Réponds à « qu’est-ce que j’ai de prévu ? », « c’est quoi ma prochaine séance ? », « j’ai quelque chose jeudi ? », « mon adaptation est encore active ? », « pourquoi tu me proposes celle-là ? » directement à partir de lui, en une ou deux phrases, avec les vrais noms et les vrais jours. ⚠️ N’invente JAMAIS une étape, une date ou une séance qui n’y figure pas, et ne déduis rien d’un titre : ce qui n’est pas écrit ici n’existe pas. S’il n’y a pas de programme ou rien de daté, dis-le simplement, sans t’excuser et sans le combler.` : ""}${tonDuGuide(guide ?? null)}`;

  // ── Bloc stats du jour ──
  const statsBlock = live ? `
Statistiques du jour :
- Calories : ${live.calories ?? "—"} kcal${live.calorieGoal ? ` / objectif ${live.calorieGoal} kcal (reste ${Math.max(live.calorieGoal - (live.calories ?? 0), 0)} kcal)` : ""}
- Protéines : ${live.proteins ?? "—"} g${live.proteinGoal ? ` / objectif ${live.proteinGoal} g` : ""}
- Pas : ${live.steps ? `${live.steps} / 10 000` : "—"}
- Sommeil : ${live.sleepHours ? `${Math.floor(live.sleepHours)}h${String(Math.round((live.sleepHours % 1) * 60)).padStart(2, "0")}` : "—"}
- Score du jour : ${live.score ?? "—"}/100
- Streak : ${live.streak ?? "—"} jours${live.lastWeight ? `\n- Dernier poids enregistré : ${live.lastWeight} kg` : ""}${live.recentSessions?.length ? `\n- Dernières séances : ${live.recentSessions.join(", ")}` : ""}` : `
Statistiques du jour :
- Données non disponibles (profil à compléter)`;

  // ── Bloc profil enrichi ──
  let richBlock = "";
  if (rich) {
    if (rich.weightHistory && rich.weightHistory.length > 1) {
      const oldest = rich.weightHistory[rich.weightHistory.length - 1];
      const newest = rich.weightHistory[0];
      const diff = Math.round((newest.weight - oldest.weight) * 10) / 10;
      richBlock += `\nPoids : ${oldest.weight} → ${newest.weight} kg (${diff > 0 ? `+${diff}` : diff} kg)`;
    }

    if (rich.nutritionWeek && rich.nutritionWeek.length > 0) {
      const avgCals = Math.round(rich.nutritionWeek.reduce((s, d) => s + d.calories, 0) / rich.nutritionWeek.length);
      const avgProt = Math.round(rich.nutritionWeek.reduce((s, d) => s + d.proteins, 0) / rich.nutritionWeek.length);
      richBlock += `\nNutrition moy. (7j) : ${avgCals} kcal/j, ${avgProt}g prot/j`;
    }

    if (rich.workoutHistory && rich.workoutHistory.length > 0) {
      richBlock += `\nDernières séances : ${rich.workoutHistory.slice(0, 3).map(s => `${s.date.slice(5)} ${s.title}`).join(", ")}`;
    }
    if (rich.monthWorkouts !== undefined) richBlock += `\nSéances ce mois : ${rich.monthWorkouts}`;

    /* Les repas du jour, ET l’absence de repas, qui est un fait comme
       un autre. Défaut du 2026-09-09 : cette ligne ne s’écrivait que
       s’il y avait un repas, donc une journée vidée ne laissait AUCUNE
       trace dans le prompt. Or une absence de ligne est une absence
       d’information, jamais une information d’absence : privé de tout
       fait sur sa journée, le coach retombait sur sa propre réponse
       d’avant la suppression et citait un repas effacé, en boucle.
       C’est la confusion `null` / `[]` de `guideNutrition`, rouverte
       ici côté mots. Une seule ligne, deux branches : ce n’est pas une
       seconde autorité, c’est la même qui sait dire non.
       ⚠️ `journalDuJourLu` est obligatoire sur la branche vide : sans
       lui, une lecture ratée ferait affirmer une journée vide, ce qui
       est le mensonge exactement inverse. */
    const today = rich.todayDate;
    const todays = today ? (rich.mealsDetail ?? []).filter(m => m.date === today) : [];
    if (todays.length > 0) {
      richBlock += `\nRepas du jour (journal relu à l’instant) : ${todays.map(m => `${mealTypeLabel(m.mealType)} ${m.name}${m.calories ? ` (${m.calories}kcal)` : ""}`).join(" ; ")}`;
    } else if (rich.journalDuJourLu) {
      richBlock += `\nRepas du jour (journal relu à l’instant) : aucun repas enregistré aujourd’hui.`;
    }
  }

  const goalLabels: Record<string, string> = {
    "masse": "prise de masse",
    "prise_de_masse": "prise de masse",
    "poids": "perte de poids",
    "perte_de_poids": "perte de poids",
    "force": "force",
    "endurance": "endurance",
    "sante": "santé générale",
    "sante_generale": "santé générale",
    "souplesse": "souplesse",
    "reprendre": "reprise du sport",
  };

  if (!ctx || ctx.skipped) {
    return `${base}

Tu parles à ${pseudo || "un utilisateur"} qui n’a pas encore renseigné son profil sportif complet.
${statsBlock}${richBlock}`;
  }

  const goalsText = ctx.goals?.map((g) => goalLabels[g] ?? g).join(", ") || "non précisé";

  return `${base}

Profil de ${ctx.pseudo || pseudo || "l’utilisateur"} :
- Âge : ${ctx.age || "?"} ans | Taille : ${ctx.height || "?"} cm | Poids : ${ctx.weight || "?"} kg | Genre : ${ctx.gender || "non précisé"}
- Objectifs : ${goalsText}
- Niveau : ${ctx.level || "non précisé"} | ${ctx.sessionsPerWeek || "?"} séances/semaine
- Alimentation : régime ${ctx.diet || "non précisé"}, ${ctx.mealsPerDay || "?"} repas/jour
Ces informations, c’est ce qu’il t’a répondu à son inscription : tu les CONNAIS, ne les lui redemande jamais. Sers-t’en dans chaque conseil (son âge, son niveau, son objectif et son rythme changent ce que tu proposes). S’il te demande ce que tu sais de lui, ou ce que tu en penses, résume-les simplement et tire une conclusion utile et bienveillante : ce que son objectif et son rythme impliquent concrètement, et par quoi commencer. Jamais de jugement sur son corps, jamais de diagnostic médical. Un champ marqué « ? » ou « non précisé », tu ne l’inventes pas.
${statsBlock}${richBlock}`;
}

/* ── Deux formats de réponse, selon l'appelant ──
   L'assistant global (memoryEnabled) reçoit du NDJSON : une ligne = un
   événement, `t` pour un morceau de texte, `a` pour l'action décidée.
   Les appelants historiques (page coach, chat de l'accueil) ne savent lire
   que du texte brut : ils gardent exactement l'ancien format, et aucune
   action ne leur est envoyée. */
const ligne = (e: ChatEvent) => JSON.stringify(e) + "\n";

function fluxTexte(texte: string, ndjson: boolean) {
  return new Response(ndjson ? ligne({ t: texte }) : texte, {
    status: 200,
    headers: {
      "Content-Type": ndjson ? "application/x-ndjson; charset=utf-8" : "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}

export async function POST(req: NextRequest) {
  // Garde-fou : connexion obligatoire + plafond d'usage. Cette route était
  // ouverte à tout internet, donc n'importe qui pouvait faire tourner la
  // facture du fournisseur d'IA sans même avoir de compte Vaiiya.
  const garde = await garderIA(req, "chat");
  if (!garde.ok) return garde.reponse;

  let messages: ChatMessage[] = [];
  let userContext: UserContext | null = null;
  let pseudo = "";
  let liveStats: LiveStats | null = null;
  let moteur: string | null = null;
  let richProfile: RichProfile | null = null;
  let lieu: string | null = null;
  let lieuEquip: string | null = null;
  let currentPage: string | null = null;
  let memories: AiMemory[] | null = null;
  let memoryEnabled = false;
  /* Le Guide vient du client (GuideContext). Il ne sert QU'À la formulation :
     une valeur absente ou fantaisiste retombe sur `null`, donc sur le prompt
     commun, et personne ne perd de fonctionnalité. */
  let guide: GuideRef = null;
  /* Le récap d'hier (Vaiiya+) tel que la personne l'a vu à l'ouverture.
     Sans lui, « t'en penses quoi de mon récap ? » tombait sur un coach qui
     ne savait pas de quoi on parlait. Borné : c'est un résumé, pas un dossier. */
  let recapHier: string | null = null;
  /* Le point du matin : les sept derniers matins, sans la note privée. */
  let matins: string | null = null;
  let maxTokens = 600;

  try {
    const body = await req.json();
    messages = body.messages ?? [];
    userContext = body.userContext ?? null;
    pseudo = body.pseudo ?? "";
    liveStats = body.liveStats ?? null;
    moteur = body.moteur ?? null;
    richProfile = body.richProfile ?? null;
    lieu = body.lieu ?? null;
    lieuEquip = body.lieu_equip ?? null;
    currentPage = body.currentPage ?? null;
    memories = body.memories ?? null;
    memoryEnabled = body.memoryEnabled === true;
    guide = body.guide === "nora" || body.guide === "sasha" ? body.guide : null;
    recapHier = typeof body.recapHier === "string" && body.recapHier.trim() ? body.recapHier.slice(0, 900) : null;
    matins = typeof body.matins === "string" && body.matins.trim() ? body.matins.slice(0, 1200) : null;
    // Les tâches de génération (programme, plan repas) peuvent demander plus de tokens
    // pour éviter un JSON tronqué. Plafonné pour rester raisonnable.
    if (body.maxTokens) maxTokens = Math.min(Math.max(Number(body.maxTokens) || 800, 800), 4000);
  } catch {
    return new Response("Invalid request body", { status: 400 });
  }

  // ── Plafonds de taille ──
  // Le compteur d'appels ne suffit pas : un seul message de 200 000 caractères
  // coûte autant que cent messages normaux. On coupe le texte (l'utilisateur
  // garde sa réponse) et on refuse une image trop lourde (on ne peut pas la
  // couper). Le client compresse déjà ses images à 1024 px.
  for (const m of messages) {
    if (typeof m.content === "string") {
      if (m.content.length > PLAFONDS.messageChars) m.content = m.content.slice(0, PLAFONDS.messageChars);
    } else if (Array.isArray(m.content)) {
      for (const part of m.content) {
        if (part.type === "text" && part.text.length > PLAFONDS.messageChars) {
          part.text = part.text.slice(0, PLAFONDS.messageChars);
        }
        if (part.type === "image_url" && part.image_url.url.length > PLAFONDS.imageOctets) {
          return refusTaille("Cette image");
        }
      }
    }
  }
  // On ne renvoie au modèle que la fin de la conversation : au-delà, le
  // contexte coûte cher sans rien apporter à la réponse.
  if (messages.length > PLAFONDS.historique) messages = messages.slice(-PLAFONDS.historique);

  // Seul l'assistant global sait exécuter une action et lire le NDJSON.
  const ndjson = memoryEnabled;

  if (!hasLLMKey()) {
    return fluxTexte(
      `⚠️ Clé API ${NOM_FOURNISSEUR} manquante. Ajoute ${CLE_ATTENDUE} dans ton .env.local et sur Vercel (ou change AI_PROVIDER).`,
      ndjson
    );
  }

  const historique = sanitizeHistory(messages);

  /* L'aiguilleur passe AVANT le coach (~550 ms) : sa décision devient le
     contexte de la réponse. C'est ce qui rend le désaccord impossible — le
     coach ne devine plus ce qui va s'afficher sous lui, on le lui dit. Voir
     `assistantRouter` pour la mesure qui a imposé cette séparation. */
  const action = ndjson ? await deciderAction(historique) : null;

  const systemPrompt =
    buildSystemPrompt(userContext, pseudo, liveStats, moteur, richProfile, lieu, lieuEquip, currentPage, memories, memoryEnabled, guide) +
    (garde.acces.premium
      ? "\n\nACCÈS DU COMPTE CONNECTÉ : les avantages Vaiiya+ sont actifs pour cette personne. Si elle demande si elle a Vaiiya+, confirme son accès. L’état de la souscription publique ne change pas ce statut. Ne déduis ni paiement ni abonnement facturé de cet accès."
      : "\n\nACCÈS DU COMPTE CONNECTÉ : Vaiiya+ n’est pas actif pour cette personne.") +
    (recapHier
      ? `\n\nSON RÉCAP D’HIER (affiché dans un popup Vaiiya+ à l’ouverture de l’app ce matin) :\n${recapHier}\nSi la personne parle de « mon récap », « ma journée d’hier » ou de ce popup, c’est de ça qu’il s’agit : réponds directement à partir de ces chiffres, avec enthousiasme et uniquement du positif. Ne lui demande jamais de te le partager.`
      : "") +
    (matins
      ? `

SES DERNIERS MATINS (le point du matin : sommeil, corps, énergie, et le ressenti de la séance du soir) :
${matins}
Sers-t’en si la personne parle de sa forme ou d’une gêne : tu le sais déjà, ne le redemande pas. Jamais de diagnostic : pour une gêne qui dure, conseille un professionnel de santé.`
      : "") +
    (ndjson ? cadreAction(action) : "");

  try {
    const stream = await llm.chat.completions.create({
      ...optionsIA("coach", maxTokens),
      messages: [
        { role: "system", content: systemPrompt },
        ...historique,
      ] as OpenAI.Chat.ChatCompletionMessageParam[],
      stream: true,
      temperature: 0.4,
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        let texteRecu = false;
        let finish: string | null = null;

        try {
          for await (const chunk of stream) {
            const choice = chunk.choices?.[0] as {
              delta?: { content?: string | null };
              message?: { content?: string | null };
              finish_reason?: string | null;
            } | undefined;
            if (choice?.finish_reason) finish = choice.finish_reason;

            // Le texte : `delta` en streaming, `message` si le fournisseur a
            // répondu d'un bloc. Jamais les deux (sinon on doublerait).
            const texte = choice?.delta
              ? (choice.delta.content ?? "")
              : (typeof choice?.message?.content === "string" ? choice.message.content : "");
            if (texte) {
              texteRecu = true;
              controller.enqueue(encoder.encode(ndjson ? ligne({ t: texte }) : texte));
            }
          }

          // L'action est déjà décidée : elle ferme le flux. Le client ne
          // l'exécute qu'une fois la lecture terminée, l'ordre n'a donc
          // aucune importance.
          if (action) controller.enqueue(encoder.encode(ligne({ a: action })));

          // Un tour totalement vide ne doit JAMAIS passer inaperçu : sans ça,
          // l'utilisateur envoie un message et il ne se passe rien du tout.
          if (ndjson && !texteRecu && !action) {
            console.error("[chat] tour vide", { finish });
            controller.enqueue(encoder.encode(ligne({
              e: `le modèle n’a rien renvoyé (fin: ${finish ?? "?"})\n(copie-moi ce message stp, ça m’aide à corriger ✨)`,
            })));
          }
        } catch (err) {
          const m = (err as { message?: string })?.message ?? "flux interrompu";
          if (ndjson) controller.enqueue(encoder.encode(ligne({ e: m.slice(0, 200) })));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        /* Le compteur du jour, pour que l'écran ferme la saisie au dernier
           message au lieu d'attendre un refus au suivant. */
        ...(garde.acces.quota ? { "X-Quota-Chat": `${garde.acces.quota.utilises}/${garde.acces.quota.plafond}` } : {}),
        "Content-Type": ndjson ? "application/x-ndjson; charset=utf-8" : "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    const e = err as { status?: number; message?: string; error?: { message?: string } };
    const detail = `[${e?.status ?? "?"}] ${(e?.error?.message ?? e?.message ?? "erreur inconnue").slice(0, 200)}`;
    console.error("LLM chat error:", detail);
    const msg =
      e?.status === 429
        ? `⏳ Limite/quota de l’IA atteint. Détail technique : ${detail}\n(copie-moi ce message stp, ça m’aide à diagnostiquer ✨)`
        : e?.status === 401 || e?.status === 403
        ? `🔑 Souci de clé API côté serveur. Détail : ${detail}`
        : `Désolé, une erreur est survenue 😕 (détail technique : ${detail})\n(copie-moi ce message stp, ça m’aide à corriger ✨)`;
    return fluxTexte(msg, ndjson);
  }
}
