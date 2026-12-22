import { exigerAdmin } from "@/lib/adminGuard";
import { preferencesDe } from "@/lib/notificationPrefs";
import type { EvenementSuivi, SuiviAdmin } from "@/lib/adminSuivi";

const colonnesJournal = "id,user_id,cree_le,termine_le,touche_le,titre,categorie,statut,appareils,acceptes,echecs,codes_erreur";

export async function GET(req: Request) {
  const porte = await exigerAdmin(req);
  if (!porte.ok) return porte.reponse;
  const { admin } = porte;
  const params = new URL(req.url).searchParams;
  const jours = Number(params.get("jours") ?? 7);
  const limite = Number(params.get("limite") ?? 100);
  const membre = params.get("membre");
  if (![1, 7, 30].includes(jours) || !Number.isInteger(limite) || limite < 1 || limite > 1000 ||
    (membre && !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(membre))) {
    return Response.json({ error: "filtre_invalide" }, { status: 400 });
  }
  const prive = { headers: { "Cache-Control": "private, no-store" } };
  try {
    const depuis = new Date(Date.now() - jours * 86400_000).toISOString();
    const membres: SuiviAdmin["membres"] = [];
    for (let i = 0; ; i += 500) {
      const { data, error } = await admin.from("profiles").select("id,pseudo,guide_id").order("id").range(i, i + 499).abortSignal(req.signal);
      if (error) throw error;
      membres.push(...data ?? []);
      if (!data || data.length < 500) break;
    }
    // Les rappels et essais de l'ancienne fonctionnalité restent archivés.
    const lireJournal = () => admin.from("journal_push").select(colonnesJournal)
      .neq("categorie", "booster").neq("titre", "Ton booster est prêt");
    let qJournal = lireJournal().gte("cree_le", depuis);
    let qClics = lireJournal().gte("touche_le", depuis);
    if (membre) {
      qJournal = qJournal.eq("user_id", membre); qClics = qClics.eq("user_id", membre);
    }
    const [journal, clics] = await Promise.all([
      qJournal.order("cree_le", { ascending: false }).order("id").limit(limite + 1).abortSignal(req.signal),
      qClics.order("touche_le", { ascending: false }).order("id").limit(limite + 1).abortSignal(req.signal),
    ]);
    const avertissements: string[] = [];
    const erreurJournal = journal.error ?? clics.error;
    if (erreurJournal && !["PGRST205", "42P01"].includes(erreurJournal.code)) avertissements.push("Le journal des notifications n’a pas pu être lu.");
    const noms = new Map(membres.map(m => [m.id, m.pseudo || "Un membre"]));
    const evenements: EvenementSuivi[] = [];
    const ajouter = (e: Omit<EvenementSuivi, "pseudo">) => evenements.push({ ...e, pseudo: noms.get(e.user_id) ?? "Compte supprimé" });
    const notifications = [...new Map([...(journal.data ?? []), ...(clics.data ?? [])].map(p => [p.id, p])).values()];
    for (const p of notifications) {
      const statut = p.statut === "preparation" ? "Résultat d’envoi non confirmé" : p.statut === "sans_appareil" ? "Aucun appareil abonné" :
        `${p.acceptes} envoi(s) accepté(s) · ${p.echecs} échec(s)`;
      if (p.cree_le >= depuis) ajouter({ id: "push:" + p.id, user_id: p.user_id, quand: p.termine_le ?? p.cree_le, type: "push", titre: p.titre,
        detail: statut + (p.codes_erreur?.length ? " · Code(s) " + p.codes_erreur.join(", ") : "") + " · Réception non confirmée" });
      if (p.touche_le && p.touche_le >= depuis) ajouter({ id: "clic:" + p.id, user_id: p.user_id, quand: p.touche_le, type: "clic",
        titre: "Notification touchée", detail: p.titre + " · Heure d’enregistrement serveur" });
    }
    evenements.sort((a, b) => Date.parse(b.quand) - Date.parse(a.quand) || a.id.localeCompare(b.id));
    let fiche: SuiviAdmin["fiche"] = null;
    if (membre) {
      const [prefs, subs] = await Promise.all([
        preferencesDe(admin, membre),
        admin.from("push_subscriptions").select("user_id", { count: "exact", head: true }).eq("user_id", membre),
      ]);
      fiche = { rappel: prefs.rappel, appareils: subs.error ? null : subs.count };
    }
    return Response.json({ evenements: evenements.slice(0, limite), suite: evenements.length > limite ||
      [journal, clics].some(r => (r.data?.length ?? 0) > limite),
      journalActif: !erreurJournal, avertissements, membres, fiche } satisfies SuiviAdmin, prive);
  } catch {
    return Response.json({ error: "suivi_indisponible" }, { ...prive, status: 503 });
  }
}
