/* ─────────────────────────────────────────────────────────────
   L'ouverture d'une fenêtre (modale centrée ou panneau qui monte),
   écrite une seule fois (2026-11-30, chantier « fluidité »).

   ⚠️ UNE CHAÎNE `transform`, PAS `y` NI `scale`. Pour framer-motion,
   `y` et `scale` sont des transformations indépendantes : il les
   recalcule en JavaScript à chaque image, sur le fil principal, qui est
   justement occupé à monter le contenu de la fenêtre à cet instant.
   Une chaîne `transform` (avec `opacity`) part dans une animation du
   navigateur, jouée par le compositeur : elle glisse même quand la page
   travaille.

   ⚠️ PAS DE RESSORT QUI DÉPASSE. Les fenêtres avaient chacune leur
   ressort (amortissement 22 à 28) : elles montaient trop haut puis
   redescendaient. La courbe est celle des feuilles du bas
   (`PanneauFeuille`), pour qu'une modale et une feuille se ressemblent.
   Les scènes de récompense gardent leurs rebonds : c'est voulu là-bas.
   ───────────────────────────────────────────────────────────── */

export const COURBE_FENETRE = [0.22, 1, 0.36, 1] as const;

export const FENETRE = {
  initial: { opacity: 0, transform: "translateY(24px) scale(0.97)" },
  animate: { opacity: 1, transform: "translateY(0px) scale(1)" },
  exit: { opacity: 0, transform: "translateY(14px) scale(0.98)", transition: { duration: 0.16, ease: COURBE_FENETRE } },
  transition: { duration: 0.22, ease: COURBE_FENETRE },
} as const;
