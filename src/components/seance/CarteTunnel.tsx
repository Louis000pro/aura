"use client";

/* ─────────────────────────────────────────────────────────────────────
   LA CARTE DU TUNNEL (maquette « La séance, trois directions »,
   direction C « La scène », choisie par Louis le 2026-12-15).

   Le décor et le Guide prennent l'écran ; tout ce qu'on touche tient dans
   une seule carte blanche, en bas : le cadran des répétitions, l'anneau du
   repos, et la rangée revenir · l'action · passer. Elle lève la règle
   « plus aucun bouton » du 2026-12-12 : depuis le tunnel sans boutons,
   personne ne trouvait la pause ni le réglage des répétitions. Les gestes
   de l'image restent, en raccourci.

   Ces pièces ne décident rien : elles dessinent ce que le lecteur leur
   donne et lui rendent les touchers.
   ───────────────────────────────────────────────────────────────────── */

import { ChevronLeft, ChevronRight } from "lucide-react";
import { REPS_MAX } from "@/lib/saisieSerie";

export const ENCRE = {
  t0: "#1C1830",
  t1: "#3E3954",
  t2: "#5A5470",
  t3: "#6E6886",
  bloc: "#F4F3F8",
  filet: "#E2DFEC",
  violet: "#8B5CF6",
  violetEncre: "#6D4BD6",
  feuFond: "#FCEBDD",
  feuEncre: "#8A3A06",
  feuTexte: "#B8500A",
  feu: "#E8620C",
};

/** Le verre posé sur le décor : la croix, le temps, la pause. */
export const VERRE: React.CSSProperties = {
  background: "rgba(255,255,255,0.78)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  border: "1px solid rgba(255,255,255,0.9)",
  color: ENCRE.t0,
};

/* Le visage du chiffre vient de `.vy-nombre` ; la graisse se pose en ligne, où elle gagne. */
const MONO: React.CSSProperties = { lineHeight: 1, fontWeight: 800 };

/** Le cadran des répétitions : le chiffre au centre, deux voisins de
 *  chaque côté. Toucher un voisin le prend. */
export function CadranReps({ valeur, onChoisir }: { valeur: number; onChoisir: (n: number) => void }) {
  const cases = [-2, -1, 0, 1, 2].map((k) => valeur + k);
  return (
    <div role="group" aria-label={`Répétitions : ${valeur}`}
      className="flex items-center justify-between rounded-[20px] h-[78px] px-1.5" style={{ background: ENCRE.bloc }}>
      {cases.map((n, i) => {
        const k = i - 2;
        if (k === 0) {
          return (
            <span key="centre" className="w-[84px] h-[64px] rounded-2xl flex flex-col items-center justify-center"
              style={{ background: "#FFFFFF", boxShadow: `0 0 0 2px ${ENCRE.violet}` }} aria-live="polite">
              <span className="vy-nombre" style={{ ...MONO, fontSize: 36, color: ENCRE.t0 }}>{n}</span>
              <span className="text-[11px] mt-0.5" style={{ color: ENCRE.t2 }}>{n > 1 ? "reps" : "rep"}</span>
            </span>
          );
        }
        const loin = Math.abs(k) === 2;
        if (n < 0 || n > REPS_MAX) return <span key={k} className="w-[52px] h-[56px]" aria-hidden="true" />;
        return (
          <button key={k} type="button" onClick={() => onChoisir(n)} aria-label={`${n} ${n > 1 ? "répétitions" : "répétition"}`}
            className="vy-nombre w-[52px] h-[56px] cursor-pointer" style={{ ...MONO, fontSize: loin ? 20 : 26, color: loin ? ENCRE.t3 : ENCRE.t1 }}>
            {n}
          </button>
        );
      })}
    </div>
  );
}

/** Le bloc gris du chiffre, quand il ne se règle pas (chrono, cible écrite). */
export function BlocChiffre({ chiffre, sous, encre = ENCRE.t0, petit = false }: { chiffre: React.ReactNode; sous?: string; encre?: string; petit?: boolean }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-[20px] h-[78px] px-4" style={{ background: ENCRE.bloc }}>
      <span className="vy-nombre" style={{ ...MONO, fontSize: petit ? 26 : 44, color: encre }}>{chiffre}</span>
      {sous && <span className="text-[16px] font-semibold min-w-0" style={{ color: ENCRE.t2 }}>{sous}</span>}
    </div>
  );
}

/** L'anneau orange du repos, qui se vide ; « − 15 s » et « + 15 s » de chaque côté. */
export function AnneauRepos({ restant, total, texte, ajustable, onAjuster }: {
  restant: number;
  total: number;
  texte: string;
  ajustable: boolean;
  onAjuster: (sens: 1 | -1) => void;
}) {
  const C = 2 * Math.PI * 46;
  const part = total > 0 ? Math.max(0, Math.min(1, restant / total)) : 0;
  const bouton = (sens: 1 | -1) => (
    <button type="button" onClick={() => onAjuster(sens)} disabled={!ajustable || (sens < 0 && restant <= 1)}
      aria-label={sens > 0 ? "Quinze secondes de plus" : "Quinze secondes de moins"}
      className="w-[64px] h-[48px] rounded-[14px] text-[13px] font-bold cursor-pointer disabled:opacity-35 disabled:cursor-default"
      style={{ background: ENCRE.feuFond, color: ENCRE.feuEncre, visibility: ajustable ? "visible" : "hidden" }}>
      {sens > 0 ? "+ 15 s" : "− 15 s"}
    </button>
  );
  return (
    <div className="flex items-center justify-between h-[108px]">
      {bouton(-1)}
      <span className="relative block w-[108px] h-[108px]" role="timer" aria-label={`Repos : ${texte}`}>
        <svg width="108" height="108" viewBox="0 0 108 108" aria-hidden="true">
          <circle cx="54" cy="54" r="46" fill="none" stroke={ENCRE.feuFond} strokeWidth="9" />
          <circle cx="54" cy="54" r="46" fill="none" stroke={ENCRE.feu} strokeWidth="9" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - part)} transform="rotate(-90 54 54)"
            style={{ transition: "stroke-dashoffset 1s linear" }} />
        </svg>
        <span className="vy-nombre absolute inset-0 flex items-center justify-center" style={{ ...MONO, fontSize: 26, color: ENCRE.t0 }}>{texte}</span>
      </span>
      {bouton(1)}
    </div>
  );
}

/** Un petit compteur − / + : la charge, une série à corriger. */
export function Pas({ label, valeur, onCran, sansMoins = false }: {
  label: string;
  valeur: React.ReactNode;
  onCran: (sens: 1 | -1) => void;
  sansMoins?: boolean;
}) {
  const rond = "w-9 h-9 rounded-full flex items-center justify-center text-[20px] font-bold cursor-pointer disabled:opacity-35 disabled:cursor-default";
  return (
    <span className="inline-flex items-center gap-1.5" role="group" aria-label={label}>
      <button type="button" className={rond} style={{ background: "#FFFFFF", color: ENCRE.t0 }} disabled={sansMoins}
        onClick={() => onCran(-1)} aria-label={`${label} : moins`}>−</button>
      <span className="min-w-[56px] text-center text-[16px] font-bold" style={{ color: ENCRE.t0 }}>{valeur}</span>
      <button type="button" className={rond} style={{ background: "#FFFFFF", color: ENCRE.t0 }}
        onClick={() => onCran(1)} aria-label={`${label} : plus`}>+</button>
    </span>
  );
}

/** La rangée du bas : revenir, l'action du moment, passer. */
export function Commandes({ onRevenir, peutRevenir, principal, onPasser, peutPasser, libellePasser }: {
  onRevenir: () => void;
  peutRevenir: boolean;
  principal: { libelle: React.ReactNode; onClick: () => void; icone?: React.ReactNode; aria?: string };
  onPasser: () => void;
  peutPasser: boolean;
  libellePasser: string;
}) {
  const rond = "w-[52px] h-[52px] rounded-full flex items-center justify-center flex-shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-default";
  return (
    <div className="flex items-center justify-between">
      <button type="button" onClick={onRevenir} disabled={!peutRevenir} aria-label="Revenir" className={rond} style={{ background: ENCRE.bloc }}>
        <ChevronLeft size={22} strokeWidth={2.6} style={{ color: ENCRE.t0 }} />
      </button>
      <button type="button" onClick={principal.onClick} aria-label={principal.aria}
        className="flex-1 mx-3 h-[60px] min-w-0 px-3 rounded-full flex items-center justify-center gap-2.5 text-[16px] font-extrabold text-white cursor-pointer active:scale-[0.98] transition-transform"
        style={{ background: ENCRE.violet }}>
        {principal.icone}
        <span className="truncate">{principal.libelle}</span>
      </button>
      <button type="button" onClick={onPasser} disabled={!peutPasser} aria-label={libellePasser} className={rond} style={{ background: ENCRE.bloc }}>
        <ChevronRight size={22} strokeWidth={2.6} style={{ color: ENCRE.t0 }} />
      </button>
    </div>
  );
}

/** Le Guide qui parle : son visage, sa phrase, aucune carte autour. Toucher ouvre la conversation (ou reprend, en pause). */
export function LigneGuide({ visage, onClick, children }: { visage: React.ReactNode; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex gap-3 items-center text-left cursor-pointer">
      <span className="flex-shrink-0">{visage}</span>
      <span className="text-[13px] leading-relaxed" style={{ color: ENCRE.t2 }}>{children}</span>
    </button>
  );
}
