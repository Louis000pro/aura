"use client";

/* ─────────────────────────────────────────────────────────────────────
   LA SCÈNE DU TUNNEL (maquette « Le tunnel », piste A, avec le fond tout
   clair de la piste B : GO de Louis le 2026-10-18, « juste pour le fond je
   veux le tout clair »).

   Le personnage-guide joue le geste en grand, sur le fond clair du tunnel.

   ⭐ DEPUIS LE 2026-12-15 (direction C « La scène », choisie par Louis),
   les commandes sont de nouveau visibles : la croix et la pause en haut,
   la carte des répétitions et la rangée revenir · action · passer en bas
   (CarteTunnel.tsx). Les gestes ci-dessous restent, EN RACCOURCI.

   ⭐ LA SCÈNE EST UNE TÉLÉCOMMANDE (Louis, 2026-12-03,
   maquette « Le tunnel sans boutons », GO le 2026-12-12). Avant, toute la
   scène était un bouton qui ouvrait la fiche : on ne pouvait pas mettre en
   pause en touchant l'écran. Désormais :
   - un toucher = pause, puis reprise ;
   - un appui long (450 ms, sans bouger) = la fiche du mouvement ;
   - glisser vers la gauche = avancer, vers la droite = revenir ;
   - glisser vers le bas = sortir (le brouillon est gardé).
   ⚠️ Aucune aide visible (Louis : « pas de boutons parasites », on
   découvre en tâtonnant) : ni « Voir en grand », ni anneau qui se remplit.
   Une petite vibration confirme l'appui long là où le téléphone le permet.

   ⚠️ LA SCÈNE NE CHANGE PAS DE PLACE d'un état à l'autre : l'effort, le
   3-2-1, le repos et la pause montrent leur contenu dans le même cadre.
   ⚠️ LE 3-2-1 ET LA PAUSE FIGENT LA PREMIÈRE POSE : la position de départ.
   ⚠️ Les 102 animations partagent le même canevas (1024 px, sol à 972) :
   le personnage garde sa stature d'un mouvement à l'autre, et l'ombre se
   pose sur la ligne de sol. Le parent donne une `key` par mouvement, donc
   l'animation repart de la première pose à chaque changement.
   ───────────────────────────────────────────────────────────────────── */

import { useEffect, useRef, useState } from "react";
import { useAnimationGuide } from "@/hooks/useAnimationGuide";
import { cheminDecor, type DecorBase } from "@/lib/decorsTunnel";
import { DUREE_APPUI_LONG, SEUIL_GLISSER, SEUIL_MOUVEMENT } from "@/lib/gestesTunnel";
import styles from "./SceneTunnel.module.css";

export type GestesScene = {
  /** Un toucher : la pause, ou la reprise. */
  onToucher?: () => void;
  /** Un appui long : la fiche du mouvement. Absent : rien ne s'ouvre. */
  onAppuiLong?: () => void;
  /** Un glissement de côté : « gauche » avance, « droite » revient. */
  onGlisser?: (sens: "gauche" | "droite") => void;
  /** Le glissement vers le bas, suivi au doigt (`fin` au lâcher). */
  onTirerBas?: (dy: number, fin: boolean) => void;
};

function vibrer(ms: number) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try { navigator.vibrate(ms); } catch { /* ignore */ }
  }
}

// Quelques poses contiennent du gris opaque dans l’ombre détourée.
// On ne recalcule que la bande du sol (48 lignes sur 1024), une fois au
// chargement. Le fondu reste celui de la pose, sans traitement à chaque tic.
function adapterContact(image: HTMLImageElement) {
  const bande = image.nextElementSibling;
  if (!(bande instanceof HTMLCanvasElement) || image.naturalWidth !== 1024 || image.naturalHeight !== 1024) return;
  const ctx = bande.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, 1024, 48);
  ctx.drawImage(image, 0, 932, 1024, 48, 0, 0, 1024, 48);
  const pixels = ctx.getImageData(0, 0, 1024, 48);
  const p = pixels.data;
  for (let i = 0; i < p.length; i += 4) {
    const max = Math.max(p[i], p[i+1], p[i+2]);
    const ecart = max - Math.min(p[i], p[i+1], p[i+2]);
    if (p[i+3] === 0 || max > 113 || ecart > 12) continue;
    const poids = Math.min(1, (114 - max) / 18, (13 - ecart) / 8);
    p[i+3] = Math.round(p[i+3] * (1 - .72 * poids));
    p[i] = Math.round(p[i] * (1 - poids) + 32 * poids);
    p[i+1] = Math.round(p[i+1] * (1 - poids) + 12 * poids);
    p[i+2] = Math.round(p[i+2] * (1 - poids) + 45 * poids);
  }
  ctx.putImageData(pixels, 0, 0);
  image.style.clipPath = "inset(0 0 8.984375% 0)";
}

export default function SceneTunnel({ nom, fige = false, enPause = false, legendePause, barre = null, encreBarre = "feu", gestes, decor = null }: {
  nom: string;
  /** La première pose, immobile : la position de départ. */
  fige?: boolean;
  /** La pause : la scène se fige et s'assombrit. */
  enPause?: boolean;
  /** Sous « En pause » : le mouvement et la série (« Squat · Série 1 sur 3 »). */
  legendePause?: string;
  /** Ce qui reste du chrono, de 0 à 1, au pied du personnage. `null` : pas de chrono. */
  barre?: number | null;
  encreBarre?: "feu" | "teal";
  gestes?: GestesScene;
  /** Le décor de la séance (decorsTunnel.ts) : seulement derrière les poses de Nora et Sasha. */
  decor?: DecorBase | null;
}) {
  const anim = useAnimationGuide(nom);
  const anime = !!anim && anim.ordre.length > 1 && !fige && !enPause;
  const [tic, setTic] = useState(0);
  useEffect(() => {
    if (!anime) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setTic((n) => n + 1), anim?.tempo ?? 900);
    return () => clearInterval(t);
  }, [anime, anim?.tempo]);
  const pose = anim && anime ? anim.ordre[tic % anim.ordre.length] : 0;

  /* ── Les gestes. Un seul doigt suivi à la fois ; l'axe se décide au
     premier déplacement franc, et ne change plus jusqu'au lâcher. ── */
  const persoRef = useRef<HTMLDivElement>(null);
  const geste = useRef<{
    id: number; x0: number; y0: number; t0: number;
    axe: "h" | "bas" | "haut" | null; long: boolean; minuteur: ReturnType<typeof setTimeout> | null;
  } | null>(null);
  useEffect(() => () => { if (geste.current?.minuteur) clearTimeout(geste.current.minuteur); }, []);

  /** Le personnage suit le doigt de côté, un peu, puis revient. */
  const suivre = (dx: number | null) => {
    const el = persoRef.current;
    if (!el) return;
    el.style.transition = dx === null ? "transform 220ms ease-out" : "none";
    el.style.translate = dx === null ? "" : `${Math.max(-60, Math.min(60, dx * 0.35))}px 0`;
  };

  /* Le décor part du haut du tunnel, derrière le temps et les segments : on mesure
     la place au-dessus de la scène (son parent est positionné). */
  const sceneRef = useRef<HTMLDivElement>(null);
  const [dessus, setDessus] = useState(0);
  const avecDecor = !!decor && !!anim?.ombre;
  useEffect(() => {
    const el = sceneRef.current;
    if (!avecDecor || !el) return;
    const mesurer = () => setDessus(el.offsetTop);
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(el);
    if (el.offsetParent) ro.observe(el.offsetParent);
    return () => ro.disconnect();
  }, [avecDecor]);

  return (
    <div ref={sceneRef} data-decor={avecDecor ? decor : undefined} className={styles.scene} style={avecDecor ? ({ "--dessus": `${dessus}px` } as React.CSSProperties) : undefined}>
      {/* Le décor, en hauteur (le tunnel est une colonne, sur ordinateur aussi) : il prend
          tout le haut du tunnel, bord à bord, pose son sol sur la ligne des pieds et
          s’efface dans le blanc juste dessous (maquette des décors, écran 1). Jamais
          derrière l’ancien démonstrateur, dessiné pour le fond clair. */}
      {avecDecor && decor && (
        <div className={styles.decor} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cheminDecor(decor)} alt="" decoding="async" draggable={false} className={styles.decorImage} />
        </div>
      )}
      <div ref={persoRef} className={styles.perso} aria-hidden="true">
        {/* L’ombre de contact est dans la pose. Sa projection sur le sol
            reprend le même masque et le même fondu, uniquement sur les décors. */}
        {avecDecor && anim?.poses.map((src, i) => (
          <span key={src} className={styles.projection} style={{ opacity: i === pose ? 1 : 0 }}>
            <span style={{ WebkitMaskImage: `url("${src}")`, maskImage: `url("${src}")` }} />
          </span>
        ))}
        {!anim?.ombre && <span className={styles.ombre} />}
        {anim ? anim.poses.map((src, i) => (
          <div key={src + (avecDecor ? "-sol" : "")} className={styles.pose} style={{ opacity: i === pose ? 1 : 0 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" decoding="async" draggable={false}
              onLoad={avecDecor ? event => adapterContact(event.currentTarget) : undefined}
              style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            {avecDecor && <canvas width={1024} height={48}
              style={{ position: "absolute", left: 0, top: "91.015625%", width: "100%", height: "4.6875%" }} />}
          </div>
        )) : <span className={styles.halo} />}
      </div>

      {gestes && (
        <div
          role="button"
          tabIndex={0}
          className={styles.toucher}
          aria-label={enPause ? `Reprendre la séance. Appui long : la fiche de ${nom}` : `Mettre en pause. Appui long : la fiche de ${nom}`}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); gestes.onToucher?.(); }
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
            const g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: Date.now(), axe: null, long: false, minuteur: null } as NonNullable<typeof geste.current>;
            if (gestes.onAppuiLong) {
              g.minuteur = setTimeout(() => {
                if (geste.current !== g || g.axe) return;
                g.long = true;
                vibrer(15);
                gestes.onAppuiLong?.();
              }, DUREE_APPUI_LONG);
            }
            geste.current = g;
          }}
          onPointerMove={(e) => {
            const g = geste.current;
            if (!g || g.id !== e.pointerId || g.long) return;
            const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
            if (!g.axe) {
              if (Math.hypot(dx, dy) < SEUIL_MOUVEMENT) return;
              if (g.minuteur) { clearTimeout(g.minuteur); g.minuteur = null; }
              g.axe = Math.abs(dx) > Math.abs(dy) ? "h" : dy > 0 ? "bas" : "haut";
            }
            if (g.axe === "h" && gestes.onGlisser) suivre(dx);
            else if (g.axe === "bas") gestes.onTirerBas?.(Math.max(0, dy), false);
          }}
          onPointerUp={(e) => {
            const g = geste.current;
            if (!g || g.id !== e.pointerId) return;
            geste.current = null;
            if (g.minuteur) clearTimeout(g.minuteur);
            if (g.long) return;
            const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
            if (!g.axe) { gestes.onToucher?.(); return; }
            if (g.axe === "h") {
              suivre(null);
              /* Un geste vif compte aussi, même court. */
              const vif = Date.now() - g.t0 < 250 && Math.abs(dx) > SEUIL_GLISSER / 2;
              if (Math.abs(dx) >= SEUIL_GLISSER || vif) gestes.onGlisser?.(dx < 0 ? "gauche" : "droite");
            } else if (g.axe === "bas") gestes.onTirerBas?.(Math.max(0, dy), true);
          }}
          onPointerCancel={() => {
            const g = geste.current;
            geste.current = null;
            if (g?.minuteur) clearTimeout(g.minuteur);
            if (g?.axe === "h") suivre(null);
            if (g?.axe === "bas") gestes.onTirerBas?.(0, true);
          }}
        />
      )}

      {barre !== null && (
        <div className={styles.piste} aria-hidden="true">
          <div className={styles.barre} data-encre={encreBarre} style={{ transform: `scaleX(${Math.max(0, Math.min(1, barre))})` }} />
        </div>
      )}

      {/* La pause, direction C (2026-12-15) : la scène s'assombrit, « En pause »
          en grand. Reprendre est le bouton violet de la carte, et le toucher
          de l'image reste un raccourci. */}
      {enPause && (
        <div className={styles.voile} aria-hidden="true">
          <span className={styles.titrePause}>En pause</span>
          {legendePause && <span className={styles.reprendre}>{legendePause}</span>}
        </div>
      )}
    </div>
  );
}
