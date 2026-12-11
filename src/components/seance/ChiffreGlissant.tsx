"use client";

/* ─────────────────────────────────────────────────────────────────────
   UN CHIFFRE QU'ON RÈGLE AU DOIGT (maquette « Le tunnel sans boutons »,
   GO de Louis le 2026-12-12).

   On le fait glisser vers le haut pour monter, vers le bas pour descendre,
   un cran tous les 16 px : les répétitions, la charge, le repos, une série
   à corriger. Il remplace les crayons, « + 15 s » et « Corriger ». Rien ne
   l'annonce : on le découvre en tâtonnant, comme le reste du tunnel.

   Au clavier, c'est un champ à flèches (`role="spinbutton"`) : haut et
   bas règlent d'un cran.
   ───────────────────────────────────────────────────────────────────── */

import { useRef } from "react";
import { PAS_CHIFFRE } from "@/lib/gestesTunnel";

function vibrer(ms: number) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try { navigator.vibrate(ms); } catch { /* ignore */ }
  }
}

export default function ChiffreGlissant({ children, onCran, label, valeur, className, style, actif = true }: {
  children: React.ReactNode;
  /** Un cran : +1 vers le haut, -1 vers le bas. */
  onCran: (sens: 1 | -1) => void;
  /** Ce que le chiffre règle, pour un lecteur d'écran (« Répétitions »). */
  label: string;
  /** La valeur lue, pour un lecteur d'écran (« 12 », « 60 kg »). */
  valeur: string;
  className?: string;
  style?: React.CSSProperties;
  /** Faux : le chiffre s'affiche sans se régler. */
  actif?: boolean;
}) {
  const geste = useRef<{ id: number; y0: number; crans: number } | null>(null);

  if (!actif) return <span className={className} style={style}>{children}</span>;

  return (
    <span
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuetext={valeur}
      className={className}
      style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none", cursor: "ns-resize", display: "inline-flex", ...style }}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        e.stopPropagation();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
        geste.current = { id: e.pointerId, y0: e.clientY, crans: 0 };
      }}
      onPointerMove={(e) => {
        const g = geste.current;
        if (!g || g.id !== e.pointerId) return;
        const voulu = Math.trunc((g.y0 - e.clientY) / PAS_CHIFFRE);
        while (g.crans < voulu) { g.crans++; onCran(1); vibrer(4); }
        while (g.crans > voulu) { g.crans--; onCran(-1); vibrer(4); }
      }}
      onPointerUp={(e) => { if (geste.current?.id === e.pointerId) geste.current = null; e.stopPropagation(); }}
      onPointerCancel={() => { geste.current = null; }}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp") { e.preventDefault(); onCran(1); }
        else if (e.key === "ArrowDown") { e.preventDefault(); onCran(-1); }
      }}
    >
      {children}
    </span>
  );
}
