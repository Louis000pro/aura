/* ════════════════════════════════════════════════════════════════════
   materielSeances — le matériel qu'il faut sous la main pour un mouvement
   ou pour une séance, et sa vignette (public/materiel/<id>.webp).

   Les vignettes sortent de scripts/build-vignettes.mjs (`npm run vignettes`,
   dessins dans scripts/vignettes/dessins/materiel.mjs), dans le même style
   que celles des recettes.

   Un nom de mouvement se lit sans accents et en minuscules, puis TOUTES les
   règles sont essayées : un mouvement peut demander deux choses (le
   développé couché demande une barre ET un banc). Une règle peut écarter
   un nom (`sauf`) : « Élévations latérales poulie » se fait à la poulie,
   pas aux haltères. Un mouvement au poids du corps ne demande rien.

   Ajouter du matériel : un dessin dans materiel.mjs, une entrée dans
   MATERIEL, une règle ici. `npm run check:vignettes` vérifie que chaque
   matériel a sa vignette et que les cas pièges restent justes.
   ════════════════════════════════════════════════════════════════════ */

export type Materiel =
  | "tapis" | "halteres" | "kettlebell" | "barre" | "banc" | "chaise"
  | "barre-traction" | "barres-paralleles" | "corde" | "box"
  | "poulie" | "machine" | "rameur" | "tapis-course" | "velo" | "elliptique"
  | "elastique" | "swiss-ball" | "medecine-ball" | "rouleau-massage"
  | "step" | "roue-abdos" | "anneaux" | "sangles" | "poids-chevilles";

/** L'ordre de ce tableau est l'ordre d'affichage : le plus lourd d'abord. */
export const MATERIEL: { id: Materiel; label: string }[] = [
  { id: "machine", label: "Machine guidée" },
  { id: "poulie", label: "Poulie" },
  { id: "rameur", label: "Rameur" },
  { id: "tapis-course", label: "Tapis de course" },
  { id: "velo", label: "Vélo d'appartement" },
  { id: "elliptique", label: "Vélo elliptique" },
  { id: "barre", label: "Barre et disques" },
  { id: "banc", label: "Banc" },
  { id: "halteres", label: "Haltères" },
  { id: "kettlebell", label: "Kettlebell" },
  { id: "barre-traction", label: "Barre de traction" },
  { id: "barres-paralleles", label: "Barres parallèles" },
  { id: "anneaux", label: "Anneaux" },
  { id: "sangles", label: "Sangles de suspension" },
  { id: "box", label: "Caisse de pliométrie" },
  { id: "step", label: "Step" },
  { id: "chaise", label: "Chaise" },
  { id: "medecine-ball", label: "Médecine-ball" },
  { id: "swiss-ball", label: "Ballon de gym" },
  { id: "elastique", label: "Élastique" },
  { id: "poids-chevilles", label: "Poids de chevilles" },
  { id: "corde", label: "Corde à sauter" },
  { id: "roue-abdos", label: "Roue abdominale" },
  { id: "rouleau-massage", label: "Rouleau de massage" },
  { id: "tapis", label: "Tapis de sol" },
];

type Regle = { re: RegExp; sauf?: RegExp; donne: Materiel[] };

const REGLES: Regle[] = [
  { re: /poulie|tirage-poitrine|tirage-vertical|face-pull|cable/, donne: ["poulie"] },
  { re: /machine|presse-a-cuisses|leg-extension|leg-curl|pec-deck|abducteurs|adducteurs|mollets-assis/, donne: ["machine"] },
  { re: /haltere|arnold|goblet|thruster|curl-marteau|pullover|oiseau|elevations-(laterales|frontales)|front-raises|tirage-menton|bicep-curl/, sauf: /poulie|machine/, donne: ["halteres"] },
  { re: /kettlebell/, donne: ["kettlebell"] },
  { re: /(^|-)barre(-|$)|souleve-de-terre|back-squat|overhead-squat|clean-and-jerk|^developpe-couche$/, sauf: /paralleles|haltere/, donne: ["barre"] },
  { re: /developpe-(couche|incline)|step-up-banc|squat-bulgare|extensions-lombaires|hip-thrust-barre/, donne: ["banc"] },
  { re: /dips-sur-chaise|(^|-)chaise$/, donne: ["chaise"] },
  { re: /tractions?(-|$)|rowing-inverse/, donne: ["barre-traction"] },
  { re: /dips-barres|barres-paralleles/, donne: ["barres-paralleles"] },
  { re: /corde-a-sauter/, donne: ["corde"] },
  { re: /box-jump/, donne: ["box"] },
  { re: /(^|-)step(-|$)/, sauf: /step-up-banc/, donne: ["step"] },
  { re: /^rameur/, donne: ["rameur"] },
  { re: /^tapis-de-course/, donne: ["tapis-course"] },
  { re: /^velo(-|$)/, donne: ["velo"] },
  { re: /elliptique/, donne: ["elliptique"] },
  { re: /elastique|mini-bande/, donne: ["elastique"] },
  { re: /swiss-ball|ballon-de-gym/, donne: ["swiss-ball"] },
  { re: /medecine-ball|medicine-ball|slam-ball|wall-ball/, donne: ["medecine-ball"] },
  { re: /foam-roller|rouleau-de-massage/, donne: ["rouleau-massage"] },
  { re: /roue-abdo/, donne: ["roue-abdos"] },
  { re: /anneaux/, donne: ["anneaux"] },
  { re: /trx|sangles/, donne: ["sangles"] },
  { re: /lest|poids-de-cheville/, donne: ["poids-chevilles"] },
  // Au sol : le tapis n'est pas obligatoire, mais il rend la séance plus douce.
  { re: /gainage|planche(?!-de)|plank|crunch|superman|bird-dog|dead-bug|hollow|releves-de-jambes|russian-twist|sit-ups|v-ups|pont-fessier|hip-thrust-au-sol|donkey-kick|cat-cow|pigeon|papillon|posture-de-l-enfant|torsion|thread-the-needle|downward-dog|world-?s-greatest-stretch|etirement-chaine|etirement-quadriceps|ouverture-des-hanches|ouverture-des-epaules|shoulder-opener|cercles-de-hanches|hip-circles|coherence-cardiaque/, sauf: /machine/, donne: ["tapis"] },
];

const lire = (nom: string) =>
  nom.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/œ/gi, "oe").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Le matériel d'un mouvement (vide s'il se fait au poids du corps). */
export function materielDuMouvement(nom: string): Materiel[] {
  const s = lire(nom);
  const out: Materiel[] = [];
  for (const r of REGLES) if (r.re.test(s) && !(r.sauf && r.sauf.test(s))) for (const m of r.donne) if (!out.includes(m)) out.push(m);
  return out;
}

/** Le matériel d'une séance, sans doublon, dans l'ordre de MATERIEL. */
export function materielDeSeance(noms: string[]): Materiel[] {
  const vus = new Set(noms.flatMap(materielDuMouvement));
  return MATERIEL.map((m) => m.id).filter((id) => vus.has(id));
}

export const libelleMateriel = (id: Materiel) => MATERIEL.find((m) => m.id === id)?.label ?? id;
export const cheminMateriel = (id: Materiel) => `/materiel/${id}.webp`;
