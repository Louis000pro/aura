# Refaire les mouvements animés : la recette

Méthode mise au point le 2026-12-05 sur les pompes, puis vérifiée sur le squat.
Le contexte, les décisions de Louis et la marge de manœuvre sont dans
`brief-codex.md`.
Elle sert à refaire les 102 mouvements du tunnel avec les nouvelles références
de Sasha et de Nora, dans ChatGPT Images, sans revenir dessus ensuite.

## Les règles

1. **Une image par pose, en pleine taille.** Jamais plusieurs poses dans une
   même image : chaque pose y devient petite, d'où le flou des anciennes
   animations.
2. **La pose de départ se génère seule**, avec la planche de référence du
   personnage jointe.
3. **Chaque autre pose se fait dans une conversation neuve**, avec la planche
   de référence ET la pose de départ jointes. On demande de modifier la pose de
   départ en gardant le personnage identique. Résultat : même caméra, même
   échelle, mêmes couleurs, mains et pieds au même pixel.
4. **Toujours depuis la pose de départ.** Jamais une pose faite en retouchant
   une pose déjà retouchée : chaque retouche décale un peu la peau, les cheveux
   et les couleurs.
5. **Ne pas marteler un détail.** Plus un prompt insiste sur un détail, plus
   ChatGPT change le reste pour le satisfaire. La phrase qui compte : « garde
   le personnage identique à l'image 2 ».
6. **Se méfier des illusions d'optique.** Une épaule de profil peut ressembler
   à un débardeur, un bras dans l'ombre à une autre couleur de peau. Avant de
   corriger, on compare avec la pose de départ, au zoom.
7. **Pas de harcèlement.** Une pose ratée ne se corrige pas en enchaînant les
   demandes dans la même conversation : les erreurs d'avant reviennent. On ouvre
   un **onglet neuf**, on rejoint la référence et la pose de départ, et on écrit
   un prompt tout neuf. Après deux ou trois essais ratés dans des onglets
   neufs, le mouvement est mis de côté et noté dans `suivi.md` : on y revient
   à la fin.
8. **Si ChatGPT ne comprend pas le geste**, on joint en plus une photo du
   mouvement (Google Images, par exemple), en disant clairement que c'est une
   référence du **geste** seulement : ni le personnage, ni la caméra, ni le
   cadrage ne viennent de cette photo.
9. **Fond gris uni #808080** pour toutes les poses : c'est le seul fond qui se
   détoure proprement avec une tenue blanche, lavande et violette.
10. **La même ombre partout** : une ombre de contact douce, lumière du dessus,
    demandée dans la pose de départ, gardée dans les autres. Une ombre présente
    sur une seule pose clignote dans la boucle.
11. **Un seul format par mouvement**, écrit dans le prompt (« format portrait
    2:3 » ou « format paysage 3:2 ») : sinon ChatGPT change la taille d'une
    image à l'autre.

12. **La pose du milieu est vraiment à mi-chemin.** On génère l'arrivée avant
    le milieu, puis on demande le milieu avec le départ ET l'arrivée joints
    (prompt 2 bis). Laissé seul, ChatGPT dessine un milieu presque égal à
    l'arrivée, et la transition saute.

## Les poses d'un mouvement

- **Un aller-retour** (pompes, squat, curl, traction) : trois poses, départ,
  milieu, arrivée. L'app les joue départ, milieu, arrivée, milieu, et ainsi de
  suite. On ne dessine jamais deux fois la même pose : c'est ce qui créait la
  pause des anciennes pompes. Ordre de fabrication : départ, arrivée, puis
  milieu.
- **Un petit geste** : deux poses, départ et arrivée.
- **Un cycle** (jumping jacks, mountain climbers, skaters) : trois ou quatre
  poses qui tournent dans l'ordre.
- **Une tenue** (planche, chaise) : une seule pose.

## La caméra

- **Au sol** (pompes, gainage, crunch) : vue de profil stricte, caméra au ras
  du sol, format paysage 3:2.
- **Debout** (squat, fentes, curl, développé) : vue de profil stricte, caméra à
  hauteur de hanche, format portrait 2:3.
- **Le côté gauche du personnage est toujours face à la caméra** (celui des
  logos). Debout ou à plat ventre : il regarde vers la gauche de l’image.
  Allongé sur le dos : tête à droite. Un personnage tourné vers la droite
  cache ses logos, et ChatGPT les fait réapparaître de travers.
- Un mouvement qui se lit mal de profil (jumping jacks, skaters) se fait de
  face. Le choix se fait une fois par mouvement et ne change plus.

## Les prompts

Les prompts sont en anglais : ChatGPT Images y suit mieux les consignes.

### Bloc personnage : Sasha

```
Use the attached reference sheet. Draw exactly this character: dark curly hair, a completely smooth faceless head (no eyes, nose or mouth), white short-sleeve t-shirt with a small purple V logo on his LEFT chest, loose white jogging pants with one purple stripe down each outer side and a small purple V logo on the left thigh, white sneakers with purple accents and purple soles, no other brand logo anywhere. Same soft 3D cartoon render, same proportions, same colors as the reference. The pants hem rests on the top of the sneakers, slightly bunched: the ankles are never visible.
```

### Bloc personnage : Nora

```
Use the attached reference sheet. Draw exactly this character: dark bob haircut, a completely smooth faceless head (no eyes, nose or mouth), white short-sleeve crop t-shirt with a small purple V logo on her LEFT chest, loose white jogging pants with one purple stripe down each outer side and a small purple V logo on the left thigh, white sneakers with purple accents and purple soles, no other brand logo anywhere. Same soft 3D cartoon render, same proportions, same colors as the reference. The pants hem rests on the top of the sneakers, slightly bunched: the ankles are never visible.
```

### Prompt 1 : la pose de départ

Joindre : la planche de référence du personnage.

```
[BLOC PERSONNAGE]
Exercise: [NOM DU MOUVEMENT], [NOM DE LA POSE] position. [DESCRIPTION DE LA POSE]
Camera: strict side view, [the character facing the LEFT side of the image | lying on the back with the head on the RIGHT side of the image], so that the character's LEFT side faces the camera and both left logos are clearly visible, camera [at floor level | at hip height], the whole body visible with a comfortable margin, centered.
Background: perfectly flat uniform mid gray (#808080). No floor line, no texture, no gradient, no vignette.
Lighting: soft light from straight above. The character casts a soft, slightly blurred contact shadow on the invisible floor directly under the feet [and hands / and body].
[Portrait format 2:3 | Landscape format 3:2].
```

### Prompt 2 : chaque autre pose (conversation neuve)

Joindre, dans cet ordre : 1. la planche de référence, 2. la pose de départ.

```
Image 1 is the character reference sheet. Image 2 is a frame of an animation. Edit image 2: keep the exact same canvas size, camera, zoom, framing, gray background, lighting and contact shadow style, and keep the [feet | hands and feet] at exactly the same place in the image. Keep the character exactly identical to image 2: same skin tone, same hair, same clothes, same colors. Change only the pose: [NOM DU MOUVEMENT], [NOM DE LA POSE] position. [DESCRIPTION DE LA POSE]
```

### Prompt 2 bis : la pose du milieu (conversation neuve)

Joindre, dans cet ordre : 1. la planche de référence, 2. la pose de départ,
3. la pose d'arrivée.

```
Image 1 is the character reference sheet. Image 2 is the FIRST frame of a 3-frame animation, image 3 is the LAST frame. Edit image 2 to draw the MIDDLE frame, exactly halfway between image 2 and image 3. Keep the exact same canvas size, camera, zoom, framing, gray background, lighting and contact shadow style, and keep the [feet | hands and feet] at exactly the same place in the image. Keep the character exactly identical to image 2: same skin tone, same hair, same clothes, same colors. Change only the pose: [NOM DU MOUVEMENT], only HALF of the way. [LE MILIEU DÉCRIT PAR RAPPORT AUX DEUX AUTRES : « the hips have gone down only half the distance between image 2 and image 3 », « the knees are only slightly bent »…] This frame must look clearly different from image 3.
```

### Prompt 3 : si le geste n'est pas compris (onglet neuf)

Joindre, dans cet ordre : 1. la planche de référence, 2. la pose de départ,
3. une photo du mouvement.

```
Image 1 is the character reference sheet. Image 2 is a frame of an animation. Image 3 is ONLY a reference for the body movement: do not copy its person, clothes, camera, framing, background or proportions. Edit image 2: keep the exact same canvas size, camera, zoom, framing, gray background, lighting and contact shadow style, and keep the [feet | hands and feet] at exactly the same place in the image. Keep the character exactly identical to image 2. Change only the pose, so that the body position matches the movement shown in image 3: [NOM DE LA POSE]. [DESCRIPTION DE LA POSE]
```

## Le contrôle de chaque pose

Au zoom, en comparant avec la pose de départ :

- même personnage : coiffure, peau, proportions ;
- logo de poitrine et logo de cuisse présents, bien placés ;
- bas du jogging posé sur la basket, cheville invisible ;
- pas de marque inventée sur les baskets ;
- même cadrage : les appuis au sol tombent au même endroit ;
- même ombre.

Puis le script mesure la peau et les cheveux (`controle-couleurs.mjs`). Un
petit écart se recale tout seul sur les pixels de peau (`harmoniser.mjs`). Un
écart de plus de 6 sur 255 après recalage, ou un défaut visible : la pose se
refait dans un onglet neuf (règle 7).

## Après la génération

Les scripts de `scripts/mouvements/` prennent les images brutes :

1. `detourer.mjs` : retire le fond gris, garde l'ombre en transparence, retire
   le gris des bords.
2. `aligner.mjs` : cale chaque pose sur la pose de départ par ses appuis au sol.
   Au sol (pompes) : réglages par défaut. Debout (squat, fentes) :
   `--zone=0.07 --plage=70`, pour caler sur les baskets seules. ChatGPT peut
   remonter les pieds de plusieurs dizaines de pixels sur une pose debout (48 px
   sur le milieu du squat) : c'est l'aligneur qui les remet en place, on ne
   redemande pas la pose pour ça.
3. `controle-couleurs.mjs` puis `harmoniser.mjs` : peau et cheveux.
   `controle-milieu.mjs` : le milieu doit tomber entre 40 et 60 % du chemin
   entre le départ et l'arrivée.
4. `incruster.mjs` : pose les images sur un décor, pour vérifier l'animation.
   Toujours avec `--boite=` la boîte commune aux poses du mouvement, sinon
   chaque pose a sa propre échelle.

Ensuite seulement, les poses entrent dans l'app : `node scripts/mouvements/exporter-tunnel.mjs`
(`--only=squat,pompes` pour quelques mouvements) détoure chaque pose, prend la version
retouchée de `<guide>-logos/` quand elle existe, pose les poses d'un mouvement sur le canevas
des anciens guides (1024, grand axe 920, sol à 972) et écrit
`public/entrainement/mouvements/v1/<guide>/<clé>-<n>.webp` plus `src/lib/mouvementsGuides.ts`.
`node scripts/mouvements/check-export.mjs` vérifie le résultat. L'app joue les poses du Guide
choisi (`animationDe` dans `exerciseGuides.ts`, hook `useAnimationGuide`) ; sans Guide résolu,
l'ancien démonstrateur de `public/entrainement/guides/` reste. Refaire un mouvement après
coup : changer `VERSION` dans l'exporteur (v2), sinon le cache des téléphones garde l'ancien.

## Exemple complet : le squat de Sasha

Quatre générations (2026-12-05) : départ, bas, puis milieu deux fois.

- Pose de départ, prompt 1 : « bodyweight squat, START position: standing tall,
  feet hip-width apart, legs straight, both arms extended straight forward at
  shoulder height », caméra à hauteur de hanche, portrait 2:3.
- Bas, prompt 2, onglet neuf : « BOTTOM position. Hips pushed back and lowered
  until the thighs are parallel to the floor, knees bent at about 90 degrees and
  above the toes, heels flat on the floor, chest up, back straight and inclined
  forward, both arms extended straight forward at shoulder height ».
- Milieu, premier essai (prompt 2, angle seul : « knees bent at about 120 degrees,
  thighs at about 45 degrees from the floor ») : presque la pose finale, 67 % du
  chemin. Refusé.
- Milieu, second essai (prompt 2 bis, départ et arrivée joints, « only HALF of
  the way down… the knees are only slightly bent, at about 140 degrees… This
  frame must look clearly different from image 3: much higher, much less
  bent ») : 52 % du chemin. Gardé.
- Contrôle : peau et cheveux à moins de 3 sur 255 de la pose de départ, aucun
  recalage. Les pieds remontés de 41 px par ChatGPT, recalés par l’aligneur.

## Le pont d'images (navigateur intégré)

Seulement si l'agent pilote ChatGPT dans le navigateur intégré de l'app Claude,
où les téléchargements n'arrivent pas sur le disque et où chatgpt.com bloque
les requêtes vers la machine. Un agent qui sait joindre un fichier et
télécharger une image n'en a pas besoin.

- **Serveur** : `node --max-http-header-size=4000000 scripts/mouvements/pont-images.mjs <dossier> 47811`.
  Il écrit dans `<dossier>/in/`.
- **Entrée** (joindre une image) : l'image en base64 est rangée dans le
  `localStorage` de chatgpt.com (par morceaux, depuis une page chargée
  directement), puis posée sur le champ fichier par un `DataTransfer` :
  `inp.files = dt.files; inp.dispatchEvent(new Event('change', {bubbles: true}))`.
- **Sortie** (rapatrier une image) : dessiner la dernière
  `img[alt^="Image générée"]` dans un canvas, `toBlob('image/webp', 1)`, puis
  naviguer vers `http://127.0.0.1:47811/up?n=<nom>.webp&i=0&of=1&next=<page>&d=<base64>`.
  Le serveur enregistre et revient sur la page.
- Sur `chatgpt.com/images`, le code s'écrit en ligne (pas d'`eval`).
- Quatre onglets génèrent en même temps, environ deux minutes par image.
