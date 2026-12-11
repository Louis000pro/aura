"use client";

import { useState, useEffect } from "react";
import { FONDU_POSE_MS, type Genre } from "@/lib/exerciseGuides";
import { useAnimationGuide } from "@/hooks/useAnimationGuide";

/* ════════════════════════════════════════════════════════════════════
   Le personnage-guide d'un exo : rejoue le geste en fondu-enchaîné quand
   des poses existent (cf. src/lib/exerciseGuides.ts, `animationDe`),
   sinon un halo violet épuré — JAMAIS de photo hors-sujet pendant l'effort.

   Avec un Guide choisi, ce sont les poses de Nora ou de Sasha
   (public/entrainement/mouvements/), jouées en aller-retour à 0,6 s par
   pose. Sans Guide résolu, l'ancien démonstrateur
   (public/entrainement/guides/).
   ════════════════════════════════════════════════════════════════════ */
export default function ExerciseGuide({
  name,
  genre,
  loading = "eager",
  compact = false,
}: {
  name: string;
  genre?: Genre;
  loading?: "eager" | "lazy";
  compact?: boolean;
}) {
  const anim = useAnimationGuide(name, genre);
  const [tic, setTic] = useState(0);

  useEffect(() => {
    setTic(0);
    if (!anim || anim.ordre.length < 2) return;
    if (typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setTic(n => n + 1), anim.tempo);
    return () => clearInterval(t);
  }, [anim]);
  const frame = anim ? anim.ordre[tic % anim.ordre.length] : 0;

  /* Halo violet — place réservée au personnage (fallback épuré). */
  const halo = (
    <div className="pointer-events-none absolute left-1/2 -translate-x-1/2"
      style={{
        top: "1%",
        width: compact ? 116 : 300,
        height: compact ? 116 : 300,
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(139,92,246,0.16), transparent 62%)",
      }} />
  );

  if (!anim) return halo;

  return (
    <div className="relative z-[1] flex justify-center mt-1" style={{ height: compact ? 72 : 176 }} aria-hidden>
      {halo}
      {anim.poses.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt="" loading={loading} decoding="async"
          className="absolute top-0 h-full w-auto object-contain"
          style={{ opacity: i === frame ? 1 : 0, transition: `opacity ${FONDU_POSE_MS}ms linear` }} />
      ))}
    </div>
  );
}
