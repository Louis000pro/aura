/* ════════════════════════════════════════════════════════════════════
   UNE VALEUR QUI CHANGE (Louis, 2026-11-29 : « l'ancien barré en dessous
   du nouveau, et il faut en faire presque une généralité »).

   La nouvelle valeur en grand, l'ancienne barrée juste dessous. C'est la
   forme de toute valeur que Vaiiya change : une durée, un nombre
   d'exercices, des séries. Ne pas réécrire « Avant : 48 min » en texte.
   ════════════════════════════════════════════════════════════════════ */

export default function ValeurChangee({ neuf, ancien, aGauche = false }: { neuf: string; ancien: string; aGauche?: boolean }) {
  return (
    <span
      style={{ display: "inline-flex", flexDirection: "column", alignItems: aGauche ? "flex-start" : "flex-end", lineHeight: 1.05, flexShrink: 0 }}
      aria-label={`${neuf}, au lieu de ${ancien}`}
    >
      <span className="vy-nombre" style={{ fontSize: 20, fontWeight: 800, whiteSpace: "nowrap", color: "var(--text-0)" }}>{neuf}</span>
      <s className="vy-nombre" style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", color: "var(--text-2)", marginTop: 2 }}>{ancien}</s>
    </span>
  );
}
