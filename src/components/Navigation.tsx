"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home, TrendingUp, Dumbbell, Utensils, User, LogIn, LogOut,
  Settings, Shield, ChevronRight, Crown, MessageCircle, type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { estSurfacePublique, estVitrinePure, estVitrineSiAnonyme } from "@/lib/surfacesPubliques";
import NotificationBell from "@/components/NotificationBell";
import NavOrb from "@/components/NavOrb";
import { AvatarRang, PhotoRonde } from "@/components/rang/IdentiteRang";
import { useBadgesCommunaute, libellePastille } from "@/lib/badgesCommunaute";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

type TabItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  sub?: { href: string; label: string; icon?: LucideIcon }[];
};

const TABS: (TabItem & { tourAnchor?: string })[] = [
  { href: "/",            label: "Accueil",     icon: Home,        tourAnchor: "nav-accueil" },
  { href: "/progression", label: "Entraînement", icon: Dumbbell,   tourAnchor: "nav-progression" },
  { href: "/nutrition",   label: "Nutrition",   icon: Utensils,    tourAnchor: "nav-nutrition" },
  // Le profil n'est plus un onglet : il s'ouvre depuis l'avatar en haut à
  // gauche des conversations (décision du 2026-07-21, façon Snapchat).
  { href: "/communaute",  label: "Communauté",  icon: MessageCircle, tourAnchor: "nav-communaute" },
];

/* ── Contenu du menu « avatar » — partagé entre la sidebar desktop et le header
      mobile (évite de dupliquer les liens). Inclut « Mon profil » car le profil
      n'est plus un onglet de la barre du bas. ── */
function UserMenuItems({
  user, isAdmin, onClose, onLogout,
}: {
  user: { pseudo?: string; name?: string; email?: string };
  isAdmin: boolean;
  onClose: () => void;
  onLogout: () => void;
}) {
  const itemCls = "flex items-center gap-3 px-4 py-3 text-[16px] font-semibold hover:bg-purple-50 transition-colors";
  return (
    <>
      <div className="px-4 py-3 border-b" style={{ borderColor: "rgba(0,0,0,0.06)" }}>
        <p className="text-[16px] font-black tracking-tight" style={{ color: "var(--text-0)" }}>
          {user.pseudo ?? user.name ?? "Utilisateur"}
        </p>
        <p className="text-[13px] mt-0.5 truncate" style={{ color: "var(--text-3)" }}>{user.email}</p>
      </div>
      <Link href="/profil" onClick={onClose} className={itemCls} style={{ color: "var(--text-1)" }}>
        <User size={14} strokeWidth={2} style={{ color: "var(--accent)" }} />
        Mon profil
      </Link>
      <Link href="/premium" onClick={onClose} className="flex items-center gap-3 px-4 py-3 text-[16px] font-bold hover:bg-purple-50 transition-colors" style={{ color: "#7C5CFA" }}>
        <Crown size={14} strokeWidth={2.2} style={{ color: "#7C5CFA" }} />
        Vaiiya+ ✦
      </Link>
      <Link href="/parametres" onClick={onClose} className={itemCls} style={{ color: "var(--text-1)" }}>
        <Settings size={14} strokeWidth={2} style={{ color: "var(--accent)" }} />
        Paramètres
      </Link>
      {isAdmin && (
        <Link href="/admin" onClick={onClose} className={itemCls} style={{ color: "var(--text-1)" }}>
          <Shield size={14} strokeWidth={2} style={{ color: "var(--gold)" }} />
          Administration
        </Link>
      )}
      <div style={{ height: 1, background: "rgba(0,0,0,0.06)" }} />
      <button onClick={() => { onClose(); onLogout(); }}
        className="flex items-center gap-3 px-4 py-3 text-[16px] font-semibold w-full text-left hover:bg-red-50 transition-colors"
        style={{ color: "#EF4444" }}>
        <LogOut size={14} strokeWidth={2} />
        Déconnexion
      </button>
    </>
  );
}

/* ── Une icône d'onglet ──
   ⚠️ DÉCLARÉE ICI, HORS DE `Navigation`, ET C'EST TOUT L'INTÉRÊT. Elle
   vivait dans le corps de `Navigation` : chaque rendu de la barre (changer
   de page, défiler sous les 12 px, le rang relu) créait un NOUVEAU type de
   composant, donc React démontait puis remontait les cinq onglets à chaque
   fois. Les liens rejouaient leur préchargement, la pastille qui glisse
   d'un onglet à l'autre repartait de zéro, et un appui en cours était
   perdu. Un composant déclaré une fois garde ses onglets montés. */
function BulleNavigation({ pathname }: { pathname: string }) {
  const bulle = useRef<HTMLSpanElement>(null);
  const cible = useRef<number | null>(null);
  const glissement = useRef<Animation | null>(null);
  const arrondi = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const pastille = bulle.current;
    const barre = pastille?.parentElement;
    if (!pastille || !barre) return;

    function positionner(animer: boolean) {
      if (!pastille || !barre) return;
      const onglet = barre.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
      if (!onglet || !barre.offsetWidth) {
        glissement.current?.cancel();
        glissement.current = null;
        arrondi.current?.cancel();
        arrondi.current = null;
        cible.current = null;
        pastille.hidden = true;
        return;
      }
      pastille.hidden = false;
      const arrivee = onglet.offsetLeft + (onglet.offsetWidth - pastille.offsetWidth) / 2;
      if (cible.current === arrivee) return;
      const visible = cible.current !== null;
      const style = getComputedStyle(pastille);
      const transformation = style.transform;
      const rayonInitial = style.borderRadius;
      const depart = visible && transformation !== "none" ? new DOMMatrixReadOnly(transformation).m41 : arrivee;
      const distance = arrivee - depart;
      const pose = (x: number) => `translate3d(${x}px,0,0)`;

      glissement.current?.cancel();
      glissement.current = null;
      cible.current = arrivee;
      pastille.style.transform = pose(arrivee);
      if (!animer || !visible || Math.abs(distance) < 2 ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const direction = Math.sign(distance);
      const extension = Math.min(1.57, 1.18 + Math.abs(distance) / 690);
      const rayon = direction > 0 ? "66% 38% 40% 64% / 54% 48% 52% 46%" : "38% 66% 64% 40% / 48% 54% 46% 52%";
      const forme = (x: number, largeur: number, hauteur: number, inclinaison: number) =>
        `${pose(x)} scale(${largeur},${hauteur}) skewX(${inclinaison}deg)`;
      /* ⚠️ DEUX ANIMATIONS, PAS UNE (2026-11-30). Un `border-radius` mêlé au
         `transform` dans les mêmes images clés fait tourner TOUT le glissement
         sur le fil principal, qui est justement occupé à dessiner la nouvelle
         page à cet instant : la pastille saccadait. Seule, l'animation du
         `transform` passe au compositeur et glisse quoi que fasse la page. */
      const reglage = { duration: Math.min(490, 365 + Math.abs(distance) * .35), easing: "cubic-bezier(.23,.56,.30,1)" };
      glissement.current = pastille.animate([
        { transform: transformation === "none" ? pose(depart) : transformation },
        { transform: forme(depart + distance * .22, extension, .76, -direction * 6), offset: .26 },
        { transform: forme(depart + distance * .76, extension - .12, .86, -direction * 2), offset: .58 },
        { transform: forme(arrivee + direction * 3, .94, 1.035, 0), offset: .84 },
        { transform: pose(arrivee) },
      ], reglage);
      arrondi.current?.cancel();
      arrondi.current = pastille.animate([
        { borderRadius: rayonInitial },
        { borderRadius: rayon, offset: .26 },
        { borderRadius: rayon, offset: .58 },
        { borderRadius: "999px", offset: .84 },
        { borderRadius: "999px" },
      ], reglage);
    }

    positionner(true);
    const observation = new ResizeObserver(() => positionner(false));
    observation.observe(barre);
    return () => observation.disconnect();
  }, [pathname]);

  useEffect(() => () => { glissement.current?.cancel(); arrondi.current?.cancel(); }, []);

  return <span ref={bulle} className="vy-nav-liquid-active" aria-hidden="true" hidden />;
}

function OngletNav({
  href, label, icon: Icon, sub, mobile, tourAnchor, pathname, progMenu, setProgMenu, pastille = null, onViser,
}: {
  href: string; label: string; icon: LucideIcon;
  sub?: { href: string; label: string; icon?: LucideIcon }[];
  mobile?: boolean;
  tourAnchor?: string;
  pathname: string;
  progMenu: boolean;
  setProgMenu: (ouvert: boolean) => void;
  /** « 1 » à « 9 », puis « 9+ » ; `null` = rien à montrer. */
  pastille?: string | null;
  /** Prévenu au toucher, AVANT que la page change : l'onglet s'allume tout de suite. */
  onViser?: (href: string) => void;
}) {
  const isProgActive = pathname === "/progression";
  const isActive = sub ? isProgActive : pathname === href;
  const badge    = pastille;
  /* Un clic ordinaire (pas le bouton du milieu, ni Ctrl ou Cmd, qui ouvrent un
     autre onglet du navigateur) allume l'onglet visé tout de suite. */
  const viser = (e: React.MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    onViser?.(href);
  };

  if (mobile) {
    return (
      <Link href={href} onClick={viser} className="flex-1" aria-label={badge ? `${label}, ${badge} nouveautés` : label} aria-current={isActive ? "page" : undefined} data-tour-anchor={tourAnchor}>
        <motion.div
          className="vy-nav-liquid-tab flex h-12 items-center justify-center cursor-pointer relative"
          whileTap={{ scale: 0.88 }} transition={{ duration: 0.12 }}
        >
          {/* Icônes seules (Louis, 2026-10-11) : plus aucun libellé sous les
              onglets. Le nom reste dans `aria-label` du lien. L'onglet
              actif garde une icône blanche, au trait renforcé et une pastille discrète. */}
          <div className="relative">
            <Icon className="vy-nav-liquid-icon" size={22} strokeWidth={isActive ? 2.4 : 1.7} />
            {badge && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
                aria-hidden="true"
                className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[11px] font-bold leading-none"
                style={{ background: "var(--accent)", color: "#fff" }}>
                {badge}
              </motion.span>
            )}
          </div>
        </motion.div>
      </Link>
    );
  }

  /* Desktop */
  if (sub) {
    return (
      <div className="relative"
        onMouseEnter={() => setProgMenu(true)}
        onMouseLeave={() => setProgMenu(false)}>
        <Link href={href} onClick={viser} aria-label={label} data-tour-anchor={tourAnchor}>
          <motion.div
            className="relative flex items-center justify-center w-10 h-10 rounded-2xl cursor-pointer mx-auto"
            whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.88 }}
            transition={{ type: "spring", bounce: 0.4, duration: 0.3 }}
          >
            {isActive && (
              <motion.div layoutId="desktop-pill" className="absolute inset-0 rounded-2xl"
                style={{ background: "rgba(var(--surface-rgb),0.5)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", border: "1px solid rgba(var(--accent-rgb),0.14)", boxShadow: "none" }}
                transition={{ type: "spring", stiffness: 500, damping: 35 }} />
            )}
            <Icon size={18} strokeWidth={isActive ? 2 : 1.5} style={{ color: isActive ? "var(--nav-fg-active)" : "var(--nav-fg-inactive)", filter: "none", position: "relative", zIndex: 1, transition: "color 0.2s ease" }} />
          </motion.div>
        </Link>

        {/* Flyout sous-menu */}
        <AnimatePresence>
          {progMenu && (
            <motion.div
              initial={{ opacity: 0, x: -8, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -8, scale: 0.95 }}
              transition={{ type: "spring", bounce: 0.2, duration: 0.25 }}
              className="absolute left-[56px] top-0 rounded-2xl overflow-hidden z-50 min-w-[200px]"
              style={{
                background: "rgb(var(--surface-rgb))",
                boxShadow: "none",
                border: "1px solid rgba(196,168,255,0.2)",
              }}
            >
              {sub.map((item) => {
                const SubIcon = item.icon;
                const subActive = pathname === item.href;
                return (
                  <Link key={item.href} href={item.href}
                    className="flex items-center gap-3 px-4 py-3 text-[16px] font-semibold transition-colors hover:bg-purple-50"
                    style={{ color: subActive ? "#7C5CFA" : "var(--text-1)" }}
                    onClick={() => setProgMenu(false)}
                  >
                    {SubIcon && <SubIcon size={14} strokeWidth={2} style={{ color: subActive ? "#7C5CFA" : "var(--text-3)" }} />}
                    {!SubIcon && <TrendingUp size={14} strokeWidth={2} style={{ color: subActive ? "#7C5CFA" : "var(--text-3)" }} />}
                    {item.label}
                    {subActive && <ChevronRight size={12} strokeWidth={2} className="ml-auto" style={{ color: "#7C5CFA" }} />}
                  </Link>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <Link href={href} onClick={viser} aria-label={badge ? `${label}, ${badge} nouveautés` : label} data-tour-anchor={tourAnchor}>
      <motion.div
        className="relative flex items-center justify-center w-10 h-10 rounded-2xl cursor-pointer mx-auto"
        whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.88 }}
        transition={{ type: "spring", bounce: 0.4, duration: 0.3 }}
      >
        {isActive && (
          <motion.div layoutId="desktop-pill" className="absolute inset-0 rounded-2xl"
            style={{ background: "rgba(var(--tint-violet-rgb),0.9)", boxShadow: "none" }}
            transition={{ type: "spring", stiffness: 500, damping: 35 }} />
        )}
        <div className="relative z-10">
          <Icon size={18} strokeWidth={isActive ? 2 : 1.5} style={{ color: isActive ? "var(--nav-fg-active)" : "var(--nav-fg-inactive)", filter: "none" }} />
          {badge && !isActive && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
              transition={{ type: "spring", bounce: 0.6 }}
              aria-hidden="true"
                className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[11px] font-bold leading-none"
              style={{ background: "var(--accent)", color: "#fff" }}>
              {badge}
            </motion.span>
          )}
        </div>
      </motion.div>
    </Link>
  );
}

export default function Navigation() {
  const pathname   = usePathname();
  const router     = useRouter();
  const { user, isLoading, logout } = useAuth();
  /* Messages non lus + nouveautés du fil, sur l'onglet Communauté. */
  const badgesCommu = useBadgesCommunaute(user?.id, pathname);
  const pastilleCommunaute = libellePastille(badgesCommu.messages + badgesCommu.fil);

  const [userMenu,    setUserMenu]    = useState(false);
  const [progMenu,    setProgMenu]    = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  /* ── L'onglet s'allume AU TOUCHER, pas à l'arrivée de la page (2026-11-30).
     Avant, la pastille ne bougeait qu'une fois la nouvelle page rendue : rien
     ne répondait au doigt pendant ce temps, et le glissement démarrait pile
     quand le téléphone était le plus occupé. On retient l'onglet visé avec la
     page d'où il a été touché : dès que la page change, `pathname` reprend la
     main tout seul ; si la navigation n'aboutit pas, on oublie après 4 s. ── */
  const [vise, setVise] = useState<{ depuis: string; href: string } | null>(null);
  const actif = vise && vise.depuis === pathname ? vise.href : pathname;
  const viserOnglet = (href: string) => {
    if (href !== pathname) setVise({ depuis: pathname, href });
  };
  useEffect(() => {
    if (!vise) return;
    const oubli = setTimeout(() => setVise(null), 4000);
    return () => clearTimeout(oubli);
  }, [vise]);

  /* ── Fermer le menu user si clic extérieur ── */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const t = e.target as Node;
      if (userMenuRef.current?.contains(t)) return;
      setUserMenu(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  /* Changer d'onglet repart du HAUT de la page (Louis, 2026-10-12). Sans ça,
     la nouvelle page héritait de la position de défilement de l'ancienne :
     le titre arrivait remonté de quelques dizaines de pixels, pile sous la
     photo de profil et la cloche, qui elles réapparaissent à chaque page.
     ⚠️ `behavior: "instant"`, JAMAIS le défaut. `globals.css` pose
     `scroll-behavior: smooth` sur <html> : un `scrollTo(0, 0)` nu hérite de
     ce réglage, donc la nouvelle page arrivait en bas puis REMONTAIT en
     glissant sous les yeux, à chaque changement d'onglet.
     ⚠️ SEULEMENT QUAND LA PAGE CHANGE, JAMAIS AU PREMIER MONTAGE. Cet effet tournait
     aussi à la fin du chargement : quelqu'un qui descendait la vitrine avant que la
     page soit prête était ramené tout en haut, d'un coup. */
  const cheminVu = useRef(pathname);
  useLayoutEffect(() => {
    if (cheminVu.current === pathname) return;
    cheminVu.current = pathname;
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  /* ── Préchargement des routes principales → navigation instantanée ──
     `/profil` en fait partie : on y entre par la photo de l'accueil, un
     bouton (`router.push`) et pas un lien, donc rien ne le préchargeait. */
  useEffect(() => {
    ["/", "/progression", "/nutrition", "/communaute", "/profil"].forEach((r) => {
      try { router.prefetch(r); } catch { /* ignore */ }
    });
  }, [router]);

  /* Tout l'écran d'entrée (/auth et ses sous-pages, « /auth/ » compris) : la
     barre de l'app n'y a rien à faire, on n'est pas encore dedans. */
  if (pathname === "/auth" || pathname.startsWith("/auth/")) return null;
  /* Le parcours d'entrée occupe tout l'écran et son premier choix est
     obligatoire : lui laisser une barre de navigation derrière, c'est
     offrir une sortie qui n'existe pas, et laisser le clavier tabuler
     dans des liens invisibles sous le voile. Même traitement que /auth. */
  if (pathname === "/bienvenue" || pathname === "/premiers-pas") return null;
  // Pages publiques : accueil vitrine et invitation à un relais.
  if (!user && (pathname === "/" || pathname.startsWith("/rejoindre"))) return null;

  const handleLogout = () => { logout(); router.replace("/auth"); };

  /* Une surface publique n'affiche AUCUNE chrome applicative : ni la barre du
     bas, ni la cloche flottante, ni le rail desktop. Voir
     `lib/surfacesPubliques.ts`. */
  const surfacePublique = estSurfacePublique(pathname, !!user);

  /* Le rail desktop, en deux temps.

     Sur une vitrine pure, il ne doit exister pour personne : on ne le rend
     pas du tout, donc il n'est même pas dans le HTML.

     Sur une page à double vie (/premium, pages légales, « / »), il appartient
     au membre et pas au visiteur. On le rend toujours, et `a-session` le
     masque en CSS avant le premier paint : décider ici, en JavaScript, le
     ferait apparaître une fois la session résolue. */
  const railAbsent = estVitrinePure(pathname);
  const railSelonSession = estVitrineSiAnonyme(pathname);

  const avatarLetter = (user?.pseudo ?? user?.name ?? "?")[0]?.toUpperCase() ?? "?";
  const isAdmin = !!user?.is_admin;


  return (
    <>
      {/* ══ Mobile Bottom Bar — capsule Liquid Glass validée par Louis.
            Absente des surfaces publiques : elle donnait à un visiteur venu
            d'un moteur de recherche l'impression d'être déjà dans l'app. ══ */}
      {/* ⚠️ Jamais sans compte connecté (Louis, 2026-09-26 : la barre s'affichait
          sur l'écran de connexion). Les onglets mènent tous à des écrans qui
          demandent un compte : les montrer à quelqu'un qui n'en a pas encore,
          c'est lui offrir des portes qui le renvoient à la connexion. */}
      {user && !isLoading && !surfacePublique && !pathname.startsWith("/communaute/") && (
      <nav
        className="mobile-nav vy-fixe fixed left-2 right-2 z-50 md:hidden"
        style={{ bottom: "var(--vy-nav-bas)" }}
      >
        {/* Verre transparent, arête fine et reflet localisé : pas de voile
            sur la page. Les couches décoratives ne capturent aucun appui. */}
        <div
          className="vy-nav-liquid relative flex items-center justify-around rounded-full"
        >
          <BulleNavigation pathname={actif} />
          {/* 1. Accueil */}
          <OngletNav pathname={actif} onViser={viserOnglet} progMenu={progMenu} setProgMenu={setProgMenu} href={TABS[0].href} label={TABS[0].label} icon={TABS[0].icon} sub={TABS[0].sub} mobile tourAnchor={TABS[0].tourAnchor} />
          {/* 2. Progression */}
          <OngletNav pathname={actif} onViser={viserOnglet} progMenu={progMenu} setProgMenu={setProgMenu} href={TABS[1].href} label={TABS[1].label} icon={TABS[1].icon} sub={TABS[1].sub} mobile tourAnchor={TABS[1].tourAnchor} />

          {/* 3. Assistant — glyphe SVG, colonne calquée sur celle des onglets
                (glyphe + hauteur de libellé réservée) → centres alignés. */}
          <div className="flex-1 flex h-12 items-center justify-center" data-tour-anchor="nav-assistant">
            <NavOrb size={44} glyph={25} />
          </div>

          {/* 4. Nutrition */}
          <OngletNav pathname={actif} onViser={viserOnglet} progMenu={progMenu} setProgMenu={setProgMenu} href={TABS[2].href} label={TABS[2].label} icon={TABS[2].icon} sub={TABS[2].sub} mobile tourAnchor={TABS[2].tourAnchor} />
          {/* 5. Communauté */}
          <OngletNav pathname={actif} onViser={viserOnglet} progMenu={progMenu} setProgMenu={setProgMenu} href={TABS[3].href} label={TABS[3].label} icon={TABS[3].icon} sub={TABS[3].sub} mobile tourAnchor={TABS[3].tourAnchor} pastille={pastilleCommunaute} />
        </div>
      </nav>
      )}

      {/* ══ Desktop Sidebar ══
          ⚠️ PAS DE will-change/translateZ sur ce <aside> fixed (retiré le
          2026-09-22) : sur un élément fixed, ces hints forcent une couche
          GPU que Firefox ne peint pas au premier chargement, et la barre
          latérale gauche n'apparaissait qu'après un rafraîchissement. */}
      {!railAbsent && (
      <aside className={`hidden md:flex fixed left-4 top-4 bottom-4 z-50 flex-col${railSelonSession ? " rail-membre" : ""}`}>
        <motion.div
          initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="nav-glass relative flex flex-col h-full w-[68px] py-6 px-3 gap-2 rounded-3xl"
        >
          {/* Icônes de navigation */}
          {TABS.map(({ href, label, icon, sub, tourAnchor }) => (
            <OngletNav pathname={actif} onViser={viserOnglet} progMenu={progMenu} setProgMenu={setProgMenu} key={href} href={href} label={label} icon={icon} sub={sub} tourAnchor={tourAnchor} pastille={href === "/communaute" ? pastilleCommunaute : null} />
          ))}

          {/* Assistant — glyphe SVG dans une case 40px comme les pastilles d'onglet */}
          <div className="flex justify-center mt-1" data-tour-anchor="nav-assistant">
            <div className="w-10 h-10 flex items-center justify-center">
              <NavOrb size={40} glyph={19} />
            </div>
          </div>

          <div className="flex-1" />

          {/* Cloche notifications */}
          {user && pathname !== "/" && <div className="flex justify-center mb-1"><NotificationBell side="right" /></div>}

          {/* Avatar utilisateur — ouvre le menu */}
          {user ? (
            <div ref={userMenuRef} className="relative flex justify-center" data-tour-anchor={pathname === "/" ? undefined : "nav-profil"}>
              <AnimatePresence>
                {userMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                    transition={{ type: "spring", bounce: 0.2, duration: 0.25 }}
                    className="absolute bottom-[52px] left-0 rounded-2xl overflow-hidden z-50 min-w-[200px]"
                    style={{
                      background: "rgb(var(--surface-rgb))",
                      boxShadow: "none",
                      border: "1px solid rgba(196,168,255,0.2)",
                    }}
                  >
                    <UserMenuItems user={user} isAdmin={isAdmin} onClose={() => setUserMenu(false)} onLogout={handleLogout} />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Avatar bubble */}
              <motion.button
                whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }}
                onClick={() => setUserMenu((v) => !v)}
                className="w-10 h-10 rounded-2xl flex items-center justify-center text-[16px] font-black cursor-pointer overflow-hidden"
                style={{
                  background: userMenu
                    ? "linear-gradient(135deg,#C4A8FF,var(--accent))"
                    : "linear-gradient(135deg,var(--violet-mid),var(--cream-mid))",
                  color: "var(--text-1)",
                  boxShadow: userMenu ? "none" : "none",
                  border: userMenu ? "2px solid rgba(124,92,250,0.3)" : "2px solid rgba(var(--surface-rgb),0.8)",
                }}
                aria-label="Menu utilisateur"
              >
                {user.avatar
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img loading="lazy" decoding="async" src={user.avatar} alt="" className="w-full h-full object-cover" />
                  : <span style={{ color: userMenu ? "white" : "#3D2F6B" }}>{avatarLetter}</span>}
              </motion.button>
            </div>
          ) : (
            <Link href="/auth">
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.88 }}
                className="w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer mx-auto"
                style={{ background: "rgba(var(--tint-violet-rgb),0.65)" }}
                aria-label="Connexion">
                <LogIn size={16} strokeWidth={1.5} style={{ color: "var(--text-3)" }} />
              </motion.div>
            </Link>
          )}
        </motion.div>
      </aside>
      )}
    </>
  );
}
