/* ════════════════════════════════════════════════════════════════════
   LE POINT DU MATIN ET LA CASE DU JOUR (GO de Louis, 2026-11-29)

   Pur : aucune lecture, aucune écriture, aucune horloge. Tout marche sans
   IA : trois réponses, des points, une forme, une phrase écrite d'avance.

   La règle des points :
   · Bien / Frais / Au top = 2 ; Moyen / Courbatures / Normale = 1 ;
     Mal / À plat = 0 ; une gêne = 1 (et la silhouette).
   · 5 ou 6 = pleine forme, 3 ou 4 = moyenne, 0 à 2 = petite.
   · « À plat » ne donne jamais pleine forme.

   ⚠️ UNE PROPOSITION, JAMAIS UN CHANGEMENT SANS UN TOUCHER. Ce module dit
   ce que Sasha propose ; l'écran ne change la séance que si on accepte.
   ════════════════════════════════════════════════════════════════════ */

import { POINT_MATIN, typoMatin } from "@/lib/guides";

export type Corps = "bien" | "courbatures" | "gene";
export type Suivi = "mieux" | "pareil" | "pire";
export type Forme = "pleine" | "moyenne" | "petite";
export type Ressenti = "facile" | "juste" | "dur";

export type CaseDuJour = {
  jour: string;
  sommeil: number | null;
  corps: Corps | null;
  energie: number | null;
  forme: Forme | null;
  zones: string[] | null;
  suivi: Suivi | null;
  choix: string | null;
  ressenti: Ressenti | null;
  note: string | null;
};

export const CASE_VIDE = (jour: string): CaseDuJour => ({
  jour, sommeil: null, corps: null, energie: null, forme: null, zones: null, suivi: null, choix: null, ressenti: null, note: null,
});

export type Reponses = { sommeil: number; corps: Corps | null; suivi: Suivi | null; energie: number };

const POINTS_CORPS: Record<Corps, number> = { bien: 2, courbatures: 1, gene: 1 };
const POINTS_SUIVI: Record<Suivi, number> = { mieux: 1, pareil: 1, pire: 0 };

export function points(r: Reponses): number {
  const corps = r.suivi ? POINTS_SUIVI[r.suivi] : r.corps ? POINTS_CORPS[r.corps] : 1;
  return r.sommeil + corps + r.energie;
}

export function forme(r: Reponses): Forme {
  const p = points(r);
  if (p >= 5 && r.energie > 0) return "pleine";
  if (p >= 3) return "moyenne";
  return "petite";
}

export const LIBELLE_FORME: Record<Forme, string> = { pleine: "Pleine forme", moyenne: "Forme moyenne", petite: "Petite forme" };

/* ── Choisir une phrase ─────────────────────────────────────────────── */

/** Le numéro du jour, lu sur la chaîne (aucun fuseau). */
export function numeroJour(jour: string): number {
  const [a, m, j] = jour.split("-").map(Number);
  return Math.floor(Date.UTC(a, m - 1, j) / 86400000);
}

/** Une phrase de la banque, jamais celle d'hier (`evite`). */
export function choisir(banque: readonly string[], jour: string, evite?: string | null): string {
  if (banque.length === 0) return "";
  let i = numeroJour(jour) % banque.length;
  if (banque.length > 1 && banque[i] === evite) i = (i + 1) % banque.length;
  return banque[i];
}

export type CleVerdict = "pleine" | "moyenne" | "petite_sommeil" | "petite_energie" | "repos" | "gene";

/** Quelle banque pour le verdict. Une gêne déclarée ce matin passe avant tout. */
export function cleVerdict(r: Reponses, f: Forme, seanceAujourdhui: boolean): CleVerdict {
  if (r.corps === "gene" && !r.suivi) return "gene";
  if (!seanceAujourdhui) return "repos";
  if (f === "petite") return r.sommeil <= r.energie ? "petite_sommeil" : "petite_energie";
  return f;
}

export function phraseVerdict(cle: CleVerdict, jour: string, evite?: string | null): string {
  return typoMatin(choisir(POINT_MATIN.verdict[cle], jour, evite));
}

/** Le mot de Sasha : la réponse la plus basse décide. */
export function motDuMatin(r: Reponses, f: Forme, jour: string): string {
  const cle: keyof typeof POINT_MATIN.mot =
    r.corps === "gene" || r.suivi ? "gene"
    : r.sommeil === 0 ? "sommeil"
    : r.corps === "courbatures" ? "courbatures"
    : r.energie === 0 ? "energie"
    : r.sommeil === 1 && f !== "pleine" ? "sommeil"
    : f === "pleine" ? "pleine" : "energie";
  return typoMatin(choisir(POINT_MATIN.mot[cle], jour));
}

/* ── Le suivi d'une gêne ─────────────────────────────────────────────── */

/** Les derniers suivis, du plus récent au plus ancien. */
function suivisRecents(cases: readonly CaseDuJour[]): Suivi[] {
  return [...cases].sort((a, b) => b.jour.localeCompare(a.jour)).map((c) => c.suivi).filter((s): s is Suivi => !!s);
}

/** Deux matins d'affilée « mieux » : proposer de remettre les mouvements. */
export function proposerRetour(cases: readonly CaseDuJour[]): boolean {
  const s = suivisRecents(cases);
  return s.length >= 2 && s[0] === "mieux" && s[1] === "mieux";
}

/** Cinq matins de suivi sans « mieux » : conseiller de consulter. */
export function conseillerConsulter(cases: readonly CaseDuJour[]): boolean {
  const s = suivisRecents(cases).slice(0, 5);
  return s.length >= 5 && !s.includes("mieux");
}

export function phraseSuivi(s: Suivi, jour: string): string {
  return typoMatin(choisir(POINT_MATIN.suivi[s], jour));
}

/* ── La case du jour ─────────────────────────────────────────────────── */

export const LIBELLE_RESSENTI: Record<Ressenti, string> = { facile: "facile", juste: "juste bien", dur: "dur" };

/** La phrase qui relie le matin et le soir. */
export function phraseSoir(c: CaseDuJour, seanceFaite: boolean): string {
  if (!seanceFaite) return typoMatin(POINT_MATIN.soir.calme);
  if (c.zones?.length || c.suivi) return typoMatin(POINT_MATIN.soir.gene_faite);
  if (c.forme === "petite") return typoMatin(POINT_MATIN.soir.petite_faite);
  return typoMatin(POINT_MATIN.soir.faite);
}

/* ── Ce que tes matins disent (le bilan du dimanche) ─────────────────── */

export type Decouverte = { genre: "sommeil" | "gene"; texte: string };

/**
 * Une découverte sur les quatre dernières semaines, ou `null`. Il faut
 * assez de matins pour qu'elle veuille dire quelque chose : trois séances
 * de chaque côté, et un écart d'au moins trois sur dix.
 */
export function decouverte(cases: readonly CaseDuJour[]): Decouverte | null {
  const zones = new Map<string, number>();
  for (const c of cases) for (const z of c.corps === "gene" ? c.zones ?? [] : []) zones.set(z, (zones.get(z) ?? 0) + 1);
  const [zone, fois] = [...zones.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  if (fois >= 3) return { genre: "gene", texte: typoMatin(POINT_MATIN.decouverte.gene(zone, fois)) };

  const avecSeance = cases.filter((c) => c.ressenti && c.sommeil !== null);
  const bonnes = avecSeance.filter((c) => c.sommeil === 2);
  const autres = avecSeance.filter((c) => (c.sommeil ?? 2) < 2);
  if (bonnes.length < 3 || autres.length < 3) return null;
  const sur10 = (l: CaseDuJour[]) => Math.round((l.filter((c) => c.ressenti !== "dur").length / l.length) * 10);
  const a = sur10(bonnes), b = sur10(autres);
  if (a - b < 3) return null;
  return { genre: "sommeil", texte: typoMatin(POINT_MATIN.decouverte.sommeil(a, b)) };
}

/* ── La passerelle vers le coach ─────────────────────────────────────── */

const NUIT = ["mal dormi", "nuit moyenne", "bonne nuit"];
const ENERGIE = ["à plat", "énergie normale", "énergie au top"];

/**
 * Les sept derniers matins, en une ligne par jour, pour le coach.
 * ⚠️ LA NOTE N'Y EST JAMAIS : elle reste à la personne.
 */
export function matinsPourCoach(cases: readonly CaseDuJour[]): string | null {
  const lignes = [...cases]
    .filter((c) => c.forme)
    .sort((a, b) => a.jour.localeCompare(b.jour))
    .slice(-7)
    .map((c) => {
      const morceaux = [LIBELLE_FORME[c.forme as Forme].toLowerCase()];
      if (c.sommeil !== null) morceaux.push(NUIT[c.sommeil]);
      if (c.energie !== null) morceaux.push(ENERGIE[c.energie]);
      if (c.corps === "courbatures") morceaux.push("courbatures");
      if (c.zones?.length) morceaux.push(`gêne : ${c.zones.join(", ")}${c.suivi ? ` (${c.suivi})` : ""}`);
      if (c.ressenti) morceaux.push(`séance ${LIBELLE_RESSENTI[c.ressenti]}`);
      return `- ${c.jour} : ${morceaux.join(", ")}`;
    });
  return lignes.length ? lignes.join("\n") : null;
}
