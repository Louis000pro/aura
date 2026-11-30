# La fluidité de Vaiiya

Demande de Louis, 2026-10-27 : « Vaiiya manque de fluidité. Quand on change de
page, quand on appuie sur des boutons, quand on fait des actions. » Ce document
dit ce qui ralentissait, mesuré dans le code et dans les erreurs de production,
ce qui a été changé, et les règles qui empêchent d'y revenir.

## Ce qui ralentissait

1. **Chaque changement d'onglet remontait la page en glissant.** `globals.css`
   pose `scroll-behavior: smooth` sur `<html>`. Depuis Next 16, Next ne coupe
   plus ce réglage pendant une navigation sauf si `<html>` porte
   `data-scroll-behavior="smooth"` (guide de migration vers la version 16). Le
   `window.scrollTo(0, 0)` de la barre de navigation héritait aussi du
   défilement doux. Résultat : la nouvelle page arrivait en bas, puis
   remontait sous les yeux.
2. **La barre du bas se reconstruisait à chaque rendu.** Ses onglets étaient un
   composant déclaré dans le corps de `Navigation` : un nouveau type à chaque
   rendu (changer de page, passer les 12 px de défilement, relire le rang),
   donc cinq onglets démontés puis remontés, leurs préchargements rejoués, la
   pastille qui glisse repartie de zéro. Le lint le signalait déjà
   (`react-hooks/static-components`, quatre fois).
3. **Le proxy réveillait une fonction pour chaque navigation interne.** Il ne
   fait quelque chose que pour l'ouverture d'une page (`sec-fetch-dest:
   document`), mais son `matcher` laissait passer toutes les requêtes, y
   compris les navigations et les préchargements de Next. Il tourne sur
   Node.js (`functions-config-manifest.json`) : chaque requête passait par une
   fonction Vercel, parfois à froid, avant d'aller chercher une page statique.
4. **Le service worker servait des réponses de navigation d'hier.** Les
   requêtes de navigation de Next (`?_rsc=`) tombaient dans sa règle « le
   reste », en stale-while-revalidate : il répondait avec la copie gardée,
   souvent d'une version précédente, et Next devait alors recharger la page en
   entier. Chaque préchargement écrivait en plus dans le cache.
5. **Revenir sur un onglet repartait de zéro.** L'accueil relisait sa journée
   (`useJournee` : quatre à cinq allers-retours à la base, l'un après l'autre)
   et montrait son squelette jusqu'à une seconde et demie, à chaque retour.
   Nutrition reposait « Aujourd'hui » vide le temps d'une requête, la liste
   des discussions aussi.
6. **Une app restée ouverte pendant une mise en ligne plantait.** Toutes les
   erreurs client de la semaine du 2026-10-20 viennent de là
   (`photoDuGuide is not a function`, `workoutSessions` indéfini, React #130
   et #306, `ChunkLoadError`), chacune quelques minutes après un push. Le
   routeur de Next décode une réponse de navigation (et charge les morceaux de
   code qu'elle cite) AVANT de comparer les versions
   (`fetch-server-response.js`, `segment-cache/cache.js`), et le runtime de
   Turbopack garde le premier code reçu pour chaque module : l'ancienne page
   tournait avec deux versions mélangées. Les noms des fichiers, eux, suivent
   bien leur contenu (vérifié par deux builds qui ne diffèrent que d'un
   module : 152 fichiers identiques, 5 renommés, aucun nom réutilisé).
7. **L'analyse photo des repas ne marchait plus.** Les deux modèles d'images
   utilisés ont été retirés par Groq (Llama 4 Maverick le 2026-03-09, Scout le
   2026-07-17) et aucune variable `VISION_MODELS` n'était posée : chaque photo
   faisait quatre appels refusés, puis échouait.
8. **Toucher le profil d'un ami ou les infos d'une discussion ne montrait
   rien** le temps que le serveur réponde : deux routes dynamiques sans
   `loading.tsx`.

## Ce qui a été changé

| Quoi | Où |
| --- | --- |
| `data-scroll-behavior="smooth"` sur `<html>`, `scrollTo` en `behavior: "instant"` | `app/layout.tsx`, `components/Navigation.tsx` |
| L'onglet devient un composant déclaré une fois (`OngletNav`) ; `/profil` est préchargé avec les quatre onglets | `components/Navigation.tsx` |
| `touch-action: manipulation` sur ce qui se touche | `app/globals.css` |
| Le proxy ne tourne que pour l'ouverture d'une page (`has: sec-fetch-dest = document`) | `proxy.ts` |
| Service worker v14 : `_rsc` au réseau, jamais en cache ; API, Supabase et navigations hors du service worker sur Chrome 123+ (`addRoutes`) | `public/sw.js` |
| Chaque réponse porte `x-vaiiya-deploiement`, et un script du `<head>` refuse une réponse de navigation d'une autre version avant que Next ne la lise : Next charge alors la page en entier | `next.config.ts`, `app/layout.tsx` |
| La mémoire de session : un écran remontre ce qu'il a déjà montré, ses lectures repartent derrière | `lib/memoireSession.ts`, `hooks/useJournee.ts`, `app/AccueilClient.tsx`, `components/NutritionTab.tsx`, `components/communaute/ConversationListPane.tsx` |
| Qwen 3.8 27B pour la vision, en mode réponse directe (`reasoning_effort: "none"`) | `lib/visionRepas.ts` |
| `loading.tsx` pour `/profil/[username]` et `/communaute/[id]/infos` | `app/…/loading.tsx` |
| Le fondu de 200 ms à chaque changement de page est retiré (OK de Louis, 2026-10-27) : la page arrive à 100 % tout de suite. L'enveloppe et son `will-change: opacity` restent, pour que l'empilement des fenêtres ne change pas | `app/template.tsx` |
| Ménage du code (2026-10-27) : la table des exercices du catalogue et celle des titres sortent du lecteur de séance, donc le lecteur ne part plus avec Entraînement ni avec le profil | `lib/exercicesCatalogue.ts` |
| La scène du passage de rang devient un morceau chargé à la demande, préchargé au repos ; son écouteur reste au démarrage | `components/rang/SceneRang.tsx`, `CelebrationRang.tsx`, `Differes.tsx` |
| Le contexte de la visite guidée n'importe plus la liste des chapitres (elle tirait toutes les scènes) | `context/GuidedTourContext.tsx`, `GuidedTour.tsx` |
| `PhotoRonde` vit avec le cadre de la photo : la barre du haut ne tire plus la carte de rang entière | `components/rang/IdentiteRang.tsx` |
| Les gestes de l'assistant (`open`…) ont leur contexte, stable : l'accueil, Entraînement, Nutrition, le lecteur et l'orbe ne refont plus leur rendu à chaque mot d'une réponse | `context/AssistantContext.tsx` (`useGestesAssistant`) |

## Les règles, pour ne pas y revenir

- **Jamais de `:has()` dans `globals.css`.** Une règle qui dépend d'une page vit dans
  un `<style>` rendu par cette page.
- **Une animation arrêtée hors de l'écran se déclare dans une liste, jamais avec
  `*`.** L'étoile fait recalculer tout le sous-arbre.
- **`content-visibility: auto` : la réserve de hauteur est celle du contenu.** Le padding
  s'y ajoute, et une réserve trop haute fait bouger la fin de la page.
- **Une position se mesure une fois, puis quand la page change de taille.** Jamais
  pendant le défilement, et `scrollY` se lit dans l'évènement.
- **Jamais un composant déclaré dans le corps d'un autre.** Il serait recréé à
  chaque rendu. Le lint le dit (`react-hooks/static-components`).
- **Tout `scrollTo` ou `scrollIntoView` d'une navigation porte
  `behavior: "instant"`.** Le défilement doux du site est pour les ancres.
- **Une route dynamique a son `loading.tsx`**, avec le même indicateur que la
  page pendant sa lecture, pour que rien ne saute de l'un à l'autre.
- **Un écran qui lit la base à son montage garde sa dernière publication**
  (`ecrireMemoire`) et l'oublie sur l'évènement qui la rend périmée
  (`oublierSur`). La clé porte le compte, et le jour quand l'écran en dépend.
  Un geste relit toujours la base avant d'écrire : la mémoire ne sert qu'à
  l'affichage.
- **Le service worker ne garde jamais une réponse `_rsc`**, et une route de
  `addRoutes` ne peut pas faire échouer l'installation (`.catch`).
- **Le proxy ne s'élargit pas** : ce qu'il fait doit pouvoir s'écrire en
  condition de `matcher`.
- **Le script du `<head>` qui compare les versions ne se retire pas**, et ne
  touche que les requêtes `_rsc` : Supabase, l'API et les images passent sans
  lui. Il s'éteint seul en local (pas d'identifiant).
- **Un modèle d'IA codé en dur se vérifie sur la page « Deprecations » du
  fournisseur** avant chaque chantier qui en dépend.
- **Une donnée ne s'importe jamais depuis un fichier de composant.** Importer
  une table depuis `WorkoutGuideModal.tsx` y attachait tout le lecteur et ses
  dépendances : un import statique tire le module ENTIER. Les données et les
  règles pures vivent dans `lib/` ; un `import type` ne coûte rien.
- **Ce qui ne s'affiche que sur un évènement se charge à la demande**, avec
  un écouteur léger qui reste au démarrage et garde l'évènement le temps que
  le morceau arrive (`CelebrationRang` → `SceneRang`), préchargé au repos par
  `PrechargeDifferes`. Le chargement raté rend `null`, jamais une page en
  erreur.
- **Un écran qui ne fait qu'ouvrir la conversation lit `useGestesAssistant()`**,
  jamais `useAssistant()` : le contexte complet change à chaque mot reçu d'une
  réponse, et tous ses lecteurs refont leur rendu.
- **Mesurer avant et après**, avec le même script, sur le HTML prérendu
  (`.next/server/app/*.html` liste ce que chaque page charge à l'ouverture) ;
  `next experimental-analyze --output` dit ce que pèse chaque module, chargé
  tout de suite ou à la demande.

## Vérifié

- `npx tsc --noEmit`, `npm run build`, les bancs `check:programme`,
  `check:vision`, `check:nutrition`, `check:reprise`, `check:ouverture`,
  `check:matin`, `check:rangs`, `check:secours`, `check:css`,
  `check:missions`. `check:echelle` garde ses 26 écarts d'avant, aucun neuf.
- Le lint des fichiers touchés passe de 7 problèmes à 2, aucun nouveau.
- En production locale (`next start`), dans le navigateur : le service worker
  v14 s'installe et prend la main ; une réponse de navigation porte la bonne
  version ; un changement de page reste une navigation douce ; plus aucune
  réponse `_rsc` dans le cache.
- **Le scénario de mise en ligne, de bout en bout** : une page ouverte sur une
  version A, le serveur passé sur une version B, puis un lien touché dans
  l'ancienne page. Elle charge la page demandée en entier, sur la version B,
  sans aucune erreur de l'app.
- Le script du `<head>`, dans Node, sur huit cas (même version, autre version,
  adresse objet comme Next les passe, réponse sans en-tête, Supabase, API,
  panne réseau, double installation).

**Pas vu dans le vrai écran** (derrière la connexion) : la mémoire de session de
l'accueil, d'Entraînement, de Nutrition et de Communauté, ni sur iPhone ni sur
Android. **Pas mesuré contre l'API** : la vision Qwen (la clé Groq n'existe que
sur Vercel). `addRoutes` n'est pas vu sur un vrai Android (le navigateur de test
est un Chromium de bureau).

## L'ouverture instantanée (2026-11-18)

Louis : « quand on ouvre le site ou le raccourci, ça prend environ 2,5
secondes ; je veux que ce soit quasiment instantané, et qu'en revenant sur
l'accueil depuis Nutrition, rien ne se recharge ».

Ce que l'ouverture attendait, dans l'ordre : le HTML au réseau (service worker
en réseau strict), puis `getSession()`, qui part au serveur d'authentification
quand le jeton a expiré (l'app rouverte après plus d'une heure), puis les
lectures de la journée, puis le décodage des images avant la révélation de
l'accueil.

| Quoi | Où |
| --- | --- |
| Service worker v16 : l'accueil et les onglets (`ECRANS_INSTANTANES`) s'ouvrent depuis la copie gardée sur l'appareil, la page fraîche est demandée en même temps et rangée pour la fois suivante. Une copie d'une autre version jette toutes les autres et prévient la page ; une copie de plus de 7 jours n'est plus rendue | `public/sw.js` |
| Une mise en ligne se rattrape : si personne n'a encore touché l'écran, la page se recharge aussitôt sur la nouvelle version (une fois au plus par 30 s) ; sinon le prochain changement de page se fait en entier | `components/PWARegister.tsx`, script du `<head>` (il purge le cache avant de rendre son refus) |
| L'installation du service worker télécharge 4 fichiers à la fois, chacun limité à 15 s, et ne relève plus que de vrais fichiers (`.js`, `.css`, `.woff2`) | `public/sw.js` |
| Le dernier compte affiché est gardé sur l'appareil et montré tout de suite si un jeton est présent ; Supabase confirme derrière | `context/AuthContext.tsx` (`CLE_INSTANTANE`) |
| La mémoire de session de l'accueil, de la journée, de Nutrition et des discussions est aussi gardée sur l'appareil (`vaiiya_mem:`), 36 h au plus, effacée à la déconnexion et par l'écran de secours | `lib/memoireSession.ts` (`PERSISTES`, `VERSION_MEMOIRE`) |
| Un compte qui n'a plus de « première journée » à voir est retenu sur l'appareil : l'accueil ne refait plus deux comptages avant de s'afficher | `components/accueil/usePremierAccueil.ts` |

⚠️ **Le service worker restait bloqué à l'installation** dans un Chrome sans
fenêtre, avec la v15 comme avec la v16 telle qu'écrite au départ : une
vingtaine des 53 téléchargements lancés d'un coup ne se terminaient jamais,
donc il ne prenait jamais la main. Avec la file de 4 et la limite de 15 s,
il est actif en moins de 5 secondes. Pas vérifié sur vaiiya.fr (le navigateur
de test n'y accède pas) : il est possible qu'il ne se soit jamais activé chez
une partie des gens.

Mesuré en local, sur le build de production, deux versions servies l'une
après l'autre : la réouverture rend la page en 40 à 70 ms (servie par le
service worker) ; après une mise en ligne, l'ancienne page s'affiche, se
recharge une fois sur la nouvelle, puis plus rien ne bouge.

**Écarté : `cacheComponents` et `<Activity>`.** Essayé le 2026-11-18 : la
moindre date lue dans un composant client sans `<Suspense>` fait échouer le
build, et la réponse prévue rend chaque page en partie au serveur à chaque
requête, donc une ouverture plus lente, l'inverse du but.

**Règles.**
- Si tu changes la forme gardée par un écran de `PERSISTES`, monte
  `VERSION_MEMOIRE`.
- `ECRANS_INSTANTANES` ne contient que des pages statiques (`○` au build).
- `secoursErreur.ts` recopie le préfixe `vaiiya_mem:` (il n'importe rien) : les
  deux se changent ensemble.
- Le premier écran du jour passe encore par la révélation de l'accueil (la
  mémoire de l'accueil porte le jour) : ce sont les ouvertures suivantes qui
  sont instantanées.

**Pas vu sur un vrai téléphone**, ni derrière la connexion.

## Les gestes et les animations (2026-11-30)

Louis : « sur les transitions, les clics, les slides et toute animation, dans
tous les onglets, une grosse fluidification ». Relu dans le code, tout ce qui
bouge, avec trois questions : qu'est-ce qui répond au doigt avant que le
travail commence ; qu'est-ce qui tourne sur le fil principal alors que le
compositeur pourrait le faire ; qu'est-ce qui fait attendre pour rien.

| Ce qui saccadait ou faisait attendre | Ce qui a changé | Où |
| --- | --- | --- |
| La pastille de la barre du bas ne bougeait qu'une fois la nouvelle page rendue : rien ne répondait au doigt pendant ce temps | L'onglet touché s'allume au clic (`vise`), la page suit ; oublié après 4 s si la navigation n'aboutit pas | `components/Navigation.tsx` |
| Son glissement mêlait `border-radius` et `transform` : toute l'animation tournait sur le fil principal, occupé à dessiner la page | Deux animations : le `transform` part au compositeur, l'arrondi à côté | `components/Navigation.tsx` (`BulleNavigation`) |
| Une trentaine de voiles plein écran floutés (`backdrop-filter`) derrière les feuilles, les modales et le tunnel : tout l'écran refloué à chaque image de l'ouverture, et pendant toute la séance derrière le tunnel | Un voile qui assombrit, sans flou, un peu plus dense pour séparer autant ; c'était déjà le voile de la feuille de la communauté. Même chose pour le flou posé sur des panneaux déjà opaques (il ne voyait rien) | 30 fichiers |
| Un flou par bulle de discussion sur l'affiche du relais, recalculé à chaque défilement du fil | Retiré (le fond est déjà flou) | `app/communaute/[id]/page.tsx` |
| Les lecteurs de cours (mini-cours et nutrition) passaient la barre de lecture par un état React : tout l'article se redessinait à chaque pixel de défilement | La barre s'écrit directement (`ref`, `scaleX`) | `AdviceReaderSheet.tsx`, `nutrition/LecteurCours.tsx` |
| Les onglets internes attendaient le rendu du contenu pour s'allumer | Entraînement : l'onglet a son état à lui et la vue part en `startTransition` ; Communauté : le contenu suit par `useDeferredValue` | `planning/OngletsEntrainement.tsx`, `communaute/ConversationListPane.tsx` |
| Les écrans des portes « On mange où ? » et les étapes des modales repas, dans un `AnimatePresence mode="wait"` sans durée : framer prenait 0,3 s et un ressort à la sortie, puis autant à l'entrée | 0,16 s, écrit | `MealSituationHero.tsx`, modales photo, carte, code-barres |
| Les onglets du profil : 0,3 s de sortie, puis 0,3 s d'entrée | 0,18 s | `app/profil/page.tsx` |
| Les modales centrées avaient chacune leur ressort mou (elles montaient trop haut puis redescendaient), et leurs `y` et `scale` tournaient en JavaScript | Une seule ouverture (`FENETRE`), en chaîne `transform` (jouée par le navigateur), sans rebond, la courbe des feuilles du bas | `lib/animationsFenetre.ts` |
| Les barres de progression (rang de l'accueil, fin de séance, segments du tunnel) animaient leur largeur : une mise en page à chaque image | `clip-path` sur un trait plein (bouts ronds gardés) | `MaJournee.tsx`, `FinDeSeance.tsx`, `WorkoutGuideModal.tsx` |
| Les lignes de balayage des scanners animaient `top`, en boucle, pendant que la caméra tourne | Un cadre qui glisse en `transform` | modales photo, carte, code-barres |
| Les interrupteurs animaient `left` (`transition-all`), le vumètre du micro sa hauteur douze fois par seconde | `translateX`, `scaleY` | 6 interrupteurs, `NavOrb.tsx` |
| « Réduire les animations » coupait les animations CSS, pas celles de framer-motion | `MotionConfig reducedMotion="user"` à la racine | `components/ConfigMouvement.tsx` |
| Un rail horizontal arrivé au bout passait le geste à la page (rebond, retour en arrière sur Android) | `overscroll-behavior-x: contain` sur les rails | `app/globals.css` |
| Sur iPhone, `:active` (le retour au toucher) ne s'applique que si la page écoute le toucher | Un écouteur `touchstart` passif, vide, dans le `<head>` | `app/layout.tsx` |
| Pendant une séance, le tunnel réécrit le brouillon de reprise chaque seconde ; sa lecture (`useSyncExternalStore`) rendait un nouvel objet chaque seconde : le fournisseur du lanceur, le tunnel et l'écran caché dessous (accueil ou Entraînement entiers) se redessinaient une fois par seconde pendant toute la séance | Le brouillon ne se relit pas tant qu'un lecteur est ouvert (personne ne s'en sert pendant ce temps) ; il se relit dès la fermeture | `context/WorkoutLaunchContext.tsx` |
| Les vignettes animées des mouvements continuaient de tourner une fois sorties de l'écran : dans la bibliothèque, après un défilement, les 102 personnages tournaient ensemble | La boucle s'arrête hors écran, les poses restent montées | `seance/ExerciseThumb.tsx` |
| L'entrée des feuilles du bas (`PanneauFeuille`, une vingtaine) montait de 48 px par un variant framer sur `y`, en JavaScript, pendant que la feuille montait son contenu | Une animation CSS (`vy-feuille-entree`) jouée par le compositeur ; sans remplissage, elle rend la main à framer pour le glissement au doigt et la sortie | `PoigneeFeuille.tsx`, `globals.css` |
| Une envie ouverte retriait toute la banque de recettes (et une fois par puce possible) à chaque rendu de Nutrition | Mémorisé par envie et par régime (`vueEnvie`) | `NutritionTab.tsx` |
| Le titre d'Entraînement et l'en-tête du profil réapparaissaient en fondu (0,5 s et 0,4 s) à chaque visite de l'onglet | Là dès l'arrivée, comme le reste de la page | `app/progression/page.tsx`, `app/profil/page.tsx` |
| Les boucles infinies de framer (chargeurs qui tournent, flottement de la gemme, cloche, lueurs, points « en train d'écrire », reflets de chargement) tournaient en JavaScript à chaque image, donc saccadaient pendant les chargements | En chaîne `transform` : jouées par le navigateur (vérifié dans `motion-dom`, `acceleratedValues` : `opacity`, `clipPath`, `filter`, `transform` ; pas avec `repeatDelay`) | une vingtaine de fichiers |

**Règles ajoutées.**
- **Ce qui répond au doigt ne doit pas attendre la page.** Un onglet, une
  pastille, un trait d'onglet : leur état vit dans un petit composant ou se
  pose au clic, et le travail lourd part en transition.
- **Jamais de `backdrop-filter` sur un voile plein écran**, ni sur une surface
  déjà opaque, ni sur un élément répété dans une liste qui défile. Le verre
  reste pour ce qui flotte seul (la barre du bas, les ronds du haut, une
  pastille sur une photo).
- **Une animation framer qui doit glisser quoi qu'il arrive s'écrit en chaîne
  `transform`** (avec `opacity`) : `y`, `x` et `scale` sont recalculés en
  JavaScript à chaque image. Ne jamais mêler une propriété non accélérée
  (`border-radius`, `width`, `top`) aux images clés d'un `transform`.
- **Jamais `width`, `height`, `top` ou `left` animés en boucle ou à chaque
  geste** : `scaleX`, `scaleY`, `translate` ou `clip-path`.
- **Un `AnimatePresence mode="wait"` écrit ses durées** (0,16 à 0,2 s) : la
  valeur par défaut fait attendre l'utilisateur deux fois.
- **Une valeur qui suit le défilement ne passe pas par un état React** : elle
  s'écrit dans le style d'un élément tenu par une `ref`.

**Pas fait, et pourquoi.**
- Les pastilles floutées des cartes du catalogue (durée, niveau, ⋯ : jusqu'à
  trois par carte) restent floutées : le verre clair sur la photo est une
  décision de Louis du 2026-10-10, et sans flou une pastille blanche à 18 %
  ne se lit plus sur une photo claire. À trancher avec lui (pastille sombre,
  ou flou coupé seulement en mode allégé).
- Les sections qui s'ouvrent en hauteur (`height: "auto"`, une dizaine) gardent
  leur animation : courte et rare, et la remplacer ferait sauter le contenu
  du dessous.
- Le compilateur React reste coupé (`next.config.ts`) : c'est lui qui éviterait
  que chaque état redessine un écran entier, mais il avait cassé les vidéos et
  l'auth ; c'est un chantier à part, à tester écran par écran.

**Pas vu sur un vrai téléphone**, ni derrière la connexion : types, build,
lint (aucun avertissement neuf) et bancs seulement.

## La vitrine, mesurée le 2026-11-04

Louis : « Elle doit être fluide et le slide naturel. » Sauf `:has()`, retiré tout de
suite de la production, ce qui suit vit sur la branche `vitrine-seconde-passe` jusqu'à
son GO. Mesuré sur le vrai build, dans un Chrome sans fenêtre ralenti quatre fois,
page entière à 900 px/s.

| Poste | Avant | Après |
| --- | --- | --- |
| Tri des styles (`SelectorStats`, 6 000 premiers px) | 1 719 ms | 267 ms |
| Préparation des couches (`Layerize`, page entière) | 1 545 ms | 669 ms |
| Plus gros recalcul d'un coup | 283 éléments | 147 éléments |

⚠️ **Le nombre d'images par seconde ne prouve rien sur cette machine** : la même
version a donné de 294 à 744 images sur la même descente. On lit les postes de
travail d'une trace, jamais une cadence. Ce qui marche : défiler depuis la page, dans
une boucle d'image (`Input.synthesizeScrollGesture` ne bouge pas `scrollY` ici, et
le premier essai a mesuré le haut de la page sans le savoir) ; `--disable-3d-apis`
pour retirer le logo WebGL, que le rendu logiciel rend lent pour rien ; la catégorie
`disabled-by-default-blink.debug` pour le coût de chaque sélecteur. Sans
`recordMode` léger, `disabled-by-default-devtools.timeline` produit une trace que
Node n'arrive plus à relire.

Ce qui coûtait, du plus lourd au plus léger :

- **`html:has(...)` dans `globals.css`.** Le navigateur reparcourt toute la page à
  chaque recalcul de style de `<body>`. C'était 88 % du tri des styles, sur tous les
  écrans de l'app. La règle vit désormais dans un `<style>` rendu par la page.
- **La page entière à chaque image.** `Layerize` et `PrePaint` suivent la longueur de
  la page, pas ce qui bouge. `content-visibility: auto` retire les sections à plus d'un
  écran et demi du doigt.
- **`[data-repos] *`.** Chaque section qui entrait ou sortait recalculait tout son
  sous-arbre, pseudo-éléments compris : jusqu'à 283 éléments d'un coup, en plein
  défilement. La mise au repos est maintenant une liste de ce qui tourne.
- **`scrollY` lu dans la boucle d'image**, juste avant que les scènes n'écrivent : deux
  recalculs par image au lieu d'un.
- **Un écouteur de défilement permanent** dans la vitrine, et un autre dans
  `Navigation`, qui ne s'affiche pas sur la vitrine pour un visiteur.
- **Des attentes réveillées 25 fois par seconde** (`veilleur.horloge`), passées à 4.
- **`clip-path` sur un canevas et `filter` sur le ticket (devenu le bilan)** : une passe de plus pour
  la carte graphique à chaque image, ou à chaque ligne qui sort. Non mesurable ici
  (rendu logiciel), retirés par principe.

## Mesuré : ce que chaque page charge à l'ouverture (2026-10-27)

JavaScript, hors polyfills des vieux navigateurs, en Ko compressés (gzip),
avant et après le ménage du code. Même script, même machine, deux builds.

| Page | Avant | Après |
| --- | --- | --- |
| Commun à toutes les pages | 409 | 388 |
| Entraînement (`/progression`) | 572 | 507 |
| Profil | 506 | 462 |
| Nutrition | 562 | 542 |
| Accueil (`/`) | 449 | 429 |
| Communauté | 439 | 419 |

Le CSS ne bouge presque pas (22 → 21 Ko) : Next garde avec le layout le CSS
des morceaux chargés à la demande.

## Ce qui reste, et pourquoi ce n'est pas fait

- **Les règles d'accès de Supabase.** Le conseiller signale 161 politiques qui
  relisent `auth.uid()` à chaque ligne, 130 politiques permissives en double et
  44 clés étrangères sans index. Supabase mesure de 179 à 9 ms sur de grosses
  tables en écrivant `(select auth.uid())`. Avec le volume actuel (quelques
  milliers de lignes), le temps est dans le réseau, pas dans la base. À faire
  quand les tables grossiront, en SQL à coller par Louis, politique par
  politique.
- **framer-motion en `LazyMotion`.** La documentation annonce un module de
  départ sous 5 Ko au lieu de la bibliothèque entière ; c'est un passage sur
  des dizaines de fichiers (`motion.` vers `m.`).
- **Le `will-change: opacity` permanent de l'enveloppe des pages**
  (`app/template.tsx`), qui fait de chaque page un calque et un contexte
  d'empilement. Le fondu qu'il servait est retiré ; le retirer lui aussi
  changerait l'empilement des fenêtres posées dans les pages sous la barre du
  bas : à vérifier écran par écran avant.
- **Le cerveau de l'assistant** (`context/AssistantContext.tsx`, 3 000 lignes)
  est chargé sur toutes les pages, parce qu'il est monté dans le layout. Mesuré
  le 2026-10-27 : il tire à lui seul 33 Ko compressés au démarrage (20 modules :
  le planning, le moteur du Guide, la connaissance du site…). Le couper en un
  fournisseur léger et un moteur chargé à la conversation est le plus gros gain
  restant, et le plus risqué.
- **Les banques du mot du jour** (`MATIN`, `CONSEILS_MATIN`, 37 Ko de source
  dans `lib/guides.ts`) partent avec toutes les pages, parce que `guides.ts` est
  chargé au démarrage et qu'elles y vivent. Les sortir dans un fichier lu par
  le seul mot du jour gagnerait environ 10 Ko compressés, mais touche la règle
  verrouillée « toute phrase passe par `lib/guides.ts` » : à trancher avec
  Louis.
- **La banque de recettes** part entière avec Nutrition (environ 640 Ko bruts,
  les étapes de chaque recette comprises) ; ne charger les étapes qu'à
  l'ouverture d'une fiche, comme les textes des cours, serait le gain de cette
  page. Les mini-cours d'Entraînement (`adviceArticles.ts`, 65 Ko bruts) sont
  dans le même cas.
- **`cacheComponents` et `<Activity>`** garderaient chaque onglet visité
  monté, avec tout son état (documentation de Next 16, « Preserving UI
  state »). C'est la version complète de la mémoire de session, mais la
  migration touche tout le rendu serveur : un chantier à part.

## Sources

- Next.js 16, documentation embarquée (`node_modules/next/dist/docs/`) :
  « Linking and Navigating », « Ensuring instant navigations », « Preserving
  UI state », `cacheComponents`, `deploymentId`, `proxy` (matcher `has`), et
  le guide de migration vers la version 16 (Scroll Behavior Override).
- [web.dev, Optimize Interaction to Next Paint](https://web.dev/articles/optimize-inp)
- [Emil Kowalski, mobile-native](https://www.ui-skills.com/skills/emilkowalski/mobile-native)
- [Chrome, Service Worker Static Routing API](https://developer.chrome.com/blog/service-worker-static-routing)
  et [MDN, InstallEvent.addRoutes()](https://developer.mozilla.org/en-US/docs/Web/API/InstallEvent/addRoutes)
- [Supabase, RLS Performance and Best Practices](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv)
- [Groq, Model Deprecations](https://console.groq.com/docs/deprecations),
  [Groq, Vision](https://console.groq.com/docs/vision) et
  [Groq, Qwen 3.8 27B](https://console.groq.com/docs/model/qwen/qwen3.8-27b)
- [Motion, LazyMotion](https://motion.dev/motion/lazy-motion/)
- [Mozilla, bug 1828248](https://bugzilla.mozilla.org/show_bug.cgi?id=1828248)
  (le coût de `backdrop-filter` au défilement sur Android)
