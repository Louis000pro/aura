/* ═══════════════════════════════════════════════════════════════════════
   check:vignettes, le banc des vignettes des recettes (ingrédients et
   ustensiles, 2026-10-25).

     npm run check:vignettes

   Il fait d'abord tourner `build-vignettes.mjs --check` (chaque vignette du
   catalogue est sur le disque, et ces deux dossiers ne contiennent rien
   d'autre), puis ce fichier, qui EXERCE le vrai code (lib/vignettesRecettes
   sur toute la banque) et lit la source pour les propriétés du chemin. Ce
   qu'il protège tient en trois phrases :
     · aucun trou : chaque ingrédient et chaque ustensile de la banque a sa
       vignette ;
     · le bon dessin : un nom contenu dans un autre ne prend pas sa vignette
       (« laitue » n'est pas du lait, « bœuf » n'est pas un œuf) ;
     · aucune image sans licence : plus rien de TheMealDB, et la licence MIT
       des emojis Fluent reste citée là où on les montre.
   ═══════════════════════════════════════════════════════════════════════ */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RECIPES } from "@/lib/recipeBank";
import { cheminIngredient, cheminUstensile, vignetteIngredient, vignetteUstensile } from "@/lib/vignettesRecettes";
import { MATERIEL, cheminMateriel, materielDeSeance, materielDuMouvement } from "@/lib/materielSeances";
import { EXERCISE_LIBRARY } from "@/lib/exerciseLibrary";
import { exerciseData } from "@/lib/exercicesCatalogue";

let echecs = 0;
function verdict(nom: string, bon: boolean, detail: string) {
  if (!bon) echecs++;
  console.log("[" + (bon ? "OK   " : "ECHEC") + "] " + nom + " · " + detail);
}

const lire = (f: string) => readFileSync(new URL("../" + f, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const net = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
const fichierPublic = (chemin: string) => existsSync(new URL("../public" + chemin, import.meta.url));

/* ── 1 · Aucun trou dans la banque ── */
{
  const ingredients = [...new Set(RECIPES.flatMap((r) => r.ingredients.map((i) => i.nom)))];
  const ustensiles = [...new Set(RECIPES.flatMap((r) => r.ustensiles))];
  const sansI = ingredients.filter((n) => !vignetteIngredient(n));
  verdict("chaque ingrédient de la banque a sa vignette", sansI.length === 0, sansI.join(", ") || `${ingredients.length} noms`);
  const sansU = ustensiles.filter((n) => !vignetteUstensile(n));
  verdict("chaque ustensile de la banque a sa vignette", sansU.length === 0, sansU.join(", ") || `${ustensiles.length} noms`);
  const absents = [...ingredients.map(cheminIngredient), ...ustensiles.map(cheminUstensile)]
    .filter((c): c is string => !!c && !fichierPublic(c));
  verdict("chaque vignette citée est sur le disque", absents.length === 0, [...new Set(absents)].join(", ") || "toutes là");
}

/* ── 2 · Chaque règle mène à un fichier ── */
{
  const [ing, ust = ""] = net(lire("src/lib/vignettesRecettes.ts")).split("const USTENSILES");
  const cles = (bloc: string) => [...bloc.matchAll(/,\s*"([a-z0-9-]+)"\]/g)].map((m) => m[1]);
  const fantomes = [
    ...cles(ing).filter((c) => !fichierPublic(`/ingredients/${c}.webp`)).map((c) => `ingredients/${c}`),
    ...cles(ust).filter((c) => !fichierPublic(`/utensils/${c}.webp`)).map((c) => `utensils/${c}`),
  ];
  verdict("chaque règle mène à une vignette qui existe", fantomes.length === 0 && cles(ing).length > 100 && cles(ust).length > 40,
    fantomes.join(", ") || `${cles(ing).length} règles d'ingrédients, ${cles(ust).length} d'ustensiles`);
}

/* ── 3 · Un nom contenu dans un autre ne prend pas sa vignette ── */
{
  const ingredients: [string, string][] = [
    ["Filets d’anchois à l’huile égouttés", "anchois"], ["Pecorino râpé", "parmesan"], ["Safran", "safran"],
    ["Feuilles de laitue", "salade"], ["Lait demi-écrémé", "lait"], ["Lait de soja", "lait-vegetal"], ["Lait de coco", "noix-de-coco"],
    ["Bœuf à braiser", "boeuf"], ["Bœuf haché 5% MG", "steak-hache"], ["Œuf", "oeuf"], ["Jaune d’œuf", "oeuf-casse"],
    ["Petits œufs en chocolat", "oeufs-chocolat"], ["Potimarron", "potimarron"], ["Crème de marrons", "chataigne"],
    ["Crème fraîche", "creme"], ["Crème liquide entière", "creme-liquide"], ["Cacao en poudre non sucré", "cacao"], ["Sucre", "sucre"],
    ["Compote de pommes sans sucre", "compote"], ["Tomates cerises", "tomates-cerises"], ["Cerise confite", "cerise"],
    ["Tomate concassée", "conserve-tomate"], ["Poireau", "poireau"], ["Poire", "poire"], ["Pomme de terre", "pomme-de-terre"],
    ["Pomme", "pomme"], ["Vinaigre de vin rouge", "vinaigre"], ["Vin rouge", "vin-rouge"], ["Huile d’olive", "huile-olive"],
    ["Olives noires", "olive-noire"], ["Noix de coco râpée", "noix-de-coco"], ["Noix de muscade", "muscade"],
    ["Noix de Saint-Jacques", "saint-jacques"], ["Cerneaux de noix", "noix"], ["Citronnelle", "citronnelle"],
    ["Jus de citron vert", "citron-vert"], ["Citron", "citron"], ["Oignon nouveau", "oignon-nouveau"], ["Épaule de veau", "porc"],
    ["Pousses de soja", "pousses-soja"], ["Sauce soja", "sauce-soja"], ["Poivre noir", "poivre"], ["Poivron rouge", "poivron-rouge"],
    ["Glaçons", "glacons"], ["Glace vanille", "glace"], ["Bouillon de volaille", "bouillon"], ["Saumon fumé", "saumon-fume"], ["Filet de truite", "truite"],
    ["Fécule de maïs", "fecule"], ["Épi de maïs", "mais"],
    ["Prune rouge", "prune"], ["Pruneau dénoyauté", "pruneau"], ["Perles de couscous", "perles-couscous"],
    ["Maïs à pop-corn", "mais-popcorn"], ["Petit-beurre", "petit-beurre"], ["Beurre", "beurre"],
    // extension du 2026-11-30
    ["Champignons de Paris", "champignon"], ["Pignons de pin", "pignons"], ["Vinaigre de cidre", "vinaigre"], ["Cidre brut", "cidre"],
    ["Farine de sarrasin", "farine"], ["Sarrasin", "quinoa"], ["Langoustines", "crevette"], ["Langouste", "homard"],
    ["Betterave", "betterave"], ["Blettes", "blette"], ["Coquillettes", "pates"], ["Coques", "palourde"], ["Œufs de caille", "oeuf"],
    ["Thé matcha", "matcha"], ["Thé vert", "the"], ["Pâte à tartiner", "pate-tartiner"], ["Bleu d’Auvergne", "fromage-bleu"],
    ["Figues sèches", "figue-seche"], ["Figue", "figue"], ["Chou kale", "kale"], ["Chou rouge", "chou-rouge"],
    ["Pousses de bambou", "pousses-bambou"], ["Crème de cassis", "cassis"], ["Filet mignon de porc", "porc"], ["Bar", "poisson-blanc"],
    ["Sauce barbecue", "ketchup"], ["Piment d’Espelette", "epice-rouge"], ["Graines de lin", "graines-lin"], ["Pâte à pizza", "pate-pizza"],
  ];
  const fautes = ingredients.filter(([n, c]) => vignetteIngredient(n) !== c)
    .map(([n, c]) => `${n} → ${vignetteIngredient(n)} (attendu ${c})`);
  verdict("les ingrédients piégés prennent leur vignette", fautes.length === 0, fautes.join(" · ") || `${ingredients.length} noms`);
  const ustensiles: [string, string][] = [
    ["Grille-pain", "grille-pain"], ["Poêle grill", "grill"], ["Poêle", "poele"], ["Fourchette", "fourchette"], ["Four", "four"],
    ["Pinceau de cuisine", "pinceau"], ["Pince de cuisine", "pince"], ["Spatule en bois", "cuillere-bois"], ["Spatule", "spatule"],
    ["Grande casserole", "faitout"], ["Casserole", "casserole"], ["Plat à gratin", "plat-gratin"],
    ["Plat à tajine (ou cocotte en fonte)", "cocotte"], ["Cuillère à glace", "cuillere-glace"], ["Moule à madeleines", "moule-madeleines"],
    ["Moule à charnière", "moule-rond"], ["Thermomètre de cuisine", "thermometre"],
    // extension du 2026-11-30
    ["Cocotte-minute", "autocuiseur"], ["Cocotte en fonte", "cocotte"], ["Poêle à crêpes", "crepiere"], ["Papier aluminium", "papier-alu"],
    ["Papier cuisson", "papier-cuisson"], ["Moulin à poivre", "moulin-poivre"], ["Douille cannelée", "poche-douille"], ["Rouleau à pâtisserie", "rouleau"],
  ];
  const fautesU = ustensiles.filter(([n, c]) => vignetteUstensile(n) !== c)
    .map(([n, c]) => `${n} → ${vignetteUstensile(n)} (attendu ${c})`);
  verdict("les ustensiles piégés prennent leur vignette", fautesU.length === 0, fautesU.join(" · ") || `${ustensiles.length} noms`);
  verdict("un nom inconnu n'invente pas de vignette",
    vignetteIngredient("Zzz inconnu") === null && cheminUstensile("Zzz inconnu") === null, "aucune vignette, donc le pictogramme");
}

/* ── 3 bis · La banque couvre aussi ce que les prochaines recettes demanderont ── */
{
  const courants = "Artichaut, Kale, Blette, Cresson, Gombo, Fèves, Tempeh, Seitan, Figue, Kaki, Litchi, Papaye, Physalis, Groseille, Cassis, Mûre, Mirabelle, Coing, Nectarine, Pomelo, Pignons de pin, Graines de tournesol, Graines de pavot, Baies de goji, Roquefort, Camembert, Brie, Raclette, Cottage cheese, Ghee, Saucisson, Chorizo, Foie gras, Crabe, Homard, Calamar, Poulpe, Huître, Palourde, Surimi, Dorade, Sole, Farfalle, Raviolis, Brioche, Croissant, Bagel, Naan, Meringue, Ketchup, Sriracha, Harissa, Aïoli, Tapenade, Guacamole, Tzatziki, Estragon, Cerfeuil, Matcha, Cidre, Rhum, Champagne, Kombucha, Smoothie, Algues nori, Cèpes, Girolles, Truffe, Wasabi, Tarama, Lapin, Entrecôte"
    .split(", ");
  const sans = courants.filter((n) => !vignetteIngredient(n));
  verdict("les ingrédients courants hors banque ont déjà leur vignette", sans.length === 0, sans.join(", ") || `${courants.length} noms`);
  const ust = "Ciseaux, Mandoline, Zesteur, Presse-ail, Robot pâtissier, Minuteur, Tamis, Essoreuse à salade, Film alimentaire, Tapis de cuisson, Autocuiseur, Crêpière, Barbecue, Friteuse à air, Cuiseur à riz, Panier vapeur, Appareil à fondue, Bouilloire, Ficelle de cuisine, Gourde, Manique, Tire-bouchon, Shaker"
    .split(", ");
  const sansU = ust.filter((n) => !vignetteUstensile(n));
  verdict("les ustensiles courants hors banque ont déjà leur vignette", sansU.length === 0, sansU.join(", ") || `${ust.length} noms`);
}

/* ── 4 · Aucune image sans licence ── */
{
  const dossiers = ["ingredients", "utensils", "materiel"]
    .flatMap((d) => readdirSync(new URL(`../public/${d}`, import.meta.url)).map((f) => `${d}/${f}`));
  const autres = dossiers.filter((f) => !f.endsWith(".webp"));
  verdict("les dossiers de vignettes ne contiennent que les WebP fabriqués ici", autres.length === 0,
    autres.slice(0, 6).join(", ") || `${dossiers.length} fichiers`);
  const src = fileURLToPath(new URL("../src/", import.meta.url));
  const sources = (readdirSync(src, { recursive: true, encoding: "utf8" }) as string[]).filter((f) => /\.(tsx?|css)$/.test(f));
  const mealDb = sources.filter((f) => /themealdb\.com/i.test(readFileSync(path.join(src, f), "utf8")));
  verdict("le code de l'app ne charge plus rien de TheMealDB", mealDb.length === 0, mealDb.join(", ") || `${sources.length} fichiers lus`);
  const licence = existsSync(new URL("./vignettes/fluent/LICENSE", import.meta.url)) ? lire("scripts/vignettes/fluent/LICENSE") : "";
  verdict("la licence MIT des emojis Fluent est dans le dépôt",
    /MIT License/.test(licence) && /Copyright \(c\) Microsoft Corporation/.test(licence), "scripts/vignettes/fluent/LICENSE");
  const mentions = lire("src/app/mentions-legales/page.tsx");
  verdict("les mentions légales créditent les emojis Fluent et reprennent leur licence",
    /Fluent Emoji/.test(mentions) && /Copyright \(c\) Microsoft Corporation/.test(mentions)
      && /Permission is hereby granted/.test(mentions) && /THE SOFTWARE IS PROVIDED/.test(mentions), "/mentions-legales");
}

/* ── 5 · La fiche recette passe par la règle ── */
{
  const fiche = net(lire("src/components/RecipeSheet.tsx"));
  verdict("la fiche recette lit ses vignettes dans lib/vignettesRecettes",
    /from "@\/lib\/vignettesRecettes"/.test(fiche) && /cheminIngredient\(/.test(fiche) && /cheminUstensile\(/.test(fiche), "RecipeSheet.tsx");
  const vignette = fiche.match(/function Thumb[\s\S]*?\n}\n/)?.[0] ?? "";
  verdict("la vignette se pose entière au centre de sa pastille",
    /object-contain/.test(vignette) && !/object-cover/.test(vignette) && /var\(--puce-vignette\)/.test(vignette), "Thumb");
  const banque = net(lire("src/lib/recipeBank.ts"));
  verdict("plus aucun chemin deviné vers une image d'ingrédient", !/ingredientImg|utensilImg|\/ingredients\/\$\{/.test(banque + fiche), "");
  const css = lire("src/app/globals.css");
  const couleurs = (css.match(/--puce-vignette:/g) ?? []).length;
  verdict("la pastille a sa couleur en clair et en sombre", couleurs === 2, `${couleurs} définition(s)`);
}

/* ── 6 · Le matériel des séances ── */
{
  const absents = MATERIEL.filter((m) => !fichierPublic(cheminMateriel(m.id))).map((m) => m.id);
  verdict("chaque matériel a sa vignette", absents.length === 0, absents.join(", ") || `${MATERIEL.length} matériels`);
  const src = net(lire("src/lib/materielSeances.ts"));
  const cites = [...new Set([...src.matchAll(/donne: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/"([a-z-]+)"/g)].map((x) => x[1])))];
  const inconnus = cites.filter((c) => !MATERIEL.some((m) => m.id === c));
  verdict("chaque règle donne un matériel du catalogue", inconnus.length === 0 && cites.length > 20, inconnus.join(", ") || `${cites.length} matériels cités`);
  const cas: [string, string[]][] = [
    ["Développé couché", ["barre", "banc"]], ["Développé couché haltères", ["banc", "halteres"]], ["Élévations latérales", ["halteres"]],
    ["Élévations latérales poulie", ["poulie"]], ["Bicycle crunch", ["tapis"]], ["Vélo · cadence régulière", ["velo"]],
    ["Dips sur chaise", ["chaise"]], ["Chaise au mur", []], ["Dips barres parallèles", ["barres-paralleles"]], ["Dips machine", ["machine"]],
    ["Tractions", ["barre-traction"]], ["Rowing inversé", ["barre-traction"]], ["Kettlebell swing", ["kettlebell"]],
    ["Curl barre EZ", ["barre"]], ["Squat", []], ["Pompes", []], ["Step up banc", ["banc"]], ["Box jump", ["box"]],
    ["Rameur · mise en route", ["rameur"]], ["Tapis de course", ["tapis-course"]], ["Hip thrust machine", ["machine"]],
  ];
  const tri = (l: string[]) => [...l].sort().join();
  const fautes = cas.filter(([n, attendu]) => tri(materielDuMouvement(n)) !== tri(attendu))
    .map(([n, a]) => `${n} → [${materielDuMouvement(n).join(", ")}] (attendu [${a.join(", ")}])`);
  verdict("les mouvements piégés demandent le bon matériel", fautes.length === 0, fautes.join(" · ") || `${cas.length} mouvements`);
  const sansMat = EXERCISE_LIBRARY.filter((e) => e.equip !== "corps" && materielDuMouvement(e.name).length === 0).map((e) => e.name);
  verdict("aucun mouvement à matériel de la bibliothèque n'en reste sans", sansMat.length === 0, sansMat.join(", ") || `${EXERCISE_LIBRARY.length} mouvements`);
  const seances = Object.values(exerciseData as Record<string, { name: string }[]>);
  const avec = seances.filter((l) => materielDeSeance(l.map((e) => e.name)).length).length;
  verdict("chaque séance du catalogue se lit", seances.length > 100, `${seances.length} séances, ${avec} avec du matériel`);
}

console.log(echecs ? `\n${echecs} échec(s).` : "\nTout passe.");
process.exit(echecs ? 1 : 0);
