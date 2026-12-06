# Brief : refaire les mouvements animés avec Sasha et Nora

Pour l'agent qui reprend le chantier (Codex ou un autre). Depuis le
2026-12-06, Claude dessine Sasha et Codex adapte Nora : si tu fais Nora, lis
d'abord `nora-codex.md`. Lis ce brief en
entier, puis `docs/mouvements/recette.md`, qui donne les prompts et les
réglages. Le brief dit le but, ce qu'on a appris et pourquoi ; la recette dit
comment on l'a fait. Tu as le droit d'améliorer la façon de faire : le but et
les règles de qualité ne bougent pas, le reste peut évoluer si tu trouves mieux.

## Le but

Le tunnel de séance montre un personnage animé pour chacun des 102 mouvements
(`src/lib/exerciseGuides.ts`, images dans `public/entrainement/guides/`). Les
anciennes animations sont floues, déformées par endroits, et les transitions
sautent. Louis veut les refaire toutes avec les nouvelles références de Sasha
et de Nora, une bonne fois, sans avoir à y revenir :

- net, en pleine définition ;
- le personnage identique d'une pose à l'autre : coiffure, peau, proportions,
  tenue ;
- le logo V bien placé (poitrine gauche, cuisse gauche), aucune autre marque ;
- le bas du jogging posé sur la basket, cheville jamais visible ;
- une transition fluide : les poses s'enchaînent sans saut ni pause.

On ne dispose que de ChatGPT Images (abonnement Plus). Pas de vidéo : on fait de
l'image par image, et l'app enchaîne les poses avec un fondu de 80 ms.

## Ce qui est déjà décidé par Louis (2026-12-05)

1. **Trois poses en aller-retour** pour un mouvement qui va et revient :
   départ, milieu, arrivée, joués départ, milieu, arrivée, milieu. Deux poses
   pour un petit geste, une seule pour une tenue, trois ou quatre qui tournent
   pour un cycle.
2. **La petite ombre sous les pieds** est dessinée par ChatGPT, et le script la
   garde quand il retire le fond.
3. **Le fond gris #808080**, seulement pour fabriquer : il est retiré, on ne le
   voit jamais dans l'app.
4. **Le tempo : 0,6 s par pose.**
5. **Sasha d'abord**, les 102 mouvements. **Nora ensuite**, en reprenant chaque
   pose de Sasha (même geste exact, autre personnage).
6. **Les décors plus tard.** Tous les mouvements d'abord sur le fond du tunnel ;
   les décors (salle, maison, dehors) viendront ensuite, peut-être en
   récompense ou en payant. Les poses sont faites pour s'y poser sans retouche.

## Ce qu'on a appris, et pourquoi

Méthode mise au point sur les pompes, puis vérifiée sur le squat. Chaque règle
de la recette vient d'un échec réel :

- **Une image par pose.** Les anciennes animations sortaient d'une planche de
  trois petites poses agrandies : c'est la cause du flou.
- **Chaque pose part de la pose de départ, dans une conversation neuve.** Avec
  la référence et la pose de départ jointes, ChatGPT garde la caméra, l'échelle,
  les couleurs, et les appuis au même pixel. Une pose faite en retouchant une
  pose déjà retouchée dérive : la peau et les cheveux changent un peu à chaque
  fois. Ça a été mesuré (vert +14, bleu +19 sur le visage).
- **Ne pas sur-corriger.** J'ai pris une épaule de profil pour un débardeur
  (c'était une illusion d'optique) et, à force d'insister sur le t-shirt dans le
  prompt, ChatGPT a changé la peau et la coiffure. Avant de corriger un détail,
  compare avec la pose de départ au zoom. Un prompt qui martèle un détail fait
  bouger tout le reste.
- **Pas de harcèlement.** Une conversation qui a raté garde ses erreurs en
  mémoire. On ouvre un onglet neuf avec un prompt neuf : la mémoire fraîche
  marche beaucoup mieux que la cinquième relance.
- **Si ChatGPT ne comprend pas le geste**, on joint une photo du mouvement
  trouvée en ligne, en disant que c'est seulement la référence du geste, pas du
  personnage ni du cadrage.
- **Le gris** est la seule couleur qui se détoure proprement avec une tenue
  blanche, lavande et violette (le blanc troue la tenue, le vert déteint).
- **Un format fixe par mouvement** (portrait 2:3 debout, paysage 3:2 au sol),
  écrit dans le prompt, sinon la taille change d'une image à l'autre.
- **ChatGPT peut déplacer les pieds** d'une pose debout (48 px sur le squat) :
  l'aligneur les recale, inutile de redemander la pose.

## Le point qui demande le plus d'attention : la pose du milieu

Louis l'a relevé sur le squat : la pose du milieu était presque la pose finale,
et il manquait donc une grosse partie de la transition. **La pose du milieu doit
être vraiment à mi-chemin entre le départ et l'arrivée**, sinon l'animation
saute d'un coup puis piétine.

Ce qui aide :

- générer l'arrivée **avant** le milieu, et joindre **les deux** (départ et
  arrivée) quand on demande le milieu, en disant que c'est l'image à mi-chemin ;
- décrire le milieu par rapport aux deux autres (« les hanches ne sont descendues
  que de la moitié », « les genoux à peine fléchis ») plutôt que par un angle
  seul : ChatGPT a tendance à exagérer vers la pose finale ;
- vérifier avec `scripts/mouvements/controle-milieu.mjs`, qui mesure où tombe la
  silhouette du milieu entre les deux autres (attendu : 40 à 60 % du chemin), puis
  à l'œil sur la boucle.

## Ce qui est fait

- Pompes de Sasha : trois poses validées (`docs/mouvements/recette.md`).
- Squat de Sasha : départ et arrivée validés ; le milieu était trop bas et a été
  refait avec la consigne ci-dessus (voir la recette pour le résultat).
- Trois décors générés (salle, maison, dehors) en caméra basse : ils conviennent
  aux mouvements au sol. Les mouvements debout demanderont une version caméra à
  hauteur de hanche. Pas prioritaire.
- Scripts : `scripts/mouvements/` (détourage, alignement, contrôle des couleurs,
  contrôle du milieu, recalage de la peau, incrustation, pont d'images).
- Présentation à Louis : https://claude.ai/artifact/MmvWtm9P7zwAGp3UXLAPB9

## Ce qui reste, et la marge que tu as

1. **Les 102 mouvements de Sasha.** La liste et les noms de fichiers sont dans
   `GUIDE_RULES` (`src/lib/exerciseGuides.ts`). Choisis l'ordre qui t'arrange ;
   commencer par les mouvements les plus utilisés dans le catalogue a du sens.
   Pour chaque mouvement, c'est toi qui choisis le nombre de poses, la caméra
   (profil ou face) et la description du geste. Un mouvement qui se lit mal de
   profil se fait de face.
2. **L'intégration dans l'app.** Les poses validées de Sasha remplacent les
   fichiers `<clé>-h-<n>.webp` (h = Sasha, f = Nora), et `GUIDE_RULES` dit
   combien de poses existent et pour quel genre. `npm run guides:normalize`,
   `npm run guides:recaler` et `npm run check:animations` existent déjà : vérifie
   qu'ils gardent bien l'ombre et le cadrage, adapte-les si besoin. La lecture en
   aller-retour et le tempo de 0,6 s demandent de changer le lecteur
   (`src/components/ExerciseGuide.tsx`, et l'animation CSS `.vy-anim` des pages
   publiques `/exercices`) : fais-le proprement, sans casser les animations qui
   n'ont pas encore été refaites.
3. **Nora**, une fois Sasha fini, pose par pose depuis celles de Sasha.
4. **Les décors**, en dernier.

Ce que tu peux décider seul : l'ordre, le découpage en lots, les prompts (en
gardant l'esprit de la recette), l'outillage, les réglages des scripts. Si une
façon de faire marche mieux que la recette, adopte-la et mets la recette à jour
en expliquant pourquoi.

## Si un mouvement bloque

Ne t'acharne pas. Si un mouvement ne sort pas correctement après deux ou trois
essais dans des onglets neufs (avec, au besoin, une photo du geste), **mets-le de
côté** : note son nom et ce qui coince dans `docs/mouvements/suivi.md`, et passe
au suivant. On reviendra sur ces mouvements à la fin, ensemble. Mieux vaut 95
mouvements propres et 7 en attente que 102 dont certains abîmés.

## Le travail au quotidien

- Tout se fait sur `main` (voir `AGENTS.md`) : `git pull` avant de pousser,
  commit en français `type(scope): description`, et rien ne part sans
  `npx tsc --noEmit`, `npm run build` et `npm run check:animations`.
- Un lot de mouvements par commit, pour que Louis puisse les regarder sur
  Vercel au fur et à mesure.
- Tiens `docs/mouvements/suivi.md` à jour : mouvements faits, mis de côté, et
  pourquoi.
- Ne joue pas les sign-in de Louis : il se connecte lui-même à ChatGPT.
- ChatGPT génère environ une image toutes les deux minutes ; plusieurs onglets
  en parallèle fonctionnent. Si Louis travaille aussi dans ChatGPT de son côté,
  vous vous partagez ses limites d'images.
