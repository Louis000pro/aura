"use client";

import { useEffect, useRef, useState } from "react";
import { FONDU_POSE_MS, type Genre } from "@/lib/exerciseGuides";
import { useAnimationGuide } from "@/hooks/useAnimationGuide";

/* ════════════════════════════════════════════════════════════════════
   La vignette animée d'un exercice, pour les listes (bibliothèque,
   séance en cours de création).

   Deux différences avec ExerciseGuide, qui vit dans le tunnel :
   • les frames ne sont montées QUE si la vignette est à l'écran. Une
     grille de cent exos ferait sinon des centaines de requêtes d'un coup.
   • l'animation est décalée d'une carte à l'autre (`delay`) : cent
     personnages qui changent de pose à la même milliseconde, ça clignote.

   Pas de sprite pour ce nom : on garde la place avec un halo violet, la
   même règle que dans le tunnel (jamais d'image hors sujet).
   ════════════════════════════════════════════════════════════════════ */
export default function ExerciseThumb({
  name,
  size = 84,
  delay = 0,
  genre,
}: {
  name: string;
  size?: number;
  delay?: number;
  genre?: Genre;
}) {
  const anim = useAnimationGuide(name, genre);
  const boite = useRef<HTMLDivElement>(null);
  /* Navigateur sans IntersectionObserver : on affiche tout de suite. */
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");
  const [tic, setTic] = useState(0);
  /* Les poses restent montées une fois vues, mais la boucle ne tourne que
     tant que la vignette est près de l’écran (2026-11-30) : dans la
     bibliothèque, après un défilement, les cent personnages tournaient
     tous en même temps, chacun avec son rendu toutes les 0,9 s. */
  const [enVue, setEnVue] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const el = boite.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      entries => {
        const vue = entries.some(e => e.isIntersecting);
        setEnVue(vue);
        if (vue) setVisible(true);
      },
      { rootMargin: "240px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !enVue || !anim || anim.ordre.length < 2) return;
    if (typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let boucle: ReturnType<typeof setInterval> | null = null;
    const depart = setTimeout(() => {
      boucle = setInterval(() => setTic(n => n + 1), anim.tempo);
    }, delay % anim.tempo);
    return () => { clearTimeout(depart); if (boucle) clearInterval(boucle); };
  }, [visible, enVue, anim, delay]);
  const frame = anim ? anim.ordre[tic % anim.ordre.length] : 0;

  return (
    <div
      ref={boite}
      className="relative flex-shrink-0 flex items-end justify-center overflow-hidden"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          borderRadius: "50%",
          background: "radial-gradient(circle at 50% 45%, rgba(139,92,246,0.18), transparent 66%)",
        }}
      />
      {visible && anim && anim.poses.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-contain"
          style={{ opacity: i === frame ? 1 : 0, transition: `opacity ${FONDU_POSE_MS}ms linear` }}
        />
      ))}
    </div>
  );
}
