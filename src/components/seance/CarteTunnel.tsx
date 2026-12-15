"use client";

/* ─────────────────────────────────────────────────────────────────────
   LA CARTE DU TUNNEL (maquette « La séance, trois directions »,
   direction C « La scène », choisie par Louis le 2026-12-15).

   Le décor et le Guide prennent l'écran ; tout ce qu'on touche tient dans
   une seule carte claire, en bas, bord à bord (maquette de Louis du
   2026-12-15) : le nom en très grand, « Exercice 1 sur 5 » en violet, le
   compteur − 7 + avec sa règle, le Guide qui parle, puis la rangée
   ‹ SÉRIE FAITE ›. Elle lève la règle
   « plus aucun bouton » du 2026-12-12 : depuis le tunnel sans boutons,
   personne ne trouvait la pause ni le réglage des répétitions. Les gestes
   de l'image restent, en raccourci.

   Ces pièces ne décident rien : elles dessinent ce que le lecteur leur
   donne et lui rendent les touchers.
   ───────────────────────────────────────────────────────────────────── */

import { ChevronLeft, ChevronRight } from "lucide-react";

export const DEGRADE_LED = "linear-gradient(105deg, #7833D9, #A126BF 56%, #BD247F)";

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

/** Le verre sombre posé sur le décor : la croix et la pause. */
export const VERRE: React.CSSProperties = {
  background: "rgba(28,20,48,0.46)",
  backdropFilter: "blur(10px)",
  WebkitBackdropFilter: "blur(10px)",
  border: "1px solid rgba(255,255,255,0.16)",
  color: "#FFFFFF",
};

/** Le fond de la carte : un blanc qui tire vers le lavande. */
export const FOND_CARTE = "linear-gradient(180deg, #FBF9FF 0%, #F2ECFD 100%)";
const LAVANDE = "#E9E1FB";

/* Le visage du chiffre vient de `.vy-nombre` ; la graisse se pose en ligne, où elle gagne. */
const MONO: React.CSSProperties = { lineHeight: 1, fontWeight: 800 };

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
      <button type="button" className={rond} style={{ background: "#FFFFFF", color: ENCRE.violetEncre }} disabled={sansMoins}
        onClick={() => onCran(-1)} aria-label={`${label} : moins`}>−</button>
      <span className="min-w-[56px] text-center text-[16px] font-bold" style={{ color: ENCRE.t0 }}>{valeur}</span>
      <button type="button" className={rond} style={{ background: "#FFFFFF", color: ENCRE.violetEncre }}
        onClick={() => onCran(1)} aria-label={`${label} : plus`}>+</button>
    </span>
  );
}

/** La ligne au-dessus du compteur : « Répétitions » à gauche, « Objectif 6 à 8 » à droite. */
export function TeteCompteur({ titre, detail, droite, encreDroite = ENCRE.violetEncre }: { titre: string; detail?: string; droite?: React.ReactNode; encreDroite?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-1">
      <span className="text-[16px] font-extrabold" style={{ color: ENCRE.t0 }}>
        {titre}{detail && <span className="text-[13px] font-semibold" style={{ color: ENCRE.t3 }}> · {detail}</span>}
      </span>
      {droite && <span className="text-[16px] font-extrabold text-right" style={{ color: encreDroite }}>{droite}</span>}
    </div>
  );
}

/** Un rond blanc à côté du chiffre : − et +, ou − 15 s et + 15 s. */
export function RondCote({ children, onClick, aria, disabled = false }: { children: React.ReactNode; onClick: () => void; aria: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={aria}
      className="w-[56px] h-[56px] rounded-full flex-shrink-0 flex items-center justify-center font-bold cursor-pointer disabled:opacity-35 disabled:cursor-default active:scale-95 transition-transform"
      style={{ background: "#FFFFFF", color: ENCRE.violetEncre }}>
      {children}
    </button>
  );
}

/** Le compteur : le chiffre en très grand, un rond de chaque côté, et la
 *  règle dessous (seulement quand le chiffre se règle). */
export function Compteur({ chiffre, sous, encre = ENCRE.t0, gauche, droite, regle = false, petit = false }: {
  chiffre: React.ReactNode;
  sous?: string;
  encre?: string;
  gauche?: React.ReactNode;
  droite?: React.ReactNode;
  regle?: boolean;
  petit?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-[26px] h-[112px] px-3" style={{ background: LAVANDE }}>
      <span className="w-[56px] flex justify-center">{gauche}</span>
      <span className="flex-1 min-w-0 flex flex-col items-center justify-center" aria-live="polite">
        <span className="flex items-baseline gap-2">
          <span className="vy-nombre" style={{ ...MONO, fontSize: petit ? 34 : 58, color: encre }}>{chiffre}</span>
          {sous && <span className="text-[13px] font-semibold" style={{ color: ENCRE.t2 }}>{sous}</span>}
        </span>
        {regle && (
          <svg width="150" height="20" viewBox="0 0 150 20" className="mt-1.5" aria-hidden="true">
            {Array.from({ length: 17 }, (_, i) => {
              const centre = i === 8;
              const moyen = i % 4 === 0;
              const h = centre ? 20 : moyen ? 14 : 10;
              return <rect key={i} x={i * 9 + 2 - (centre ? 1 : 0)} y={centre ? 0 : 20 - h - 3} width={centre ? 4 : 2} height={h} rx="1.5"
                fill={centre ? ENCRE.violet : "#B9A3F0"} opacity={centre ? 1 : 0.8} />;
            })}
          </svg>
        )}
      </span>
      <span className="w-[56px] flex justify-center">{droite}</span>
    </div>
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
  const rond = "w-[54px] h-[54px] rounded-full flex items-center justify-center flex-shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-default";
  return (
    <div className="flex items-center justify-between">
      <button type="button" onClick={onRevenir} disabled={!peutRevenir} aria-label="Revenir" className={rond} style={{ background: LAVANDE }}>
        <ChevronLeft size={24} strokeWidth={2.6} style={{ color: ENCRE.violetEncre }} />
      </button>
      <button type="button" onClick={principal.onClick} aria-label={principal.aria}
        className="flex-1 mx-3 h-[62px] min-w-0 px-3 rounded-full flex items-center justify-center gap-3 text-[20px] font-black uppercase tracking-tight text-white cursor-pointer active:scale-[0.98] transition-transform"
        style={{ background: DEGRADE_LED, boxShadow: "0 4px 14px #BD36B72B", fontVariationSettings: "var(--w-voix)" }}>
        {principal.icone}
        <span className="truncate">{principal.libelle}</span>
      </button>
      <button type="button" onClick={onPasser} disabled={!peutPasser} aria-label={libellePasser} className={rond} style={{ background: LAVANDE }}>
        <ChevronRight size={24} strokeWidth={2.6} style={{ color: ENCRE.violetEncre }} />
      </button>
    </div>
  );
}

/** Le Guide qui parle : son visage, son prénom, sa phrase. Toucher ouvre la conversation. */
export function LigneGuide({ visage, nom, onClick, children }: { visage: React.ReactNode; nom?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex gap-3.5 items-center text-left cursor-pointer px-1">
      <span className="flex-shrink-0 rounded-full overflow-hidden flex items-center justify-center" style={{ width: 58, height: 58, background: LAVANDE }}>{visage}</span>
      <span className="flex flex-col min-w-0">
        {nom && <span className="text-[16px] font-extrabold" style={{ color: ENCRE.violetEncre }}>{nom}</span>}
        <span className="text-[13px] leading-snug" style={{ color: ENCRE.t1 }}>{children}</span>
      </span>
    </button>
  );
}
