"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, BookOpen, Check, Clock, X } from "lucide-react";
import { lockBodyModal } from "@/lib/bodyModal";
import PoigneeFeuille, { PanneauFeuille } from "@/components/PoigneeFeuille";
import type { AdviceArticle } from "@/lib/adviceArticles";
import { useGuideActif } from "@/context/GuideContext";
import { photoDuGuide } from "@/lib/photosGuide";

export default function AdviceReaderSheet({
  article,
  onClose,
}: {
  article: AdviceArticle;
  onClose: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  /* La barre de lecture s’écrit DIRECTEMENT (2026-11-30) : un état React ici
     redessinait tout l’article à chaque pixel de défilement. */
  const barre = useRef<HTMLDivElement>(null);
  const { guide } = useGuideActif();

  useEffect(() => {
    const unlockBody = lockBodyModal();
    document.body.classList.add("advice-reader-open");
    return () => {
      document.body.classList.remove("advice-reader-open");
      unlockBody();
    };
  }, []);

  const updateProgress = () => {
    const node = scroller.current;
    if (!node) return;
    const available = node.scrollHeight - node.clientHeight;
    const part = available <= 0 ? 1 : Math.min(1, Math.max(0, node.scrollTop / available));
    if (barre.current) barre.current.style.transform = `scaleX(${part})`;
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[155] flex items-end md:items-center justify-center md:p-4"
      style={{ background: "rgba(8,5,16,.7)" }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <PanneauFeuille
        onFermer={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`advice-title-${article.id}`}
        className="relative w-full max-w-lg h-[100dvh] md:h-[92dvh] md:rounded-[30px] overflow-hidden flex flex-col"
        style={{
          background: "rgb(var(--surface-rgb))",
          border: "1px solid rgba(var(--accent-rgb),0.18)",
          boxShadow: "0 -10px 40px rgba(20, 16, 40, .12)",
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="absolute top-0 inset-x-0 h-[3px] z-30" style={{ background: "rgba(255,255,255,0.12)" }}>
          <div
            ref={barre}
            className="h-full w-full origin-left transition-transform duration-150"
            style={{ transform: "scaleX(0)", background: "#2BD4A0" }}
          />
        </div>

        <PoigneeFeuille onFermer={onClose} couleur="#FFFFFF" libelle="Fermer le cours"
          className="md:hidden absolute left-1/2 -translate-x-1/2 z-30 !w-28 !h-9 top-[env(safe-area-inset-top)]" />

        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onClose}
          className="absolute z-30 top-[calc(env(safe-area-inset-top)+14px)] md:top-4 right-4 h-9 px-3 rounded-full flex items-center justify-center gap-1.5 text-white"
          style={{
            background: "var(--verre-photo)",
            border: "1px solid var(--verre-photo-bord)",
            backdropFilter: "blur(16px) saturate(170%)", WebkitBackdropFilter: "blur(16px) saturate(170%)",
          }}
          aria-label="Fermer le cours"
        >
          <X size={16} strokeWidth={2.2} />
          <span className="text-[11px] font-extrabold">Fermer</span>
        </motion.button>

        <div
          ref={scroller}
          onScroll={updateProgress}
          className="flex-1 overflow-y-auto"
          style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}
        >
          <header className="relative min-h-[390px] md:min-h-[360px] flex items-end overflow-hidden">
            <div
              aria-hidden
              className="absolute inset-0"
              style={{
                backgroundImage: `url(/entrainement/m/${photoDuGuide(article.image, guide)}.webp)`,
                backgroundPosition: article.imagePosition ?? "center 28%",
                backgroundSize: "cover",
              }}
            />
            <div
              aria-hidden
              className="absolute inset-0"
              style={{ background: "var(--voile-affiche)" }}
            />
            <div className="relative z-10 px-6 pb-6 pt-[calc(env(safe-area-inset-top)+88px)] text-white">
              <div className="flex items-center gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11px] font-black uppercase tracking-[0.14em]"
                  style={{ background: "var(--verre-photo)", border: "1px solid var(--verre-photo-bord)", backdropFilter: "blur(16px) saturate(170%)", WebkitBackdropFilter: "blur(16px) saturate(170%)" }}>
                  <BookOpen size={11} strokeWidth={2.2} aria-hidden />
                  {article.theme}
                </span>
                {article.access === "premium" && (
                  <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11px] font-black uppercase tracking-[0.14em]"
                    style={{ background: "linear-gradient(120deg,#FFD34E,#F5B120)", color: "#3A2402" }}>
                    Vaiiya+
                  </span>
                )}
              </div>
              <h1 id={`advice-title-${article.id}`}
                className="text-[26px] md:text-[34px] font-black leading-[0.98] tracking-[-0.035em] max-w-[420px]"
                style={{ textWrap: "balance", textShadow: "none" }}>
                {article.title}
              </h1>
              <p className="mt-3 text-[13px] leading-relaxed font-medium text-white/78 max-w-[410px]">
                {article.subtitle}
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11px] font-bold text-white/68">
                <Clock size={12} strokeWidth={2.2} aria-hidden />
                <span>{article.readingMinutes} min de lecture</span>
                <span aria-hidden>·</span>
                <span>Conseil Vaiiya</span>
              </div>
            </div>
          </header>

          <div className="px-6 pt-7 pb-[calc(2rem+env(safe-area-inset-bottom))]">
            <p className="text-[20px] font-semibold leading-[1.7]" style={{ color: "var(--text-1)" }}>
              {article.intro}
            </p>

            <div className="mt-8 space-y-8">
              {article.sections.map((section, index) => (
                <section key={section.title}>
                  <div className="flex items-baseline gap-3 mb-3">
                    <span className="text-[11px] font-black tabular-nums" style={{ color: "var(--accent)" }}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h2 className="text-[20px] font-black leading-tight tracking-[-0.02em]" style={{ color: "var(--text-1)", textWrap: "balance" }}>
                      {section.title}
                    </h2>
                  </div>
                  <div className="space-y-3.5">
                    {section.paragraphs.map((paragraph) => (
                      <p key={paragraph} className="text-[16px] leading-[1.78] font-normal" style={{ color: "var(--text-2)" }}>
                        {paragraph}
                      </p>
                    ))}
                    {section.bullets && section.bullets.length > 0 && (
                      <ul className="space-y-2.5 pt-1">
                        {section.bullets.map((bullet) => (
                          <li key={bullet} className="flex gap-2.5 text-[16px] leading-relaxed" style={{ color: "var(--text-2)" }}>
                            <Check size={14} strokeWidth={2.4} className="mt-1 flex-shrink-0" style={{ color: "var(--teal-encre)" }} aria-hidden />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              ))}
            </div>

            <section className="mt-9 rounded-[22px] p-5"
              style={{ background: "rgba(var(--accent-rgb),0.07)", border: "1px solid rgba(var(--accent-rgb),0.16)" }}>
              <p className="text-[11px] font-black uppercase tracking-[0.16em]" style={{ color: "var(--accent)" }}>
                Exemple concret
              </p>
              <p className="text-[16px] font-semibold leading-[1.72] mt-2" style={{ color: "var(--text-1)" }}>
                {article.example}
              </p>
            </section>

            <section className="mt-9 rounded-[22px] p-5"
              style={{ background: "rgba(43,212,160,0.08)", border: "1px solid rgba(43,212,160,0.18)" }}>
              <p className="text-[11px] font-black uppercase tracking-[0.16em]" style={{ color: "var(--teal-encre)" }}>
                À retenir
              </p>
              <p className="text-[20px] font-black leading-snug mt-2" style={{ color: "var(--text-1)", textWrap: "balance" }}>
                {article.takeaway}
              </p>
            </section>

            <section className="mt-3 rounded-[22px] p-5"
              style={{ background: "rgba(var(--accent-rgb),0.09)", border: "1px solid rgba(var(--accent-rgb),0.18)" }}>
              <p className="text-[11px] font-black uppercase tracking-[0.16em]" style={{ color: "var(--accent)" }}>
                Essaie ça
              </p>
              <p className="text-[16px] font-semibold leading-relaxed mt-2" style={{ color: "var(--text-1)" }}>
                {article.tryThis}
              </p>
            </section>

            <section className="mt-9">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] mb-2.5" style={{ color: "var(--text-3)" }}>
                Repères scientifiques
              </p>
              <div className="space-y-1">
                {article.sources.map((source) => (
                  <a
                    key={source.url}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start gap-2 py-2 text-[11px] font-semibold leading-relaxed"
                    style={{ color: "var(--text-3)" }}
                  >
                    <ArrowUpRight size={12} strokeWidth={2} className="mt-0.5 flex-shrink-0" aria-hidden />
                    <span>{source.label}</span>
                  </a>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed" style={{ color: "var(--text-3)", opacity: 0.82 }}>
                Ces repères sont généraux. Une douleur, une maladie, une grossesse ou un traitement peuvent demander un avis personnalisé.
              </p>
            </section>

            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={onClose}
              className="w-full h-12 rounded-2xl mt-8 text-[13px] font-black text-white"
              style={{
                background: "#8B5CF6",
                boxShadow: "none",
              }}
            >
              Revenir aux conseils
            </motion.button>
          </div>
        </div>
      </PanneauFeuille>
    </motion.div>
  );
}
