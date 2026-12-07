# Suivi des mouvements refaits

Tenu à jour par les agents du chantier. Voir `brief-codex.md` (Sasha) et
`nora-codex.md` (Nora).

Règle ajoutée le 2026-12-05 (Louis) : **le côté gauche du personnage est
toujours face à la caméra**, pour montrer les deux logos. Debout et à plat
ventre : il regarde vers la gauche de l'image. Allongé sur le dos : tête à
droite.

Partage des rôles (Louis, 2026-12-06) : **Claude dessine les nouveaux
mouvements avec Sasha** (`mouvements-src/sasha/`), **Codex les adapte pour
Nora** (`mouvements-src/nora/`). Rien n'est encore dans `public/` : l'intégration
dans l'app se fera pour les deux ensemble.

## Sasha

53 mouvements listés, 142 poses. La liste, les poses et les notes
de chaque mouvement sont dans `mouvements-src/sasha/LISTE.md`.

Restent à dessiner : les autres clés de `GUIDE_RULES` (machines, poulies,
mobilité, étirements, sauts).

## Nora

| Mouvement | État | Note |
| --- | --- | --- |
| Tractions (`tractions`) | Mis de côté (source Sasha) | La barre fixe descend d’environ 110 px du départ au milieu. Sasha change aussi d’échelle. |
| Burpees (`burpees`) | Mis de côté (source Sasha) | De la position accroupie à la planche (poses 2 à 3), les mains et la ligne de sol remontent d’environ 120 px. Le cadrage saute. |
| Fentes (`fentes`) | Mis de côté (source Sasha) | Les deux appuis au sol remontent nettement au milieu, puis redescendent à l’arrivée. |
| Planche (`planche`) | Fait | 1 pose. |
| Posture de l'enfant (`postureenfant`) | Fait | 1 pose. |
| Pompes (`pompes`) | Fait | 3 poses. |
| Étirement du quadriceps (`etirementquadriceps`) | Fait | 1 pose. |
| Squat (`squat`) | Fait | 3 poses. |
| Crunch (`crunch`) | Fait | 3 poses. |
| Curl (`curl`) | Fait | 3 poses. |
| Chaise contre le mur (`chaisemur`) | Fait | 1 pose. |
| Développé couché (`developpecouche`) | Fait | 3 poses. |
| Hip thrust (`hipthrust`) | Fait | 3 poses. |
| Élévations latérales (`elevationslaterales`) | Fait | 3 poses. |
| Soulevé de terre (`souleveterre`) | Fait | 3 poses. |
| Jumping jacks (`jumpingjacks`) | Fait | 3 poses. |
| Développé militaire (`militaire`) | Fait | 3 poses. |
| Mountain climbers (`mountainclimbers`) | Fait | 2 poses. |
| Bird dog (`birddog`) | Fait | 2 poses. |
| Dips (`dips`) | Fait | 3 poses. |
| Superman (`superman`) | Fait | 2 poses. |
| Relevés de jambes (`relevesjambes`) | Fait | 3 poses. |
| Russian twist (`russiantwist`) | Fait | 3 poses. |
| Sit-ups (`situps`) | Fait | 3 poses. |
| Goblet squat (`gobletsquat`) | Fait | 3 poses. |
| Pompes diamant (`pompesdiamant`) | Fait | 2 poses. |
| Squat bulgare (`squatbulgare`) | Fait | 3 poses. |
| Montées de genoux (`monteesgenoux`) | Fait | 2 poses. |
| Pompes inclinées (`pompesinclinees`) | Fait | 3 poses. |
| Rowing buste penché avec haltères (`rowingbustepenchehalteres`) | Fait | 3 poses. |
| Kettlebell swing (`kettlebellswing`) | Fait | 3 poses. |
| Skaters (`skaters`) | Fait | 2 poses. |
| Curl marteau (`curlmarteau`) | Fait | 3 poses. |
| Extension triceps avec haltère (`extensiontricepshaltere`) | Fait | 3 poses. |
| Pike push-ups (`pikepushups`) | Fait | 3 poses. |
| Élévations frontales (`elevationsfrontales`) | Fait | 3 poses. |
| Squat à la barre (`squatbarre`) | Mis de côté (source Sasha) | Les deux pieds et les ombres remontent d’environ 50 px du départ au milieu alors que les appuis devraient rester fixes. |
| Soulevé de terre classique (`souleveterreclassique`) | Mis de côté (source Sasha) | Les deux pieds et le sol descendent d’environ 110 px entre le départ et le haut. Le cadrage saute pendant la montée. |
| Rowing à la barre (`rowing`) | Fait | 3 poses. |
| Développé couché avec haltères (`developpecouchehalteres`) | Fait | 3 poses. |
| Planche latérale (`planchelaterale`) | Fait | 1 pose. |
| Leg extension (`legextension`) | Fait | 3 poses. |
| Presse à cuisses (`pressecuisses`) | Fait | 3 poses. |
| Tirage poitrine (`tiragepoitrine`) | Fait | 3 poses. |
| Mollets debout (`mollets`) | Fait | 2 poses. |
| Curl à la barre EZ (`curlbarreez`) | Fait | 3 poses. |
| Face pull à la poulie (`facepullpoulie`) | Fait | 3 poses. |
| Extension triceps à la poulie (`extensiontricepspoulie`) | Fait | 3 poses. |
| Développé incliné avec haltères (`developpeinclinehalteres`) | Fait | 3 poses. |
| Rowing unilatéral avec haltère (`rowingunilateralhaltere`) | Fait | 3 poses. |
| Écarté à la poulie (`ecartepoulie`) | Fait | 3 poses. |
| Pec deck (`pecdeck`) | Fait | 3 poses. |
| Leg curl allongé (`legcurlallonge`) | Fait | 3 poses. |

## Retouches à faire à l'intégration

Plutôt que de relancer ChatGPT, une passe de retouche à la fin (script ou
Photoshop), au même endroit sur toutes les poses d'un mouvement.

- Développé couché (Sasha) : logo de cuisse mal orienté.
- Russian twist (Sasha) : tourné vers la droite, à retourner en miroir.
- Tractions (Sasha) : le départ est plus grand que les deux autres poses.
- Extension triceps (Sasha) : le bas est plus petit que les deux autres poses.
- Chaise contre le mur (Sasha) : le mur risque de disparaître au détourage.

## Mis de côté

Mouvements ou poses qui n'ont pas marché après deux ou trois essais dans des
onglets neufs. On y revient à la fin.

| Mouvement | Ce qui coince |
| --- | --- |
| Pompes diamant (Sasha) | Le milieu a raté trois fois : gardé en deux poses. |
