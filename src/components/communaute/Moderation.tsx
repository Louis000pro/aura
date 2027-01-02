"use client";

import { useState, useEffect } from "react";
import { Ellipsis, ShieldBan } from "lucide-react";
import { createClient } from "@/lib/supabase";
import Sheet from "./Sheet";

type Personne = { id: string; pseudo: string };
const bouton = "flex min-h-12 w-full items-center gap-2 rounded-xl px-3 text-left font-semibold active:opacity-60 disabled:opacity-50";
const erreur = "Action impossible pour le moment. Réessaie dans un instant.";

export function useContactFerme(id: string, moi: string) {
  const [etat, setEtat] = useState({ cle: "", ferme: false });
  const cle = moi + id;
  useEffect(() => {
    if (!id || !moi) return;
    let actif = true;
    async function lire() {
      const { data, error } = await createClient().rpc("contact_ferme", { personne: id });
      if (actif && !error) setEtat({ cle, ferme: data });
    }
    void lire();
    window.addEventListener("focus", lire);
    window.addEventListener("blocages", lire);
    return () => {
      actif = false;
      window.removeEventListener("focus", lire);
      window.removeEventListener("blocages", lire);
    };
  }, [cle, id, moi]);
  return etat.cle === cle && etat.ferme;
}

export function Moderation({ membres, fil, moi, fermer, children }: { fermer?: () => void; children?: React.ReactNode; membres?: Personne[]; fil?: string; moi: string }) {
  const [ouvert, ouvrir] = useState(false);
  const [liste, remplir] = useState<Personne[] | null>(null);
  const [choix, choisir] = useState<Personne | null>(null);
  const [action, changer] = useState<"bloc" | "rapport" | null>(null);
  const [motif, saisir] = useState("");
  const [info, dire] = useState("");
  const [attente, patienter] = useState(false);
  const cible = choix ?? (membres?.length === 1 ? membres[0] : null);
  const bloque = liste?.some(p => p.id === cible?.id);

  function fermerMenu() { if (fermer) fermer(); else ouvrir(false); }

  const integre = !!fermer;
  useEffect(() => {
    if (integre) void charger(moi);
  }, [integre, moi]);

  function afficher() {
    choisir(null);
    changer(null);
    saisir("");
    dire("");
    remplir(null);
    ouvrir(true);
    void charger(moi);
  }

  async function charger(moi: string) {
    const db = createClient();
    const { data, error } = await db.from("blocages").select("cible").eq("auteur", moi);
    if (error) return dire(error.code === "PGRST205" ? "Blocage indisponible sur le serveur." : erreur);
    if (!data.length) return remplir([]);
    const ids = data.map(b => b.cible);
    const profils = await db.from("profiles").select("id,pseudo").in("id", ids);
    const noms = new Map(profils.data?.map(p => [p.id, p.pseudo]));
    remplir(ids.map(id => ({ id, pseudo: noms.get(id) || "Compte bloqué" })));
  }

  async function confirmer() {
    if (!cible || attente || !action) return;
    patienter(true);
    const db = createClient();
    const { error } = action === "rapport"
      ? await db.from("signalements").insert({ cible: cible.id, fil, motif: motif.trim() })
      : bloque
        ? await db.from("blocages").delete().eq("auteur", moi).eq("cible", cible.id)
        : await db.from("blocages").insert({ cible: cible.id });
    patienter(false);
    if (error) return dire(error.code === "PGRST205" ? "Service indisponible. Aucune action enregistrée." : erreur);
    if (action === "bloc") {
      remplir(old => bloque ? (old ?? []).filter(p => p.id !== cible.id) : [...(old ?? []), cible]);
      window.dispatchEvent(new Event("blocages"));
    }
    dire(action === "rapport" ? "Signalement enregistré." : bloque ? "Compte débloqué." : "Compte bloqué.");
    changer(null);
    choisir(null);
    saisir("");
  }

  return <>
    {fermer ? null : fil ? <button aria-label="Bloquer, débloquer ou signaler" onClick={afficher} className="grid size-11 place-items-center"><Ellipsis /></button>
      : <button className={bouton} onClick={afficher}><ShieldBan size={19} />Comptes bloqués</button>}
    {(fermer || ouvert) && <Sheet onFermer={fermerMenu}>
      {!action && !choix && children}
      <div className="grid gap-2 pb-2" style={{ color: "var(--text-0)" }}>
        {(!children || action || choix) && <h2 className="break-words text-xl font-bold">{cible?.pseudo ?? (fil ? "Choisir un membre" : "Comptes bloqués")}</h2>}
        {info && <p role="status">{info}</p>}
        {!liste && !fil ? !info && <p>Chargement…</p> : !cible ? <>
          {!fil && !liste?.length && <p>Aucun compte bloqué.</p>}
          {(membres ?? liste ?? []).map(p => <button key={p.id} className={bouton} onClick={() => {
            choisir(p); dire(""); if (!fil) changer("bloc");
          }}><span className="truncate">{p.pseudo}</span>{!fil && <span className="ml-auto text-violet-600">Débloquer</span>}</button>)}
        </> : !action ? <>
          <button className={bouton} onClick={() => { changer("bloc"); dire(""); }}>{bloque ? "Débloquer" : "Bloquer"}</button>
          {fil && <button className={bouton} onClick={() => { changer("rapport"); dire(""); }}>Signaler ce compte</button>}
        </> : <>
          {action === "rapport" ? <label>Pourquoi souhaites-tu signaler ce compte ?
            <textarea className="mt-2 w-full rounded-xl border bg-transparent p-3" rows={4} maxLength={500}
              value={motif} onChange={e => saisir(e.target.value)} placeholder="Décris ce qui s’est passé…" />
          </label> : <p>{bloque ? "Retirer ton blocage de ce compte ?" : "Les messages privés et les nouvelles demandes d’amitié seront bloqués dans les deux sens. L’historique et les groupes communs resteront visibles."}</p>}
          <button className={bouton + " justify-center bg-violet-700 text-white"} disabled={attente || (action === "rapport" && !motif.trim())} onClick={confirmer}>
            {action === "rapport" ? "Envoyer le signalement" : bloque ? "Débloquer" : "Bloquer"}
          </button>
        </>}
        <button className={bouton + " justify-center"} disabled={attente} onClick={fermerMenu}>{action ? "Annuler" : "Fermer"}</button>
      </div>
    </Sheet>}
  </>;
}
