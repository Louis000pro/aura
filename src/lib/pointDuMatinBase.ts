/* ════════════════════════════════════════════════════════════════════
   LE POINT DU MATIN · LECTURE ET ÉCRITURE DES CASES DU JOUR

   La seule porte vers la table `cases_du_jour` (20261129_point_du_matin.sql).
   Les règles vivent dans `pointDuMatin.ts`, qui est pur.

   ⚠️ TANT QUE LA TABLE N'EXISTE PAS, LES CASES VIVENT SUR L'APPAREIL. La
   fonctionnalité marche dès la mise en ligne ; une fois le SQL appliqué,
   les cases gardées sur l'appareil remontent en base à la lecture
   suivante. Une lecture ratée pour une autre raison rend `null` : « je ne
   sais pas » n'est pas « aucune case ».
   ════════════════════════════════════════════════════════════════════ */

import { createClient } from "@/lib/supabase";
import { CASE_VIDE, type CaseDuJour } from "@/lib/pointDuMatin";

export const EVT_CASES = "vaiiya:cases-du-jour";
const COLS = "jour, sommeil, corps, energie, forme, zones, suivi, choix, ressenti, note";
const cleLocale = (userId: string) => `vaiiya_cases_${userId}`;

function tableAbsente(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === "42P01" || code === "PGRST205";
}

function lireLocal(userId: string): Record<string, CaseDuJour> {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(cleLocale(userId)) ?? "{}") as Record<string, CaseDuJour>; }
  catch { return {}; }
}
function ecrireLocal(userId: string, cases: Record<string, CaseDuJour>) {
  try { localStorage.setItem(cleLocale(userId), JSON.stringify(cases)); } catch { /* stockage plein ou bloqué */ }
}

function normaliser(r: Record<string, unknown>): CaseDuJour {
  const c = CASE_VIDE(String(r.jour));
  return {
    ...c,
    sommeil: typeof r.sommeil === "number" ? r.sommeil : null,
    corps: r.corps === "bien" || r.corps === "courbatures" || r.corps === "gene" ? r.corps : null,
    energie: typeof r.energie === "number" ? r.energie : null,
    forme: r.forme === "pleine" || r.forme === "moyenne" || r.forme === "petite" ? r.forme : null,
    zones: Array.isArray(r.zones) ? r.zones.filter((z): z is string => typeof z === "string") : null,
    suivi: r.suivi === "mieux" || r.suivi === "pareil" || r.suivi === "pire" ? r.suivi : null,
    choix: typeof r.choix === "string" ? r.choix : null,
    ressenti: r.ressenti === "facile" || r.ressenti === "juste" || r.ressenti === "dur" ? r.ressenti : null,
    note: typeof r.note === "string" ? r.note : null,
  };
}

/** Les cases depuis `depuis` (inclus), du plus ancien au plus récent. `null` = illisible. */
export async function lireCases(userId: string, depuis: string): Promise<CaseDuJour[] | null> {
  if (!userId) return [];
  const { data, error } = await createClient()
    .from("cases_du_jour").select(COLS).eq("user_id", userId).gte("jour", depuis).order("jour", { ascending: true });
  const locales = lireLocal(userId);
  if (error) {
    if (tableAbsente(error)) return Object.values(locales).filter((c) => c.jour >= depuis).sort((a, b) => a.jour.localeCompare(b.jour));
    console.warn("[cases du jour] lecture :", error.message);
    return null;
  }
  const lues = ((data ?? []) as Record<string, unknown>[]).map(normaliser);
  /* La table existe : ce qui attendait sur l'appareil remonte, une fois. */
  const enAttente = Object.values(locales);
  if (enAttente.length) {
    const deja = new Set(lues.map((c) => c.jour));
    const aRemonter = enAttente.filter((c) => !deja.has(c.jour));
    if (aRemonter.length) {
      const { error: e2 } = await createClient().from("cases_du_jour").upsert(aRemonter.map((c) => ({ user_id: userId, ...c })), { onConflict: "user_id,jour" });
      if (!e2) { ecrireLocal(userId, {}); lues.push(...aRemonter.filter((c) => c.jour >= depuis)); }
    } else ecrireLocal(userId, {});
  }
  return lues.sort((a, b) => a.jour.localeCompare(b.jour));
}

/** Écrit (ou complète) la case d'un jour. Rend la case écrite, ou `null` si rien n'a pris. */
export async function ecrireCase(userId: string, jour: string, champs: Partial<Omit<CaseDuJour, "jour">>): Promise<CaseDuJour | null> {
  const { data, error } = await createClient()
    .from("cases_du_jour").upsert({ user_id: userId, jour, ...champs }, { onConflict: "user_id,jour" }).select(COLS).single();
  let ecrite: CaseDuJour | null = null;
  if (error) {
    if (!tableAbsente(error)) { console.warn("[cases du jour] écriture :", error.message); return null; }
    const locales = lireLocal(userId);
    ecrite = { ...(locales[jour] ?? CASE_VIDE(jour)), ...champs, jour };
    locales[jour] = ecrite;
    ecrireLocal(userId, locales);
  } else ecrite = normaliser(data as Record<string, unknown>);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVT_CASES));
  return ecrite;
}

/** Les 5 EXP du point du matin. `true` = crédités, `false` = déjà fait ou pas possible, `null` = pas de session. */
export async function crediterMatin(): Promise<boolean | null> {
  const { data, error } = await createClient().rpc("point_du_matin_aura");
  if (error) return false;
  return data as boolean | null;
}
