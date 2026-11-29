"use client";

/* ════════════════════════════════════════════════════════════════════
   TES JOURS · LA PAGE DE L'ANNÉE (point du matin, GO du 2026-11-29)

   Les treize dernières semaines, une case par jour, en deux vues :
   · Séances : un jour avec une séance est plein (teal) ;
   · Forme : la forme du matin (pleine, moyenne, petite).
   Toucher une case rouvre la journée : le matin, la séance, le ressenti,
   la note.

   ⚠️ UN JOUR SANS RÉPONSE RESTE UN PETIT POINT GRIS, JAMAIS UNE CASE
   ROUGE : on montre ce qui a été fait, pas ce qui manque.
   ════════════════════════════════════════════════════════════════════ */

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import FeuilleBas from "@/components/semaine/FeuilleBas";
import { decaler } from "@/lib/projection";
import { LIBELLE_FORME, LIBELLE_RESSENTI, type CaseDuJour } from "@/lib/pointDuMatin";
import { EVT_CASES, lireCases } from "@/lib/pointDuMatinBase";
import type { SeanceFaite } from "@/lib/vueProgres";

const SEMAINES = 13;
const JOURS = ["L", "M", "M", "J", "V", "S", "D"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const NOMS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

function lundiDe(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`).getUTCDay();
  return decaler(ymd, -((d + 6) % 7));
}
function dateLongue(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  return `${NOMS[d.getUTCDay()]} ${d.getUTCDate() === 1 ? "1er" : d.getUTCDate()} ${MOIS[d.getUTCMonth()]}`;
}

const COULEUR_FORME = { pleine: "#2BD4A0", moyenne: "#F5B120", petite: "#E8620C" } as const;

export default function TesJours({ userId, aujourdhui, seances }: { userId: string; aujourdhui: string; seances: SeanceFaite[] }) {
  const [vue, setVue] = useState<"seances" | "forme">("seances");
  const [cases, setCases] = useState<CaseDuJour[] | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const debut = useMemo(() => decaler(lundiDe(aujourdhui), -7 * (SEMAINES - 1)), [aujourdhui]);

  useEffect(() => {
    let vivant = true;
    const lire = () => { void lireCases(userId, debut).then((c) => { if (vivant && c) setCases(c); }); };
    lire();
    window.addEventListener(EVT_CASES, lire);
    return () => { vivant = false; window.removeEventListener(EVT_CASES, lire); };
  }, [userId, debut]);

  const parJour = useMemo(() => new Map((cases ?? []).map((c) => [c.jour, c])), [cases]);
  const minutesParJour = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of seances) m.set(s.jour, (m.get(s.jour) ?? 0) + s.minutes);
    return m;
  }, [seances]);
  const jours = useMemo(() => Array.from({ length: SEMAINES * 7 }, (_, i) => decaler(debut, i)), [debut]);
  const nbSeances = jours.filter((j) => minutesParJour.has(j)).length;
  const nbMatins = jours.filter((j) => parJour.get(j)?.forme).length;

  const c = ouvert ? parJour.get(ouvert) ?? null : null;
  const minutes = ouvert ? minutesParJour.get(ouvert) ?? 0 : 0;

  return (
    <section className="mt-8" aria-label="Tes jours">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h3 className="vy-sous" style={{ color: "var(--text-0)" }}>Tes jours</h3>
        <span className="text-[13px]" style={{ color: "var(--text-2)" }}>
          {vue === "seances" ? `${nbSeances} jour${nbSeances > 1 ? "s" : ""} avec une séance` : `${nbMatins} matin${nbMatins > 1 ? "s" : ""} notés`}
        </span>
      </div>
      <div className="mb-3 grid grid-cols-2 rounded-full p-[3px]" style={{ background: "rgba(var(--tint-violet-rgb),0.7)" }}>
        {(["seances", "forme"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setVue(v)}
            className="min-h-[36px] rounded-full text-[13px] font-bold cursor-pointer"
            style={vue === v ? { background: "rgb(var(--surface-rgb))", color: "var(--text-0)", boxShadow: "var(--ombre-pose)" } : { color: "var(--text-2)" }}>
            {v === "seances" ? "Séances" : "Forme du matin"}
          </button>
        ))}
      </div>
      <div className="grid gap-[5px]" style={{ gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
        {JOURS.map((l, i) => (
          <span key={i} className="text-center text-[11px] font-semibold" style={{ color: "var(--text-3)" }}>{l}</span>
        ))}
        {jours.map((j) => {
          const futur = j > aujourdhui;
          const forme = parJour.get(j)?.forme ?? null;
          const plein = vue === "seances" ? minutesParJour.has(j) : !!forme;
          const fond = !plein ? "transparent" : vue === "seances" ? "#2BD4A0" : COULEUR_FORME[forme!];
          return (
            <button key={j} type="button" disabled={futur} onClick={() => setOuvert(j)}
              aria-label={dateLongue(j)}
              className="relative grid aspect-square place-items-center rounded-[7px] cursor-pointer disabled:cursor-default"
              style={{ background: fond, outline: j === aujourdhui ? "2px solid #8B5CF6" : "none", outlineOffset: 1 }}>
              {!plein && !futur && <i className="block h-[4px] w-[4px] rounded-full" style={{ background: "rgba(var(--text-3-rgb),0.45)" }} />}
            </button>
          );
        })}
      </div>
      {vue === "forme" && (
        <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] font-semibold" style={{ color: "var(--text-2)" }}>
          {(["pleine", "moyenne", "petite"] as const).map((f) => (
            <span key={f} className="inline-flex items-center gap-1.5">
              <i className="block h-[10px] w-[10px] rounded-[3px]" style={{ background: COULEUR_FORME[f] }} />{LIBELLE_FORME[f]}
            </span>
          ))}
        </div>
      )}

      {ouvert && (
        <FeuilleBas onClose={() => setOuvert(null)}>
          <div className="px-5 pb-8 pt-1">
            <div className="flex items-center justify-between">
              <h3 className="vy-titre first-letter:uppercase" style={{ color: "var(--text-0)" }}>{dateLongue(ouvert)}</h3>
              <button type="button" onClick={() => setOuvert(null)} aria-label="Fermer"
                className="flex h-10 w-10 items-center justify-center rounded-full cursor-pointer" style={{ color: "var(--text-1)" }}>
                <X size={20} />
              </button>
            </div>
            <div className="mt-3 flex flex-col">
              <Ligne label="Le matin" valeur={c?.forme ? LIBELLE_FORME[c.forme] : "Pas de point du matin"} />
              {c?.zones?.length ? <Ligne label="Une gêne" valeur={c.zones.join(", ")} /> : null}
              <Ligne label="La séance" valeur={minutes > 0 ? `${minutes} min${c?.ressenti ? ` · ${LIBELLE_RESSENTI[c.ressenti]}` : ""}` : "Jour calme"} />
              {c?.note && <Ligne label="Ta note" valeur={c.note} />}
            </div>
          </div>
        </FeuilleBas>
      )}
    </section>
  );
}

function Ligne({ label, valeur }: { label: string; valeur: string }) {
  return (
    <div className="py-2.5" style={{ borderBottom: "1px solid rgba(var(--text-3-rgb),0.14)" }}>
      <span className="block text-[11px] font-semibold" style={{ color: "var(--text-2)" }}>{label}</span>
      <span className="block text-[16px]" style={{ color: "var(--text-0)" }}>{valeur}</span>
    </div>
  );
}
