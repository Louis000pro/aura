"use client";

import { useMemo } from "react";
import { useGuideActif } from "@/context/GuideContext";
import { animationDe, type AnimationGuide, type Genre } from "@/lib/exerciseGuides";

/** Les poses à jouer pour un exo, avec le Guide de la personne (Nora ou Sasha)
    dès qu'il est connu. Tant qu'il ne l'est pas, l'ancien démonstrateur.
    Un Guide gardé sur l'appareil est connu dès le premier rendu (GuideContext). */
export function useAnimationGuide(name: string, genre?: Genre): AnimationGuide | null {
  const id = useGuideActif().guide ?? null;
  return useMemo(() => animationDe(name, id, genre), [name, id, genre]);
}
