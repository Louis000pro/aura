/**
 * /api/cron/boosters — prévient quand le booster revient.
 * Appelée toutes les 15 min par pg_cron (Supabase, en-tête `x-cron-key` = BOOSTER_CRON_KEY),
 * ou à la main avec `Bearer CRON_SECRET`. Le booster revient 3 h après l'ouverture
 * (`ouvrir_booster_exercices_v4`). Une seule notification par retour (`boosters_notifies`),
 * jamais la nuit (8 h–22 h, Paris), et seulement si l'interrupteur « rappels » est allumé.
 */
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { preferencesDeLot, PAR_DEFAUT } from "@/lib/notificationPrefs";
import { iconeGuide, pousserA } from "@/lib/pushServeur";
import { enParallele, lireParLots, lireToutesLesPages } from "@/lib/lectureParLots";

const TROIS_H = 3 * 3600_000;
/* On ne relit que les ouvertures des 7 derniers jours (2026-12-03). La
   tâche tourne toutes les 15 minutes et relisait TOUTES les ouvertures de
   tout le monde depuis le premier jour : des centaines de milliers de lignes
   par passage dès quelques milliers de comptes. Seule différence : quelqu'un
   qui n'a ouvert aucun booster depuis 7 jours et a déjà été prévenu ne l'est
   pas une seconde fois (le rappel du soir s'occupe des absents). */
const FENETRE_OUVERTURES = 7 * 24 * 3600_000;

async function ouverturesBonus(admin: ReturnType<typeof createAdminClient>, ids: string[]) {
  const cles = new Set<string>();
  const { data, error } = await lireParLots(ids, (lot) => admin.from("boosters_bonus_ouverts").select("user_id,requete_id")
    .in("user_id", lot).order("user_id").order("requete_id"));
  if (error && ["PGRST205", "42P01"].includes(error.code ?? "")) return cles;
  if (error) throw error;
  for (const b of data ?? []) cles.add(b.user_id + ":" + b.requete_id);
  return cles;
}

function autorise(req: NextRequest) {
  const cle = process.env.BOOSTER_CRON_KEY;
  if (cle && req.headers.get("x-cron-key") === cle) return true;
  const secret = process.env.CRON_SECRET;
  return !!secret && req.headers.get("authorization") === `Bearer ${secret}`;
}

function heureParis() {
  return Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: "Europe/Paris" }).format(new Date()));
}

async function traiter(req: NextRequest) {
  if (!autorise(req)) return NextResponse.json({ error: "non_autorisé" }, { status: 401 });
  const h = heureParis();
  if (h < 8 || h >= 22) return NextResponse.json({ ok: true, envoyes: 0, nuit: true });

  const admin = createAdminClient();
  const { data: subs } = await lireToutesLesPages(() => admin.from("push_subscriptions").select("user_id").order("id"));
  const ids = [...new Set((subs ?? []).map(s => s.user_id as string))];
  if (!ids.length) return NextResponse.json({ ok: true, envoyes: 0 });

  const [ouverts, notifies, prefs, profils, bonus] = await Promise.all([
    lireParLots(ids, (lot) => admin.from("boosters_illimites").select("user_id, ouvert_le, requete_id").eq("cadence_3h", true)
      .gte("ouvert_le", new Date(Date.now() - FENETRE_OUVERTURES).toISOString())
      .in("user_id", lot).order("user_id").order("requete_id")),
    lireParLots(ids, (lot) => admin.from("boosters_notifies").select("user_id, dernier_envoi").in("user_id", lot).order("user_id")),
    preferencesDeLot(admin, ids),
    lireParLots(ids, (lot) => admin.from("profiles").select("id, guide_id").in("id", lot).order("id")),
    ouverturesBonus(admin, ids),
  ]);
  if (ouverts.error || notifies.error) {
    return NextResponse.json({ ok: false, error: (ouverts.error ?? notifies.error)?.message }, { status: 500 });
  }

  const dernier = new Map<string, number>();
  for (const o of ouverts.data ?? []) {
    if (bonus.has(o.user_id + ":" + o.requete_id)) continue;
    const t = Date.parse(o.ouvert_le as string);
    if (t > (dernier.get(o.user_id as string) ?? 0)) dernier.set(o.user_id as string, t);
  }
  const envoi = new Map<string, number>();
  for (const n of notifies.data ?? []) envoi.set(n.user_id as string, Date.parse(n.dernier_envoi as string));
  const guides = new Map<string, string | null>();
  if (!profils.error) for (const p of profils.data ?? []) guides.set(p.id as string, (p as { guide_id?: string | null }).guide_id ?? null);

  const maintenant = Date.now();
  let envoyes = 0;
  await enParallele(ids, 20, async (id) => {
    if (!(prefs.get(id) ?? PAR_DEFAUT).rappel) return;
    // Aucune ouverture dans la fenêtre = prêt depuis longtemps (ou jamais ouvert).
    const pret = (dernier.get(id) ?? 0) + TROIS_H;
    if (pret > maintenant) return;
    const deja = envoi.get(id);
    if (deja !== undefined && deja >= pret) return; // déjà prévenu pour ce retour
    try {
      const n = await pousserA(admin, id, {
        title: "Ton booster est prêt",
        categorie: "booster",
        body: "Un nouveau booster t’attend. Tu peux en garder jusqu’à trois.",
        url: "/",
        icon: iconeGuide(guides.get(id)),
      });
      if (n > 0) {
        envoyes += n;
        await admin.from("boosters_notifies").upsert({ user_id: id, dernier_envoi: new Date().toISOString() });
      }
    } catch { /* un compte en erreur ne bloque pas les autres */ }
  });
  return NextResponse.json({ ok: true, envoyes });
}

export const GET = traiter;
export const POST = traiter;
