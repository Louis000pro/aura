import type { Metadata, Viewport } from "next";
import { Archivo, Martian_Mono } from "next/font/google";
import "./globals.css";
import Navigation from "@/components/Navigation";
import MainWrapper from "@/components/MainWrapper";
import ConfigMouvement from "@/components/ConfigMouvement";
import { AuthProvider } from "@/context/AuthContext";
import RappelProfil from "@/components/RappelProfil";
import GardeGuide from "@/components/GardeGuide";
import GardePseudo from "@/components/GardePseudo";
import GardeConnexion from "@/components/GardeConnexion";
import PWARegister from "@/components/PWARegister";
import AnnonceParrainage from "@/components/parrainage/Parrainage";
import { AssistantSheetDiffere, DemandeConsentementDiffere, PrechargeDifferes } from "@/components/Differes";
import PremiumBanner from "@/components/PremiumBanner";
import PresenceDuJour from "@/components/PresenceDuJour";
import CelebrationRang from "@/components/rang/CelebrationRang";
import InvitationAvis from "@/components/avis/InvitationAvis";
import { GuideProvider } from "@/context/GuideContext";
import { AssistantProvider } from "@/context/AssistantContext";
import { WorkoutLaunchProvider } from "@/context/WorkoutLaunchContext";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { PLANS, VENTE_OUVERTE } from "@/lib/plans";

/* UNE SEULE FAMILLE POUR TOUT VAIIYA, ET C'EST LA DÉCISION D'IDENTITÉ.
   Archivo est une grotesque à AXE DE LARGEUR variable (62 à 125). La
   hiérarchie ne vient donc plus d'un mariage entre deux polices, mais d'un
   réglage à l'intérieur d'une seule : la voix s'écrit large, le texte courant
   à largeur normale. C'est ce qui donne l'allure du dossard et du panneau de
   gymnase, sans un gramme de décoration, et ça ne touche pas au système de
   couleur. Les trois largeurs sont nommées dans globals.css : --w-affiche,
   --w-voix, --w-nombre. On ne pose jamais un `wdth` en dur dans un écran.

   ⚠️ `axes: ["wdth"]` EST OBLIGATOIRE, ET SON ABSENCE EST SILENCIEUSE.
   Sans lui, next/font sert la fonte figée à la largeur 100 : tout continue de
   compiler, tout continue de s'afficher, et la hiérarchie disparaît
   simplement. L'axe de graisse, lui, est servi d'office tant qu'on ne donne
   pas de liste `weight` : c'est ce qui empêche le navigateur de FABRIQUER les
   graisses au-dessus de 600, le défaut réparé le 2026-08-31.

   ⚠️ PAS DE LISTE `weight` ICI, JAMAIS. Elle rétablirait des fichiers
   statiques, donc les faux gras. */
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  display: "swap",
  axes: ["wdth"],
});

/* LE TROISIÈME RÔLE : LE CHIFFRE.
   Vaiiya affiche 631 unités de mesure (295 « min », 198 « reps », 70 « kcal »,
   42 « EXP », 26 « kg ») : ce sont des écrans de chiffres entourés de phrases
   courtes. Les nombres ont donc leur propre voix, et elle vient visiblement
   d'un autre monde que le texte : c'est ce qui fait qu'on la lit comme une
   décision et pas comme un accident.

   ⚠️ DEUX CANDIDATS PLUS PROCHES ONT ÉTÉ ESSAYÉS PUIS ÉCARTÉS, ne pas refaire
   le tour. Archivo resserré (largeur 88) et Saira condensé (largeur 75) sont
   deux grotesques comme le texte : côte à côte avec un titre en Archivo, ils
   se lisent comme « Archivo, mais plus étroit », donc comme une erreur. Et
   Big Shoulders Display, pourtant dessiné pour la signalétique, est éliminé À
   LA MESURE : ses chiffres n'ont pas la même largeur (« 00:45 » fait 120 px
   là où « 11:11 » en fait 96), donc un chrono qui tourne ferait sauter la
   ligne à chaque seconde. C'est exactement le défaut que la chasse fixe
   existe pour empêcher.

   ⚠️ `axes: ["wdth"]` ici aussi, et pour la même raison silencieuse : sans
   lui la fonte est servie figée, et un mono à sa largeur naturelle est
   nettement trop large pour un téléphone. À 82, « 00:45 » à 60 px tient en
   173 px, soit MOINS que ce qu'occupait Archivo (182). */
const chiffre = Martian_Mono({
  variable: "--font-chiffre",
  subsets: ["latin"],
  display: "swap",
  axes: ["wdth"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://vaiiya.fr"),
  title: {
    default: "Vaiiya ✦ · Coach IA · Musculation · Nutrition",
    template: "%s · Vaiiya",
  },
  description: "Vaiiya, l’application de musculation et de nutrition avec un coach IA : séances guidées, repas compris d’une photo. Gratuite, sans carte bancaire.",
  applicationName: "Vaiiya",
  // Les moteurs principaux ignorent cette balise, mais elle se lit : elle
  // disait « programme d’entraînement personnalisé » et « suivi progression »,
  // deux promesses que ChatGPT répétait encore le 2026-11-08 et que le
  // positionnement interdit (§5). Elle ne dit plus que ce qui existe.
  keywords: [
    "application musculation", "application nutrition", "coach sportif IA", "coach IA",
    "musculation", "nutrition", "séances guidées", "exercices de musculation",
    "programme musculation", "musculation maison", "prise de masse", "perte de poids",
    "calories", "Vaiiya",
  ],
  authors: [{ name: "Vaiiya" }],
  creator: "Vaiiya",
  publisher: "Vaiiya",
  category: "health",
  // Pas de `alternates.canonical` ici, et ce n'est pas un oubli. Le layout
  // racine est partagé par toutes les routes : une valeur posée ici est héritée
  // par toute page qui ne la redéfinit pas. Elle valait « https://vaiiya.fr »,
  // donc /premium, /conditions, /mentions-legales, /confidentialite et jusqu'à
  // la page 404 se déclaraient doublons de l'accueil, ce qui revient à demander
  // aux moteurs de ne pas les indexer. Chaque page publique porte désormais son
  // propre canonical ; une page sans canonical est simplement canonique
  // d'elle-même, ce qui est le comportement correct par défaut.
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  // Vérification de domaine Trustpilot (preuve sociale + étoiles dans les
  // résultats). Balise « one-time » : une fois le domaine vérifié sur
  // vaiiya.fr (PRODUCTION), elle peut être retirée. `other` rend un
  // <meta name=… content=…> standard dans le <head>.
  other: {
    "trustpilot-one-time-domain-verification-id": "b73e3832-fdaa-401e-8fc1-140de1978830",
  },
  icons: {
    icon: [
      { url: "/icons/icon-48.png?v=7", type: "image/png", sizes: "48x48" },
      { url: "/icons/icon-96.png?v=7", type: "image/png", sizes: "96x96" },
    ],
    shortcut: "/icons/icon-48.png?v=7",
    apple: "/icons/apple-touch-icon.png?v=7",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent", // contenu plein écran sous la barre d'état
    title: "Vaiiya",
  },
  openGraph: {
    type: "website",
    siteName: "Vaiiya",
    title: "Vaiiya : L’application de musculation et de nutrition",
    description: "Séances guidées mouvement par mouvement, repas compris d’une photo et un coach IA qui agit. Gratuite, sans carte bancaire.",
    locale: "fr_FR",
    images: [
      {
        url: "/og-vaiiya-invitation.jpg",
        width: 1734,
        height: 907,
        alt: "Vaiiya – Le sport qui te connaît. Nora et Sacha présentent la nutrition et la musculation.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vaiiya : L’application de musculation et de nutrition",
    description: "Séances guidées, repas compris d’une photo et un coach IA. Gratuite, sans carte bancaire.",
    images: ["/og-vaiiya-invitation.jpg"],
  },
};

/* ⚠️ PAS DE `maximumScale`, ET CE N'EST PAS UN OUBLI : C'EST LE SEUL MOYEN
   D'AGRANDIR LE TEXTE DE VAIIYA.

   L'app écrit 858 de ses tailles de texte en `px` contre 18 en `rem`, donc le
   réglage de taille de police du système n'a quasiment aucun effet ici. Le
   pincement était donc la dernière sortie, et `maximumScale: 1` la fermait :
   quelqu'un qui a besoin d'un texte plus grand n'avait AUCUN recours, sur une
   app qui affiche encore du 10 px.

   ⚠️ ET IL NE PROTÉGEAIT DE RIEN. La seule raison de le poser est d'empêcher
   iOS de zoomer quand on touche un champ de saisie, or ce zoom ne se déclenche
   que sous 16 px et `globals.css` force déjà `input, textarea, select` à 16 px
   sous 768 px. Vérifié : aucun des 54 champs de l'app ne déclare de taille
   propre, ils héritent tous de cette règle. Le remettre ne rendrait donc rien,
   et retirerait à nouveau le zoom. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Essai verre : la barre d'état prend la couleur du haut du dégradé.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F3EEFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0D0918" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    /* ⚠️ `data-scroll-behavior="smooth"` N'EST PAS DÉCORATIF. `globals.css`
       pose `scroll-behavior: smooth` sur <html> (utile pour une ancre dans
       une page). Depuis Next 16, sans cet attribut, Next ne coupe plus ce
       réglage pendant un changement de page : chaque navigation remontait
       donc en haut EN GLISSANT, sous les yeux. Avec lui, l'arrivée sur une
       page est instantanée et le défilement doux reste pour les ancres. */
    <html lang="fr" translate="no" suppressHydrationWarning data-scroll-behavior="smooth" className={`${archivo.variable} ${chiffre.variable} h-full antialiased notranslate`} style={{ backgroundColor: "var(--html-bg)" }}>
      {/* Inline script runs before first paint — prevents dark mode flash */}
      <head>
        {/* Empêche les extensions de traduction (Google Translate, Opera) de casser React */}
        <meta name="google" content="notranslate" />

        {/* La première chose que fait l'app ouverte, c'est parler à Supabase
            (session, profil, journée). On ouvre la connexion pendant que le
            JavaScript se télécharge, au lieu d'attendre qu'il le demande :
            la poignée de main TLS ne se paie plus au démarrage. */}
        {process.env.NEXT_PUBLIC_SUPABASE_URL && (
          <link rel="preconnect" href={new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin} crossOrigin="anonymous" />
        )}

        {/* Écrans de démarrage iOS (PWA standalone) — logo Vaiiya au lieu d'un écran blanc */}
        <link rel="apple-touch-startup-image" media="screen and (device-width:375px) and (device-height:667px) and (-webkit-device-pixel-ratio:2)" href="/splash/splash-750x1334.png?v=5" />
        <link rel="apple-touch-startup-image" media="screen and (device-width:414px) and (device-height:896px) and (-webkit-device-pixel-ratio:2)" href="/splash/splash-828x1792.png?v=5" />
        <link rel="apple-touch-startup-image" media="screen and (device-width:375px) and (device-height:812px) and (-webkit-device-pixel-ratio:3)" href="/splash/splash-1125x2436.png?v=5" />
        <link rel="apple-touch-startup-image" media="screen and (device-width:414px) and (device-height:896px) and (-webkit-device-pixel-ratio:3)" href="/splash/splash-1242x2688.png?v=5" />
        <link rel="apple-touch-startup-image" media="screen and (device-width:390px) and (device-height:844px) and (-webkit-device-pixel-ratio:3)" href="/splash/splash-1170x2532.png?v=5" />
        <link rel="apple-touch-startup-image" media="screen and (device-width:428px) and (device-height:926px) and (-webkit-device-pixel-ratio:3)" href="/splash/splash-1284x2778.png?v=5" />
        <link rel="apple-touch-startup-image" media="screen and (device-width:393px) and (device-height:852px) and (-webkit-device-pixel-ratio:3)" href="/splash/splash-1179x2556.png?v=5" />
        <link rel="apple-touch-startup-image" media="screen and (device-width:430px) and (device-height:932px) and (-webkit-device-pixel-ratio:3)" href="/splash/splash-1290x2796.png?v=5" />
        {/* Thème AVANT le paint → aucun flash. Préf. aura-theme : system|light|dark.
            Défaut = CLAIR (absence de préférence). Seul "system" explicite suit le téléphone. */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var p;try{p=localStorage.getItem('aura-theme');}catch(e){}var dark=p==='dark'||(p==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var el=document.documentElement;if(dark){el.setAttribute('data-theme','dark');}else{el.removeAttribute('data-theme');}}catch(e){}})();` }} />

        {/* Qualité visuelle adaptative : pose la classe perf-lite sur <html> AVANT
            le paint. Priorité au réglage manuel (Paramètres → vaiiya-quality) ;
            sinon mode auto = détection de l'appareil (m = Go RAM, c = cœurs CPU,
            ou préférence système « réduire les animations »). Le CSS + l'orbe
            s'allègent en conséquence. Seuils auto à garder synchro avec perfMode.ts.
            Le second bout (2026-11-30) écoute `touchstart` sans rien faire : sur
            iPhone, Safari n'applique `:active` (le retour au toucher des boutons)
            que si une page écoute le toucher. Passif, il ne retarde aucun geste. */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var q;try{q=localStorage.getItem('vaiiya-quality');}catch(e){}var lite;if(q==='high'){lite=false;}else if(q==='lite'){lite=true;}else{var n=navigator,m=n.deviceMemory,c=n.hardwareConcurrency,r=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;lite=!!(r||(typeof m==='number'&&m<=4)||(typeof c==='number'&&c<=4));}if(lite){document.documentElement.classList.add('perf-lite');}}catch(e){}})();(function(){try{document.addEventListener('touchstart',function(){},{passive:true});}catch(e){}})();` }} />

        {/* UNE APP OUVERTE NE MÉLANGE JAMAIS DEUX VERSIONS (2026-10-27).
            Voir `DEPLOIEMENT` dans next.config.ts : chaque réponse porte la
            version qui l'a servie. Ce script enveloppe `fetch` AVANT que
            Next ne s'en serve, et ne regarde que les requêtes de navigation
            (`_rsc=`). Si la réponse vient d'une autre version, il la jette
            sans la lire et rend un refus : pour un préchargement, Next
            l'ignore ; pour un changement de page, Next charge la page en
            entier, donc la nouvelle version, proprement. Toute autre
            requête (Supabase, l'API, les images) passe sans être touchée.
            ⚠️ Avant de rendre ce refus, il demande au service worker de jeter
            ses copies de pages (attente bornée à 0,7 s) : depuis la v16,
            l'accueil et les onglets s'ouvrent depuis ces copies, et le
            chargement complet qui suit doit venir du réseau, sur la nouvelle
            version, sinon il rouvrirait l'ancienne.
            Absent en local, où il n'y a pas d'identifiant. */}
        {process.env.NEXT_PUBLIC_DEPLOIEMENT && (
          <script dangerouslySetInnerHTML={{ __html: `(function(){try{var m=${JSON.stringify(process.env.NEXT_PUBLIC_DEPLOIEMENT)},f=window.fetch;if(!f||f.__vy)return;var g=function(i){var p=f.apply(window,arguments);var u=typeof i==='string'?i:(i&&(i.href||i.url))||'';if(u.indexOf('_rsc=')<0)return p;return p.then(function(r){var l=r.headers.get('x-vaiiya-deploiement');if(!l||l===m)return r;try{window.__vyNouvelleVersion=l;}catch(e){}try{if(r.body)r.body.cancel();}catch(e){}return new Promise(function(ok){try{var c=navigator.serviceWorker&&navigator.serviceWorker.controller;if(!c)return ok();var k=new MessageChannel();k.port1.onmessage=function(){ok();};c.postMessage({type:'vaiiya-purge'},[k.port2]);setTimeout(ok,700);}catch(e){ok();}}).then(function(){return new Response('',{status:409,statusText:'Nouvelle version',headers:{'content-type':'text/plain'}});});});};g.__vy=true;window.fetch=g;}catch(e){}})();` }} />
        )}

        {/* Session déjà ouverte ? On le sait AVANT le premier paint. L'accueil
            est servi avec la landing publique dans le HTML (c'est ce qui la rend
            lisible sans JavaScript) ; celui qui est déjà connecté ne doit pas la
            voir passer pour autant. `@supabase/ssr` range le jeton dans un cookie
            `sb-<projet>-auth-token`, avec repli sur le localStorage. La bascule
            se fait en CSS (voir `.accueil-attente` dans globals.css), donc le
            rendu React reste identique serveur et client. */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var s=/(^|;\\s*)sb-[^=]*-auth-token/.test(document.cookie);if(!s){try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('sb-')===0&&k.indexOf('-auth-token')>0){s=true;break;}}}catch(e){}}if(s){document.documentElement.classList.add('a-session');try{var f=localStorage.getItem('vaiiya_photo_heros_v2');if(f&&/^[a-z0-9-]+$/i.test(f)){var l=document.createElement('link');l.rel='preload';l.as='image';l.href='/entrainement/'+f+'.webp';l.setAttribute('fetchpriority','high');document.head.appendChild(l);}}catch(e){}}}catch(e){}})();` }} />

        {/* LA PAGE SANS STYLE SE RÉPARE TOUTE SEULE (bug vu par Louis le
            2026-10-18 sur /auth : du texte brut, aucune mise en page). Une
            feuille de style qui ne se charge pas (réseau qui vacille au
            démarrage de la PWA, document d'un ancien build servi depuis le
            cache hors ligne) ne déclenche AUCUNE frontière d'erreur : rien ne
            casse, la page s'affiche simplement nue. On le détecte au `load` :
            `--surface-rgb` est posée par globals.css, donc si elle est vide,
            le CSS n'est pas là. On purge alors le cache HTML du service worker
            et on recharge, UNE fois par minute au plus (marque en
            sessionStorage), pour ne jamais boucler. */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){function v(){try{if(getComputedStyle(document.documentElement).getPropertyValue('--surface-rgb').trim())return;var k='vaiiya_css_reprise',n=Date.now(),t=0;try{t=+sessionStorage.getItem(k)||0;}catch(e){}if(n-t<60000)return;try{sessionStorage.setItem(k,String(n));}catch(e){}try{var c=navigator.serviceWorker&&navigator.serviceWorker.controller;if(c)c.postMessage({type:'vaiiya-purge'});}catch(e){}setTimeout(function(){location.reload();},300);}catch(e){}}if(document.readyState==='complete'){setTimeout(v,0);}else{window.addEventListener('load',function(){setTimeout(v,0);});}})();` }} />

        {/* Données structurées JSON-LD — aide Google à comprendre Vaiiya */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": "https://vaiiya.fr/#organization",
                  name: "Vaiiya",
                  url: "https://vaiiya.fr",
                  logo: {
                    "@type": "ImageObject",
                    url: "https://vaiiya.fr/icons/icon-512.png",
                    width: 512,
                    height: 512,
                  },
                  image: "https://vaiiya.fr/icons/icon-512.png",
                  description: "Vaiiya édite une application web française de musculation et de nutrition, avec un coach IA.",
                  // Seul contact confirmé, celui des mentions légales.
                  email: "bonjour@vaiiya.fr",
                  contactPoint: {
                    "@type": "ContactPoint",
                    email: "bonjour@vaiiya.fr",
                    contactType: "customer support",
                    availableLanguage: ["fr"],
                  },
                  // Les comptes officiels, donnés par Louis le 2026-08-08.
                  //
                  // `sameAs` est ce qui permet à un moteur de comprendre que ce
                  // domaine et ces profils sont la MÊME entité, au lieu de
                  // quatre présences sans lien. Il est posé ici, sur
                  // l'Organization, et nulle part ailleurs : c'est l'éditeur qui
                  // tient des comptes, pas le site ni l'application.
                  //
                  // ⚠️ URL propres uniquement. Un lien copié depuis l'application
                  // Instagram ou TikTok traîne des paramètres de partage
                  // (`igsh`, `_t`, `_r`, `si`…) qui identifient la personne qui a
                  // partagé : ils ne désignent plus le profil de façon stable, et
                  // ils n'ont rien à faire dans une donnée structurée publique.
                  //
                  // Discord n'y est pas : il n'existe pas encore publiquement.
                  // Pas de `foundingDate` ni de `legalName` non plus, rien ne les
                  // atteste. Les mentions légales déclarent un éditeur
                  // particulier non professionnel : ne pas transformer Vaiiya en
                  // société ici.
                  sameAs: [
                    "https://www.instagram.com/vaiiyapro/",
                    "https://www.tiktok.com/@vaiiyapro",
                    "https://www.youtube.com/@vaiiyapro",
                    // La page Trustpilot de vaiiya.fr : elle relie l'entité à ses
                    // avis modérés (§17), sans jamais porter d'AggregateRating
                    // auto-décernée, qui reste interdite (§14). Le domaine a été
                    // vérifié sur Trustpilot, donc l'URL /review/<domaine> est stable.
                    "https://fr.trustpilot.com/review/vaiiya.fr",
                  ],
                },
                {
                  "@type": "WebSite",
                  "@id": "https://vaiiya.fr/#website",
                  url: "https://vaiiya.fr",
                  name: "Vaiiya",
                  // Le nom que Google peut afficher au-dessus du lien, et la phrase
                  // qui dit ce qu’est le site : le nom est partagé (THE FINALS,
                  // une agence néerlandaise), la description lève le doute.
                  alternateName: "vaiiya.fr",
                  description: "L’application de musculation et de nutrition avec un coach IA.",
                  inLanguage: "fr-FR",
                  publisher: { "@id": "https://vaiiya.fr/#organization" },
                  about: { "@id": "https://vaiiya.fr/#application" },
                },
                {
                  "@type": "WebApplication",
                  // Un identifiant stable, et l'application rattachée à son
                  // éditeur : sans ces liens, le graphe décrit trois choses
                  // séparées au lieu d'une seule entité « Vaiiya ».
                  "@id": "https://vaiiya.fr/#application",
                  name: "Vaiiya",
                  url: "https://vaiiya.fr",
                  publisher: { "@id": "https://vaiiya.fr/#organization" },
                  provider: { "@id": "https://vaiiya.fr/#organization" },
                  applicationCategory: "HealthApplication",
                  applicationSubCategory: "Musculation et nutrition",
                  // « Web » seulement : les applications iOS et Android sont
                  // prévues mais n'existent pas. L'annoncer ici serait un fait
                  // faux porté par une donnée structurée, donc repris tel quel
                  // par les moteurs et par les assistants IA.
                  operatingSystem: "Web",
                  inLanguage: "fr-FR",
                  description: "Application web française de musculation et de nutrition avec un coach IA : séances guidées montrées mouvement par mouvement, repas estimés à partir d’une photo, et une progression par rangs sans classement entre utilisateurs.",
                  // Ce que l’application contient, en clair, pour les moteurs et
                  // les IA qui lisent ce graphe. Sans chiffres : ils changent à
                  // chaque vague de contenu, et le layout racine ne doit pas
                  // charger les catalogues pour les compter (`/llms.txt` le fait).
                  featureList: [
                    "Séances guidées, montrées mouvement par mouvement par un personnage animé",
                    "Bibliothèque de mouvements animés pour composer sa propre séance",
                    "Programmes de plusieurs semaines, avec un test au départ et à la fin",
                    "Coach IA en français : il propose, l’utilisateur valide",
                    "Calories et macros d’un repas estimées à partir d’une photo",
                    "Objectif calorique et macros calculés",
                    "Recettes écrites et photographiées, avec leurs macros",
                    "Rang personnel, missions et série de jours, sans classement",
                  ],
                  isAccessibleForFree: true,
                  // Le prix n'est jamais écrit à la main : il vient de plans.ts,
                  // comme la page /conditions. Tant que `VENTE_OUVERTE` est faux
                  // (verrou juridique), rien n'est vendable, donc la seule offre
                  // honnête est le compte gratuit. Le jour où la vente s'ouvre,
                  // l'abonnement apparaît ici tout seul, au bon prix.
                  offers: VENTE_OUVERTE
                    ? [
                        {
                          "@type": "Offer",
                          price: "0",
                          priceCurrency: "EUR",
                          description: "Compte gratuit, sans carte bancaire.",
                        },
                        {
                          "@type": "Offer",
                          price: (PLANS.premium.priceCents / 100).toFixed(2),
                          priceCurrency: "EUR",
                          description: "Vaiiya+, par mois, résiliable à tout moment.",
                        },
                        ...(PLANS.premium.priceAnnuelCents
                          ? [{
                              "@type": "Offer",
                              price: (PLANS.premium.priceAnnuelCents / 100).toFixed(2),
                              priceCurrency: "EUR",
                              description: "Vaiiya+, par an, payé en une fois.",
                            }]
                          : []),
                      ]
                    : {
                        "@type": "Offer",
                        price: "0",
                        priceCurrency: "EUR",
                        description: "Compte gratuit, sans carte bancaire. L’abonnement Vaiiya+ n’est pas encore ouvert à la souscription.",
                      },
                },
              ],
            }),
          }}
        />
      </head>
      <body className="min-h-full notranslate" translate="no">
        {/* Voile léger derrière la barre d'état (lisibilité de l'horloge en mode plein écran) */}
        <div aria-hidden style={{ position: "fixed", top: 0, left: 0, right: 0, height: "env(safe-area-inset-top)", zIndex: 1, pointerEvents: "none", background: "linear-gradient(to bottom, rgba(45,33,80,0.18), transparent)" }} />
        <ConfigMouvement>
        <AuthProvider>
          <PresenceDuJour />
          {/* ⚠️ `GuideProvider` ENGLOBE `AssistantProvider`, et l'ordre n'est
              pas décoratif : c'est le cerveau de l'assistant qui lit le
              Guide pour choisir ses phrases, donc il doit être à
              l'intérieur. Monté ici depuis le 2026-08-19 (il ne vivait que
              sur `/bienvenue`) parce que le Guide parle maintenant dans la
              conversation et se change dans les paramètres : deux surfaces
              globales, qu'un provider de route ne peut pas servir.
              ⚠️ Tant que `20260818_guide_id.sql` n'est pas collé, la
              lecture échoue, l'état vaut « inconnu », et « inconnu » ne
              redirige personne et ne change aucun texte : l'app se
              comporte exactement comme avant. */}
          <GuideProvider>
          {/* Le rang peut monter n'importe où : la célébration vit au-dessus
              de tout (elle se rend dans un portail vers `document.body`, donc
              sa place dans l'arbre ne change rien à son empilement).
              ⚠️ Elle est DANS `GuideProvider` : c'est le Guide qui te tend la
              récompense, et hors du fournisseur il serait « inconnu » pour
              tout le monde. */}
          <CelebrationRang />
          {/* L'invitation à laisser un avis. Comme la célébration, elle répond à
              un moment de satisfaction qui peut survenir n'importe où, donc elle
              vit dans le layout. Elle s'affiche une seule fois par personne. */}
          <InvitationAvis />
          <AssistantProvider>
            <WorkoutLaunchProvider>
              {/* ⚠️ LA GARDE, montée le 2026-08-22 (phase 1C). Elle
                  n'envoie vers les premiers pas que sur l'état « aucun »,
                  c'est-à-dire quand la base a bel et bien répondu que
                  personne n'a choisi de Guide. « inconnu » (colonne pas
                  encore là, hors ligne) ne redirige jamais : c'est ce qui
                  empêche d'enfermer quelqu'un dans un écran qui a besoin
                  du réseau pour en sortir. */}
              {/* Le pseudo passe AVANT le Guide : un compte Google choisit
                  d'abord son pseudo (GardePseudo), puis son Guide. */}
              <GardeConnexion />
              <GardePseudo />
              <GardeGuide />
              <Navigation />
              <MainWrapper>{children}</MainWrapper>
              <RappelProfil />
              <DemandeConsentementDiffere />
              <PWARegister />
              <AnnonceParrainage />
              <AssistantSheetDiffere />
              <PrechargeDifferes />
              <PremiumBanner />
            </WorkoutLaunchProvider>
          </AssistantProvider>
          </GuideProvider>
        </AuthProvider>
        </ConfigMouvement>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
