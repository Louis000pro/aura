# Brief : adapter les mouvements de Sasha pour Nora

Pour l'agent qui fait Nora (Codex ou un autre). Ton rôle est l'**adaptation** :
Claude dessine les nouveaux mouvements avec Sasha, et toi tu refais chacun de
ces mouvements avec Nora, **même geste exact, même caméra, même cadrage**. Tu
n'inventes aucune pose : tu remplaces le personnage.

Lis aussi `brief-codex.md` (le but et les décisions de Louis) et `recette.md`
(les pièges de ChatGPT Images). Ce brief-ci ne garde que ce qui sert à Nora.

## Où sont les images

- `mouvements-src/references/nora.png` : la planche de référence de Nora (8 angles).
- `mouvements-src/references/sasha.png` : celle de Sasha, pour info.
- `mouvements-src/sasha/<clé>-<pose>.webp` : les poses de Sasha, déjà validées.
  La liste à jour, avec les notes, est dans `mouvements-src/sasha/LISTE.md`.
- `mouvements-src/nora/` : **c'est là que tu déposes Nora**, avec **exactement
  le même nom de fichier** que la pose de Sasha d'origine
  (`squat-depart.webp` → `mouvements-src/nora/squat-depart.webp`).

La clé est celle de `GUIDE_RULES` (`src/lib/exerciseGuides.ts`). Les poses
s'appellent `depart`, `milieu`, `bas` ou `haut` (l'arrivée), `tenue` (une
seule pose), ou `1`, `2`, `3` (un cycle).

Claude ajoute de nouveaux mouvements dans `mouvements-src/sasha/` au fil du
temps : à chaque reprise, fais `git pull` et adapte ceux qui n'ont pas encore
leur version dans `mouvements-src/nora/`.

## La méthode

Une image par pose, une **conversation neuve** par pose (règle 7 de la
recette : une conversation qui a raté garde ses erreurs).

1. **La première pose du mouvement** (`depart`, `tenue` ou `1`). Joindre, dans
   cet ordre : la planche de Nora, puis la pose de Sasha. Prompt A.
2. **Les autres poses du même mouvement.** Joindre, dans cet ordre : la planche
   de Nora, la pose de Sasha à adapter, puis **la première pose de Nora que tu
   viens de faire pour ce mouvement**. Prompt B. C'est ce qui garde Nora
   identique d'une pose à l'autre (peau, coiffure, tenue, échelle).

Le format de l'image de sortie doit être celui de la pose de Sasha (portrait
1024×1536 ou paysage 1536×1024). Si ChatGPT rend une autre taille, redimensionne
au format de Sasha avant de déposer.

### Prompt A : la première pose

```
Image 1 is the character reference sheet of NORA. Image 2 is a frame of an exercise animation showing another character. Redraw image 2 with Nora instead of that character. Keep EXACTLY the same pose, body position, limb angles, camera, zoom, framing, canvas size, equipment, flat gray background (#808080) and soft contact shadow. Keep the feet and hands at exactly the same place in the image. Nora: dark bob haircut, a completely smooth faceless head (no eyes, nose or mouth), white short-sleeve crop t-shirt with a small purple V logo on her LEFT chest, loose white jogging pants with one purple stripe down each outer side and a small purple V logo on the left thigh, white sneakers with purple accents and purple soles, no other brand logo anywhere. Same soft 3D cartoon render, same proportions and colors as the reference sheet. The pants hem rests on the top of the sneakers: the ankles are never visible.
```

### Prompt B : les poses suivantes

```
Image 1 is the character reference sheet of NORA. Image 2 is a frame of an exercise animation showing another character. Image 3 is Nora already drawn in another frame of the same animation. Redraw image 2 with Nora instead of that character, drawn exactly like in image 3: same skin tone, same hair, same clothes, same colors, same scale. Keep EXACTLY the pose, body position, limb angles, camera, zoom, framing, canvas size, equipment, flat gray background (#808080) and soft contact shadow of image 2. Keep the feet and hands at exactly the same place in the image. No other brand logo anywhere. The pants hem rests on the top of the sneakers: the ankles are never visible.
```

## Le contrôle

Rapide, sans y passer des heures :

- c'est bien Nora (carré brun, crop top, aucun visage) ;
- la pose est **la même que celle de Sasha** (pose les deux côte à côte) ;
- les appuis au sol tombent au même endroit ;
- logo de poitrine et de cuisse visibles ;
- pas de marque inventée sur les baskets.

Un logo mal orienté ne se relance pas : on le retouchera à la fin, comme pour
Sasha. Une pose ratée se refait **dans un onglet neuf**. Après deux ou trois
essais ratés, le mouvement est mis de côté dans `suivi.md` (table Nora), et tu
passes au suivant.

## Le travail au quotidien

- Tout sur `main` : `git pull` avant de pousser, commit en français
  `feat(mouvements): Nora pour <mouvements>`.
- **Ne committe que `mouvements-src/nora/` et `docs/mouvements/suivi.md`.**
  Ne touche ni au code, ni à `public/`, ni à `mouvements-src/sasha/` :
  l'intégration dans l'app se fera plus tard, pour Sasha et Nora ensemble.
- Un lot de quelques mouvements par commit.
- Tiens la table Nora de `suivi.md` à jour : fait, mis de côté, pourquoi.
- Louis se connecte lui-même à ChatGPT, ne joue jamais ses connexions.
- Si tu pilotes ChatGPT dans un navigateur où joindre un fichier ou télécharger
  une image ne marche pas, la section « Le pont d'images » de `recette.md`
  explique le contournement.
