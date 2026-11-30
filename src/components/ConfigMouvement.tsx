"use client";

import { MotionConfig } from "framer-motion";

/* Le réglage « réduire les animations » du téléphone vaut pour TOUTES les
   animations de framer-motion (2026-11-30). `globals.css` coupait déjà les
   animations CSS ; celles de framer-motion, jouées en JavaScript, passaient
   au travers, sauf là où un écran le lisait lui-même. Avec `reducedMotion:
   "user"`, les déplacements et les changements de taille sont sautés, les
   fondus restent. */
export default function ConfigMouvement({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
