"use client";

/* ════════════════════════════════════════════════════════════════════
   LA CASE DU JOUR, EN FIN DE SÉANCE (GO de Louis, 2026-11-29)

   Deux gestes facultatifs sous les chiffres de la séance :
   · « C'était comment ? » : facile, juste bien, dur. Un toucher.
   · « Ta note » : une phrase pour soi. Personne d'autre ne la lit, et
     elle n'est jamais envoyée au coach.
   Puis la phrase qui relie le matin et le soir.

   ⚠️ L'ÉCRAN DE FIN EST CLAIR : encres écrites en dur, comme ses voisins
   de `FinDeSeance.tsx`.
   ════════════════════════════════════════════════════════════════════ */

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { todayYmd } from "@/lib/planning";
import { phraseSoir, type CaseDuJour, type Ressenti } from "@/lib/pointDuMatin";
import { ecrireCase, lireCases } from "@/lib/pointDuMatinBase";

const ENCRE = { t1: "#1F1B2E", t2: "#6B6580", lav: "#6B4BD6" };
const RESSENTIS: { v: Ressenti; l: string }[] = [{ v: "facile", l: "Facile" }, { v: "juste", l: "Juste bien" }, { v: "dur", l: "Dur" }];

export default function CaseDuJourFin({ userId }: { userId: string }) {
  const jour = todayYmd();
  const [cas, setCas] = useState<CaseDuJour | null>(null);
  const [ressenti, setRessenti] = useState<Ressenti | null>(null);
  const [note, setNote] = useState("");
  const [noteGardee, setNoteGardee] = useState(false);

  useEffect(() => {
    let vivant = true;
    void lireCases(userId, jour).then((c) => {
      const d = c?.find((x) => x.jour === jour) ?? null;
      if (!vivant || !d) return;
      setCas(d);
      setRessenti(d.ressenti);
      if (d.note) { setNote(d.note); setNoteGardee(true); }
    });
    return () => { vivant = false; };
  }, [userId, jour]);

  const choisir = (r: Ressenti) => {
    setRessenti(r);
    void ecrireCase(userId, jour, { ressenti: r }).then((c) => { if (c) setCas(c); });
  };
  const garderNote = () => {
    const t = note.trim().slice(0, 280);
    if (!t) return;
    setNoteGardee(true);
    void ecrireCase(userId, jour, { note: t });
  };

  const phrase = phraseSoir(cas ?? { jour, sommeil: null, corps: null, energie: null, forme: null, zones: null, suivi: null, choix: null, ressenti, note: null }, true);

  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }}
      className="w-full mt-4 text-left"
      style={{ borderRadius: "var(--r-bloc)", background: "rgba(255,255,255,0.72)", border: "1px solid rgba(31,27,46,0.08)" }}>
      <div className="px-3.5 pt-3 pb-3">
        <p className="text-[13px] font-bold" style={{ color: ENCRE.t1 }}>C’était comment&nbsp;?</p>
        <div className="grid grid-cols-3 gap-2 mt-2">
          {RESSENTIS.map((r) => (
            <button key={r.v} type="button" onClick={() => choisir(r.v)}
              className="min-h-[44px] rounded-[var(--r-controle)] text-[13px] font-bold cursor-pointer"
              style={ressenti === r.v
                ? { background: "linear-gradient(135deg, #8B5CF6, #C13BC1)", color: "#fff", border: "1px solid transparent" }
                : { background: "#fff", color: ENCRE.t1, border: "1px solid rgba(139,92,246,0.22)" }}>
              {r.l}
            </button>
          ))}
        </div>
      </div>
      <div className="px-3.5 py-3" style={{ borderTop: "1px solid rgba(31,27,46,0.08)" }}>
        {noteGardee ? (
          <button type="button" onClick={() => setNoteGardee(false)} className="w-full text-left cursor-pointer">
            <span className="block text-[11px] font-bold" style={{ color: ENCRE.lav }}>Ta note</span>
            <span className="block text-[16px] mt-0.5" style={{ color: ENCRE.t1 }}>{note}</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={280}
              onKeyDown={(e) => { if (e.key === "Enter") garderNote(); }}
              placeholder="Ta note, pour toi seulement…" aria-label="Ta note du jour"
              className="flex-1 min-w-0 rounded-[var(--r-controle)] px-3 min-h-[44px] text-[16px] outline-none"
              style={{ background: "#fff", color: ENCRE.t1, border: "1px solid rgba(31,27,46,0.12)" }} />
            {note.trim() && (
              <button type="button" onClick={garderNote} className="flex-shrink-0 min-h-[44px] px-3 text-[13px] font-bold cursor-pointer" style={{ color: ENCRE.lav }}>
                Garder
              </button>
            )}
          </div>
        )}
        <p className="text-[11px] mt-1.5" style={{ color: ENCRE.t2 }}>Personne d’autre ne la lit, et elle n’est pas envoyée au coach.</p>
      </div>
      {(cas?.forme || ressenti) && (
        <p className="px-3.5 pb-3 text-[13px]" style={{ color: ENCRE.t2 }}>{phrase}</p>
      )}
    </motion.section>
  );
}
