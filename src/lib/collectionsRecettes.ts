/* ════════════════════════════════════════════════════════════════════
   Les recettes rangées pour l'écran Nutrition (Louis, 2026-10-22,
   maquette « La nutrition accueillante », direction 2).

   Trois choses vivent ici, toutes PURES (aucune lecture, aucune horloge) :
   ce qu'est chaque recette (un plat, un petit-déjeuner, un dessert…), le
   temps qu'elle demande VRAIMENT, et les envies de « Envie de quoi ? »
   (38 envies, leurs règles et leurs puces). L'écran ne décide rien : il
   affiche ce que ce fichier rend.

   ⚠️ LA NATURE D'UNE RECETTE S'ÉCRIT À LA MAIN, ET UN BANC LE VÉRIFIE.
   Le champ `mealTypes` de la banque ne suffit pas : le tzatziki, le
   coleslaw ou le melon-jambon y sont rangés en « déjeuner », et une idée
   de repas qui proposerait un tzatziki à midi ne serait pas une idée de
   repas. `npm run check:nutrition` refuse une recette sans nature.

   ⚠️ LE TEMPS AFFICHÉ COMPTE LES REPOS. Préparation plus cuisson ne dit
   pas tout : un overnight oats se prépare en 10 minutes et se mange le
   lendemain, des gambas marinent 10 minutes. « Prête en 25 minutes ou
   moins » doit rester vrai, donc le repos entre dans le compte.
   ════════════════════════════════════════════════════════════════════ */

import { OEUFS, POISSONS, PORC, VIANDES } from "@/lib/alimentsRecettes";
import { RECIPES, rankRecipes, type Recipe, type DayNeeds, type DietKey } from "@/lib/recipeBank";
import { normaliser } from "@/lib/texteRecherche";
import { EXTRA, momentDuRepas, type MealType } from "@/lib/repas";

export type NatureRecette = "plat" | "petit-dej" | "entree" | "encas" | "dessert" | "boisson";

/* Chaque recette de la banque, une par une. Une recette ajoutée sans nature
   fait échouer `check:nutrition` : c'est voulu, la question se pose une fois. */
export const NATURE: Record<string, NatureRecette> = {
  "bowl-de-poulet-quinoa-et-avocat": "plat",
  "saumon-roti-et-patate-douce": "plat",
  "curry-de-lentilles-corail-et-epinards": "plat",
  "pates-cremeuses-au-poulet-et-courgette": "plat",
  "pates-bolognaise-maison": "plat",
  "salade-de-pates-estivale-a-la-feta": "plat",
  "rigatoni-creme-parmesan-guanciale": "plat",
  "tajine-d-agneau-aux-abricots-citron-confit-et-couscous": "plat",
  "burger-maison-gourmand-equilibre": "plat",
  "salade-cesar-legere-et-croustillante": "plat",
  "salade-de-pates-d-ete": "plat",
  "quesadillas-jambon-fromage": "plat",
  "bowl-energie-banane": "petit-dej",
  "veloute-de-carottes": "entree",
  "fish-chips-maison": "plat",
  "filet-mignon-aux-deux-pommes": "plat",
  "fusilli-mediterraneens": "plat",
  "brookie-fondant": "dessert",
  "energy-balls-chocolat-amande": "encas",
  "crepes-moelleuses": "dessert",
  "boules-d-energie-canadiennes": "encas",
  "avocado-toast": "petit-dej",
  "pancakes-proteines": "petit-dej",
  "smoothie-bowl-fruits-rouges": "petit-dej",
  "shakshuka-express": "plat",
  "chia-pudding-coco-mangue": "petit-dej",
  "buddha-bowl-pois-chiches-rotis-houmous": "plat",
  "chili-sin-carne": "plat",
  "chili-con-carne": "plat",
  "poelee-de-crevettes-ail-citron-riz-basmati": "plat",
  "muffins-chocolat-moelleux": "dessert",
  "muffins-myrtilles-flocons-d-avoine": "dessert",
  "muffins-sales-epinards-feta-tomates-sechees": "encas",
  "brownie-fondant-au-chocolat": "dessert",
  "riz-au-lait-vanille": "dessert",
  "madeleines-a-la-coque": "dessert",
  "muffins-proteines-banane-chocolat": "encas",
  "barres-proteinees-maison-chocolat-cacahuete": "encas",
  "sorbet-framboise-minute": "dessert",
  "nice-cream-banane": "dessert",
  "pain-d-epices": "dessert",
  "gateau-au-yaourt-moelleux": "dessert",
  "financiers-amande": "dessert",
  "the-glace-peche-maison": "boisson",
  "citronnade-maison-a-la-menthe": "boisson",
  "semifreddo-amande": "dessert",
  "banana-split": "dessert",
  "cheesecake-glace-sans-cuisson": "dessert",
  "milkshake-vanille-fraise": "boisson",
  "granite-citron-menthe": "dessert",
  "frozen-yogurt-fruits-rouges": "dessert",
  "batonnets-glaces-smoothie-mangue-passion": "dessert",
  "esquimaux-yaourt-fruits-rouges": "dessert",
  "creme-glacee-vanille-maison": "dessert",
  "croque-monsieur-poulet-pesto-revisite": "plat",
  "poisson-entier-a-la-plancha": "plat",
  "gambas-grillees-ail-persil": "plat",
  "brochettes-halloumi-legumes": "plat",
  "gratin-de-courgettes": "plat",
  "wok-de-boeuf-aux-legumes-croquants": "plat",
  "overnight-oats-chocolat-noisette": "petit-dej",
  "mugcake-banane-cacao": "dessert",
  "bircher-muesli-pomme-noisette": "petit-dej",
  "poke-bowl-saumon-avocat": "plat",
  "wrap-poulet-crudites-sauce-yaourt": "plat",
  "riz-cantonais-maison": "plat",
  "bowl-mexicain-poulet-mais-haricots-noirs": "plat",
  "risotto-cremeux-aux-champignons": "plat",
  "tzatziki-concombre-yaourt": "entree",
  "coleslaw-maison": "entree",
  "melon-jambon-cru": "entree",
  "bruschetta-tomate-basilic": "entree",
  "guacamole-nachos": "entree",
  "tartare-tomates-burrata": "plat",
  "caviar-d-aubergine": "entree",
  "brochettes-boeuf-poivron-oignon": "plat",
  "panzanella-toscane": "plat",
  "salade-nicoise": "plat",
  "veloute-de-potimarron-et-chataignes": "entree",
  "cabillaud-et-fondue-de-poireaux": "plat",
  "gratin-de-chou-fleur": "plat",
  "poulet-roti-aux-marrons-et-panais": "plat",
  "endives-au-jambon-gratinees": "plat",
  "butternut-rotie-pois-chiches-et-feta": "plat",
  "hachis-parmentier-a-la-patate-douce": "plat",
  "ramen-au-poulet-et-oeuf-mollet": "plat",
  "blinis-au-saumon-fume": "entree",
  "porridge-poire-cannelle": "petit-dej",
  "crumble-pomme-poire-a-l-avoine": "dessert",
  "chocolat-chaud-proteine": "boisson",
  "pain-perdu-proteine-a-la-cannelle": "petit-dej",
  "oeufs-cocotte-epinards-jambon": "petit-dej",
  "granola-maison-pomme-cannelle": "petit-dej",
  "bowl-de-skyr-kiwi-et-clementine": "petit-dej",
  "harira-aux-lentilles-et-pois-chiches": "plat",
  "pho-au-boeuf": "plat",
  "minestrone-d-hiver": "plat",
  "pot-au-feu": "plat",
  "boeuf-bourguignon": "plat",
  "blanquette-de-veau-legere": "plat",
  "petit-sale-aux-lentilles": "plat",
  "tartiflette-allegee": "plat",
  "lasagnes-epinards-ricotta": "plat",
  "galettes-de-sarrasin-completes": "plat",
  "omelette-aux-champignons-et-ciboulette": "plat",
  "poulet-tikka-masala": "plat",
  "mafe-de-poulet": "plat",
  "curry-thai-de-legumes-au-tofu": "plat",
  "moules-marinieres-et-frites-au-four": "plat",
  "noix-de-saint-jacques-puree-de-celeri": "plat",
  "magret-de-canard-a-l-orange": "plat",
  "verrines-avocat-crevettes": "entree",
  "buche-roulee-au-chocolat": "dessert",
  "galette-des-rois-frangipane": "dessert",
  "vin-chaud-sans-alcool": "boisson",
  "soupe-a-l-oignon-gratinee": "entree",
  "houmous-de-betterave": "entree",
  "salade-d-agrumes-et-grenade": "dessert",
  "poires-pochees-aux-epices": "dessert",
  "golden-latte-au-curcuma": "boisson",
  "soupe-poireaux-pommes-de-terre": "entree",
  "soupe-de-pois-casses": "plat",
  "veloute-de-champignons": "entree",
  "soupe-thaie-au-poulet-et-au-lait-de-coco": "plat",
  "gratin-dauphinois-leger": "plat",
  "parmentier-vegetarien-aux-lentilles": "plat",
  "brandade-de-cabillaud-gratinee": "plat",
  "gratin-de-pates-au-poulet-et-au-brocoli": "plat",
  "bourguignon-de-champignons": "plat",
  "curry-de-pois-chiches-et-patate-douce": "plat",
  "haricots-blancs-mijotes-a-la-tomate-et-au-romarin": "plat",
  "coq-au-vin": "plat",
  "poulet-au-citron-et-aux-olives": "plat",
  "roti-de-dinde-aux-marrons": "plat",
  "tartare-de-saumon-aux-agrumes": "entree",
  "truffes-au-chocolat-noir": "dessert",
  "gateau-a-la-creme-de-marrons": "dessert",
  "potimarron-farci-au-quinoa-et-aux-chataignes": "plat",
  "salade-de-fenouil-a-l-orange-et-aux-olives": "entree",
  "gateau-moelleux-a-l-orange-et-aux-amandes": "dessert",
  "crepes-suzette-sans-alcool": "dessert",
  "galettes-de-sarrasin-poireaux-et-chevre": "plat",
  "crepes-au-jambon-gratinees": "plat",
  "porridge-de-quinoa-pomme-cannelle": "petit-dej",
  "oeufs-brouilles-au-saumon-fume-et-a-l-avocat": "petit-dej",
  "banana-bread-aux-noix": "petit-dej",
  "chai-latte-maison": "boisson",
  "gnocchis-poeles-a-la-butternut-et-a-la-sauge": "plat",
  "tarte-fine-aux-pommes": "dessert",
  "salade-tiede-de-lentilles-betterave-et-chevre": "plat",
  "gainer-maison-banane-avoine-et-cacahuete": "boisson",
  "cafe-frappe-proteine": "boisson",
  "shaker-fruits-rouges-et-skyr": "boisson",
  "shaker-chocolat-noisette": "boisson",
  "smoothie-vert-proteine": "boisson",
  "shaker-vegetal-mangue-coco": "boisson",
  "shaker-vanille-amande-au-fromage-blanc": "boisson",
  "bowl-cake-pomme-cannelle": "petit-dej",
  "crepes-proteinees-au-skyr": "petit-dej",
  "omelette-aux-blancs-d-oeufs-epinards-et-feta": "petit-dej",
  "galettes-de-riz-au-beurre-de-cacahuete-et-banane": "encas",
  "cookies-proteines-aux-pepites-de-chocolat": "encas",
  "glace-proteinee-au-chocolat": "dessert",
  "mousse-au-chocolat-proteinee": "dessert",
  "tiramisu-proteine-au-skyr": "dessert",
  "meal-prep-poulet-riz-et-brocoli": "plat",
  "steak-hache-patate-douce-rotie-et-haricots-verts": "plat",
  "spaghetti-aux-boulettes-de-dinde": "plat",
  "brochettes-de-poulet-citron-paprika": "plat",
  "escalope-de-dinde-a-la-moutarde-et-grenailles-roties": "plat",
  "cabillaud-en-papillote-courgettes-et-quinoa": "plat",
  "nuggets-de-poulet-au-four": "plat",
  "saumon-laque-au-soja-riz-et-pak-choi": "plat",
  "pates-completes-au-thon-tomates-cerises-et-capres": "plat",
  "bowl-coreen-au-boeuf-facon-bibimbap": "plat",
  "bowl-de-tofu-croustillant-nouilles-de-riz-et-edamame": "plat",
  "fajitas-de-poulet-aux-poivrons": "plat",
  "galette-saucisse": "plat",
  "crepes-aux-epinards-et-a-la-ricotta": "plat",
  "galettes-au-saumon-fume-et-creme-a-l-aneth": "plat",
  "crepes-aux-pommes-et-caramel-au-beurre-sale": "dessert",
  "gateau-de-crepes-au-chocolat": "dessert",
  "crepes-vegetales-aux-poires-et-au-sirop-d-erable": "dessert",
  "fondant-au-chocolat-coeur-coulant": "dessert",
  "nids-de-paques-au-chocolat": "encas",
  "brochettes-de-legumes-et-tofu-marine": "plat",
  "epis-de-mais-grilles-au-beurre-et-au-paprika": "entree",
  "salade-de-pommes-de-terre-a-la-moutarde": "entree",
  "cotelettes-d-agneau-grillees-au-romarin": "plat",
  "aubergines-grillees-au-yaourt-et-a-la-menthe": "entree",
  "taboule-libanais": "entree",
  "salade-grecque": "plat",
  "salade-de-pasteque-feta-et-menthe": "entree",
  "salade-de-riz-au-thon-et-au-mais": "plat",
  "salade-de-quinoa-pois-chiches-et-legumes-croquants": "plat",
  "frittata-aux-legumes": "plat",
  "gratin-de-butternut-au-lait-de-coco-et-aux-noisettes": "plat",
  "tarte-au-citron-meringuee": "dessert",
  "falafels-au-four-et-sauce-tahini": "plat",
  "veloute-de-chou-fleur-au-curry-et-lait-de-coco": "entree",
  "riz-chaud-aux-chataignes-et-noisettes": "petit-dej",
  "semoule-chaude-a-l-orange-et-aux-amandes": "petit-dej",
  "pommes-chaudes-au-granola-et-yaourt-de-soja": "petit-dej",
  "gratin-de-pommes-de-terre-et-poireaux-a-la-moutarde": "plat",
  "parmentier-de-champignons-et-puree-de-celeri": "plat",
  "gratin-de-chou-fleur-et-pommes-de-terre-au-curry": "plat",
  "soupe-de-lentilles-vertes-et-carottes-au-cumin": "plat",
  "soupe-de-poulet-riz-et-citron": "plat",
  "veloute-de-panais-aux-noisettes-grillees": "plat",
  "cocotte-de-poulet-aux-pruneaux-et-carottes": "plat",
  "boeuf-mijote-a-la-biere-et-oignons-fondants": "plat",
  "lentilles-mijotees-au-potimarron-et-au-thym": "plat",
  "gratin-de-gnocchis-epinards-et-mozzarella": "plat",
  "gratin-de-brocoli-riz-et-cheddar": "plat",
  "tartines-chaudes-aux-champignons-et-oeuf": "petit-dej",
  "pain-perdu-a-la-clementine-et-au-chocolat-noir": "petit-dej",
  "pommes-de-terre-farcies-aux-poireaux-et-comte": "plat",
  "papillotes-de-saumon-au-fenouil-et-a-l-orange": "plat",
  "galettes-de-sarrasin-aux-champignons-et-oignons-confits": "plat",
  "crumble-de-poires-au-chocolat-et-aux-amandes": "dessert",
  "tacos-aux-pois-chiches-ecrases-et-au-chou": "plat",
  "oeufs-brouilles-aux-tomates-et-au-cheddar": "petit-dej",
  "tartines-de-ricotta-poire-et-noix": "petit-dej",
  "nouilles-de-riz-au-poulet-et-au-citron-vert": "plat",
  "tartines-de-haricots-blancs-au-citron": "plat",
  "pates-au-citron-ricotta-et-epinards": "plat",
  "mais-poele-au-paprika-et-au-citron-vert": "entree",
  "skyr-cacao-et-banane": "dessert",
  "riz-saute-au-brocoli-et-aux-oeufs": "plat",
  "concombres-au-yaourt-de-soja-et-aux-cacahuetes": "plat",
  "carottes-roties-a-l-orange-et-au-tahini": "plat",
  "galettes-de-sarrasin-aux-epinards-citronnes": "plat",
  "crepes-au-cacao-et-aux-pommes-poelees": "plat",
  "ananas-grille-au-citron-vert": "dessert",
  "steaks-de-chou-au-barbecue-sauce-tahini": "plat",
  "sorbet-mangue-et-citron-vert": "dessert",
  "verrines-de-chocolat-noir-et-clementine": "dessert",
  "poires-roties-au-cacao-et-aux-noisettes": "dessert",
  "salade-de-chou-rouge-pomme-et-noix": "plat",
  "boulgour-aux-poivrons-rotis-et-aux-amandes": "plat",
  "feuilletes-aux-champignons-et-aux-noix": "entree",
  "gougeres-au-comte": "entree",
  "rillettes-de-saumon-au-citron-et-a-la-ciboulette": "entree",
  "verrines-de-betterave-pomme-et-chevre": "entree",
  "tatins-d-echalotes-au-vinaigre-balsamique": "entree",
  "veloute-de-topinambours-aux-noisettes": "entree",
  "vol-au-vent-au-poulet-et-aux-champignons": "plat",
  "saumon-en-croute-aux-epinards": "plat",
  "filet-mignon-aux-champignons-et-a-la-moutarde": "plat",
  "wellington-vegetal-aux-lentilles-et-aux-champignons": "plat",
  "gratin-de-cardons-au-parmesan": "plat",
  "risotto-aux-poireaux-et-aux-saint-jacques": "plat",
  "choux-de-bruxelles-rotis-aux-chataignes-et-aux-cranberries": "plat",
  "couronne-feuilletee-aux-epinards-et-a-la-feta": "plat",
  "sables-a-l-orange-et-a-la-cannelle": "dessert",
  "biscuits-craqueles-au-chocolat": "dessert",
  "pavlovas-aux-poires-et-au-chocolat": "dessert",
  "buche-glacee-aux-marrons-et-a-la-vanille": "dessert",
  "tarte-aux-noix-et-au-caramel": "dessert",
  "brioches-roulees-a-la-cannelle": "petit-dej",
  "salade-d-endives-a-l-orange-et-aux-noix": "entree",
  "cabillaud-poele-au-pamplemousse-et-au-riz": "plat",
  "tofu-a-l-orange-et-au-sesame": "plat",
  "cake-au-citron-et-a-l-huile-d-olive": "dessert",
  "pancakes-au-sarrasin-et-a-la-pomme": "petit-dej",
  "oeufs-brouilles-aux-poireaux-et-au-chevre": "petit-dej",
  "flocons-d-avoine-au-four-poire-et-chocolat": "petit-dej",
  "polenta-cremeuse-champignons-et-oeuf-au-plat": "plat",
  "soupe-de-patate-douce-a-la-cacahuete": "entree",
  "poelee-de-chou-pommes-de-terre-et-saucisse": "plat",
  "quiche-aux-poireaux-et-au-saumon": "plat",
  "coquillettes-gratinees-aux-petits-pois-et-au-jambon": "plat",
  "risotto-aux-asperges-et-au-citron": "plat",
  "poulet-aux-petits-pois-et-aux-carottes": "plat",
  "salade-de-grenailles-radis-et-oeufs": "plat",
  "navarin-d-agneau-aux-legumes-de-printemps": "plat",
  "cremes-au-chocolat-et-au-cafe": "dessert",
  "rochers-coco-au-chocolat-noir": "dessert",
  "tartelettes-au-chocolat-et-a-la-cacahuete": "dessert",
  "crumble-de-rhubarbe-aux-amandes": "dessert",
  "oeufs-a-la-turque-yaourt-et-beurre-au-paprika": "petit-dej",
  "pancake-au-four-a-la-poire-et-aux-amandes": "petit-dej",
  "scones-au-cheddar-et-a-la-ciboulette": "petit-dej",
  "gaufres-de-patate-douce-et-oeuf-au-plat": "petit-dej",
  "champignons-farcis-a-l-ail-et-au-persil": "entree",
  "samoussas-aux-legumes-et-au-curry": "entree",
  "croquettes-de-mais-a-la-feta": "entree",
  "soupe-de-tomate-aux-haricots-blancs-et-au-basilic": "plat",
  "salade-de-carottes-pois-chiches-et-dattes": "plat",
  "patatas-bravas-et-sauce-tomate-fumee": "entree",
  "poulet-basquaise-et-riz": "plat",
  "keftas-de-boeuf-semoule-et-sauce-a-la-menthe": "plat",
  "boulettes-suedoises-et-puree-de-pommes-de-terre": "plat",
  "porc-au-caramel-et-riz": "plat",
  "crevettes-a-la-tomate-et-au-lait-de-coco": "plat",
  "enchiladas-aux-haricots-rouges-et-au-mais": "plat",
  "pizza-aux-champignons-et-a-la-mozzarella": "plat",
  "arancini-au-four-tomate-et-mozzarella": "plat",
  "orzo-aux-epinards-feta-et-citron": "plat",
  "aubergines-laquees-au-miso-et-riz": "plat",
  "tofu-satay-riz-et-concombre": "plat",
  "dhal-de-pois-casses-au-lait-de-coco": "plat",
  "cannellonis-a-la-courge-et-aux-noisettes": "plat",
  "poisson-pane-a-la-noix-de-coco-et-salade-de-mangue": "plat",
  "gateau-renverse-a-l-ananas": "dessert",
  "flan-coco-au-caramel": "dessert",
  "tarte-rustique-aux-abricots-et-aux-amandes": "dessert",
  "blondies-au-chocolat-blanc-et-aux-framboises": "dessert",
  "semoule-au-chocolat-et-a-l-orange": "dessert",
  "cheesecake-au-citron-et-aux-speculoos": "dessert",
  "croques-au-chocolat-et-a-la-banane": "petit-dej",
  "tartines-de-fromage-frais-et-confiture-de-fraise": "petit-dej",
  "granola-a-la-poele-miel-et-sesame": "petit-dej",
  "fromage-blanc-compote-et-speculoos": "petit-dej",
  "cookie-geant-a-la-poele": "encas",
  "petits-palmiers-au-sucre": "encas",
  "chaussons-faciles-a-la-compote": "encas",
  "tortillas-roulees-a-la-cannelle": "encas",
  "biscuits-a-la-cacahuete-trois-ingredients": "encas",
  "carres-d-avoine-a-la-confiture": "encas",
  "pop-corn-au-caramel": "encas",
  "dattes-fourrees-a-la-cacahuete-et-au-chocolat": "encas",
  "mug-cake-moelleux-au-citron": "dessert",
  "verrines-de-fraises-et-petits-beurre": "dessert",
  "creme-vanille-sans-oeuf": "dessert",
  "peches-roties-au-miel-et-au-yaourt": "dessert",
  "bouchees-glacees-de-banane-au-chocolat": "dessert",
  "crumble-de-banane-a-la-poele-et-a-la-coco": "dessert",
  "glace-vanille-au-cafe-chaud": "dessert",
  "fromage-blanc-a-la-creme-de-marrons": "dessert",
  "pates-au-pesto-de-petits-pois": "plat",
  "spaghetti-a-l-ail-au-citron-et-a-la-chapelure": "plat",
  "pates-au-saumon-fume-et-a-l-aneth": "plat",
  "pates-aux-haricots-blancs-et-au-paprika-fume": "plat",
  "gnocchis-cremeux-aux-champignons-et-a-la-moutarde": "plat",
  "gnocchis-aux-tomates-cerises-et-a-la-feta": "plat",
  "semoule-aux-pois-chiches-olives-et-citron": "plat",
  "semoule-au-poulet-carotte-et-paprika": "plat",
  "semoule-aux-crevettes-et-aux-petits-pois": "plat",
  "pitas-aux-haricots-rouges-et-au-mais": "plat",
  "tortillas-a-l-omelette-epinards-et-fromage": "plat",
  "wraps-au-thon-avocat-et-citron": "plat",
  "croque-madame-a-la-poele": "plat",
  "tartines-chaudes-a-la-tomate-et-a-la-mozzarella": "plat",
  "tartines-aux-sardines-et-a-la-tomate": "plat",
  "oeufs-a-la-creme-et-aux-epinards": "plat",
  "oeufs-au-curry-et-semoule": "plat",
  "riz-saute-a-l-ananas-et-aux-cacahuetes": "plat",
  "riz-cremeux-au-thon-et-au-curry": "plat",
  "riz-au-boeuf-mais-et-paprika": "plat",
  "nouilles-de-riz-a-la-cacahuete-et-au-concombre": "plat",
  "nouilles-sautees-aux-crevettes-et-au-brocoli": "plat",
  "nouilles-au-tofu-champignons-et-gingembre": "plat",
  "poulet-cremeux-a-l-ail-et-aux-epinards": "plat",
  "emince-de-porc-au-cumin-et-semoule": "plat",
  "colin-au-paprika-et-semoule": "plat",
  "saumon-a-la-moutarde-et-au-miel-petits-pois": "plat",
  "soupe-de-petits-pois-menthe-et-feta": "plat",
  "pois-chiches-cremeux-aux-champignons": "plat",
  "polenta-cremeuse-a-la-tomate-et-aux-olives": "plat",
  "quiche-lorraine": "plat",
  "lasagnes-bolognaises": "plat",
  "tomates-farcies-et-riz": "plat",
  "ratatouille-et-riz": "plat",
  "saucisses-et-puree-maison": "plat",
  "cordons-bleus-maison": "plat",
  "steak-au-poivre-et-pommes-de-terre-sautees": "plat",
  "escalopes-de-veau-a-la-creme-et-tagliatelles": "plat",
  "veau-marengo-et-riz": "plat",
  "rougail-saucisses-et-riz": "plat",
  "couscous-au-poulet-et-aux-legumes": "plat",
  "paella-au-poulet-et-aux-crevettes": "plat",
  "moussaka": "plat",
  "aubergines-a-la-parmigiana": "plat",
  "spaghetti-a-la-puttanesca": "plat",
  "spaghetti-cacio-e-pepe": "plat",
  "oeufs-mimosa": "entree",
  "poireaux-vinaigrette": "entree",
  "salade-piemontaise": "plat",
  "celeri-remoulade": "entree",
  "chou-farci-a-la-viande": "plat",
  "boeuf-stroganoff-et-riz": "plat",
  "poulet-chasseur-et-riz": "plat",
  "pissaladiere": "plat",
  "clafoutis-aux-cerises": "dessert",
  "tarte-tatin": "dessert",
  "creme-brulee-a-la-vanille": "dessert",
  "iles-flottantes": "dessert",
  "gateau-marbre-vanille-chocolat": "dessert",
  "far-breton-aux-pruneaux": "dessert",
  "okonomiyaki-au-chou": "plat",
  "oyakodon-au-poulet-et-aux-oeufs": "plat",
  "katsu-de-porc-et-chou-emince": "plat",
  "aubergines-vapeur-au-gingembre-et-au-sesame": "entree",
  "mapo-tofu-au-boeuf-et-au-piment": "plat",
  "dumplings-poeles-au-porc-et-au-chou": "plat",
  "rouleaux-frais-au-poulet-et-a-la-menthe": "plat",
  "banh-mi-au-porc-grille": "plat",
  "poisson-vapeur-au-gingembre-et-au-citron-vert": "plat",
  "larb-de-poulet-au-citron-vert": "plat",
  "poulet-adobo-au-vinaigre-et-au-soja": "plat",
  "palak-paneer-au-fromage-poele": "plat",
  "chana-masala-a-la-tomate": "plat",
  "poisson-tandoori-au-yaourt-et-au-citron": "plat",
  "riz-gluant-a-la-mangue-et-au-lait-de-coco": "dessert",
  "zaalouk-d-aubergine-a-la-tomate": "entree",
  "bricks-tunisiennes-a-l-oeuf-et-au-thon": "plat",
  "salade-mechouia-aux-poivrons-grilles": "entree",
  "msemmen-feuilletes-a-la-poele": "petit-dej",
  "baghrir-au-miel": "petit-dej",
  "poulet-yassa-aux-oignons-et-au-citron": "plat",
  "riz-jollof-a-la-tomate-et-au-poivron": "plat",
  "poelee-d-oeufs-tomate-et-plantain": "plat",
  "ragout-de-haricots-noirs-et-porc": "plat",
  "moqueca-de-cabillaud-et-poivrons": "plat",
  "arepas-au-poulet-et-a-l-avocat": "plat",
  "empanadas-argentines-au-boeuf-et-aux-olives": "plat",
  "lomo-saltado-au-boeuf-et-aux-pommes-de-terre": "plat",
  "tostadas-au-poulet-tinga": "plat",
  "soupe-azteque-a-la-tortilla-et-a-l-avocat": "plat",
  "salade-fattouche-au-pain-pita-croustillant": "entree",
  "mujaddara-aux-lentilles-et-aux-oignons-dores": "plat",
  "borek-aux-epinards-et-a-la-feta": "plat",
  "pide-turc-au-boeuf-et-aux-poivrons": "plat",
  "soupe-grecque-aux-oeufs-et-au-citron": "plat",
  "tortilla-espagnole-aux-pommes-de-terre": "plat",
  "gaspacho-andalou-a-la-tomate": "entree",
  "pasteis-de-nata-a-la-cannelle": "dessert",
  "brigadeiros-au-chocolat": "dessert",
  "gateau-mexicain-aux-trois-laits": "dessert",
  "sandwich-aux-oeufs-celeri-et-cornichons": "plat",
  "focaccia-au-jambon-cru-et-a-la-ricotta": "plat",
  "sandwich-de-seigle-au-maquereau-et-a-la-pomme": "plat",
  "pain-pita-au-boeuf-poivron-roti-et-citron": "plat",
  "sandwich-de-tofu-fume-et-carottes-rapees": "plat",
  "salade-de-boulgour-betterave-et-orange": "plat",
  "salade-de-pates-au-jambon-petits-pois-et-moutarde": "plat",
  "salade-de-pois-casses-brocoli-roti-et-capres": "plat",
  "salade-de-grenailles-au-maquereau-et-aux-haricots-verts": "plat",
  "salade-de-lentilles-au-poulet-et-aux-raisins": "plat",
  "salade-de-haricots-noirs-patate-douce-et-orange": "plat",
  "salade-d-orzo-au-brocoli-thon-et-citron": "plat",
  "salade-de-chou-croquant-edamame-et-sesame": "plat",
  "salade-de-haricots-blancs-poivrons-rotis-et-parmesan": "plat",
  "sandwich-aux-aubergines-roties-et-aux-poivrons-citronnes": "plat",
  "poulet-roti-au-raisin-et-aux-oignons-rouges": "plat",
  "haricots-blancs-gratines-au-comte-et-au-poireau": "plat",
  "dinde-mijotee-aux-carottes-et-au-gingembre": "plat",
  "pates-au-chou-fleur-roti-noix-et-sauge": "plat",
  "crumble-sale-de-pois-chiches-et-epinards-au-citron": "plat",
  "galettes-de-lentilles-carotte-et-cumin": "plat",
  "carres-de-polenta-rotie-champignons-et-chevre": "plat",
  "gratin-de-courge-et-haricots-rouges-au-cheddar": "plat",
  "orge-aux-champignons-et-aux-epinards": "plat",
  "petits-cakes-sales-aux-poivrons-et-aux-olives": "plat",
  "terrine-de-poulet-et-pistaches": "plat",
  "chaussons-au-chou-rouge-pomme-et-chevre": "plat",
  "saumon-roti-lentilles-et-fenouil-au-citron": "plat",
  "colin-roti-ecrase-de-celeri-et-haricots-verts": "plat",
  "pates-a-la-creme-de-carottes-et-de-haricots-blancs": "plat",
  "porridge-sale-aux-carottes-et-au-cumin": "petit-dej",
  "brouillade-de-tofu-aux-poivrons": "petit-dej",
  "pain-perdu-sale-a-la-moutarde-et-au-comte": "petit-dej",
  "bol-de-yaourt-sale-au-concombre-et-au-sesame": "petit-dej",
  "pommes-de-terre-ecrasees-aux-oeufs-et-au-paprika": "petit-dej",
  "semoule-cremeuse-aux-epinards-et-au-citron": "petit-dej",
  "bouillie-de-riz-au-gingembre-et-aux-champignons": "petit-dej",
  "crepes-de-pois-chiches-aux-oignons-nouveaux": "petit-dej",
  "patate-douce-rotie-ouverte-a-la-feta": "petit-dej",
  "petits-pains-poeles-au-yaourt-et-au-zaatar": "petit-dej",
  "crackers-aux-graines-de-courge-et-au-sesame": "encas",
  "coques-de-concombre-au-thon-et-a-la-moutarde": "encas",
  "triangles-de-pita-grilles-au-sumac": "encas",
  "radis-farcis-au-chevre-et-a-la-ciboulette": "encas",
  "edamame-tiedes-au-citron-et-au-sesame": "encas",
  "mini-brochettes-de-tomate-et-mozzarella": "encas",
  "palets-de-sarrasin-aux-olives-noires": "encas",
  "tuiles-de-parmesan-au-poivre": "encas",
  "frites-de-carotte-au-sesame": "encas",
  "triangles-de-riz-grilles-au-sesame": "encas",
  "truite-meuniere-aux-amandes": "plat",
  "tacos-de-colin-au-chou-croquant": "plat",
  "cabillaud-en-croute-de-noisettes-et-puree-de-carottes": "plat",
  "croquettes-de-thon-et-pommes-de-terre": "plat",
  "ragout-de-sardines-haricots-blancs-et-tomate": "plat",
  "salade-de-lentilles-au-maquereau-et-aux-cornichons": "plat",
  "gratin-de-colin-a-la-tomate-et-a-la-mozzarella": "plat",
  "chaudree-de-cabillaud-mais-et-pommes-de-terre": "plat",
  "truite-poelee-et-salade-tiede-de-pommes-et-fenouil": "plat",
  "maquereau-chaud-aux-epinards-et-a-la-moutarde": "plat",
  "saumon-roti-a-la-laque-d-orange-et-de-miso": "plat",
  "colin-poche-et-sauce-au-persil": "plat",
  "sardines-ecrasees-au-citron-et-aux-capres": "entree",
  "boulgour-tiede-au-thon-et-aux-courgettes-grillees": "plat",
  "parmentier-de-colin-aux-petits-pois": "plat",
  "truite-au-four-et-ecrase-de-pois-chiches-au-citron": "plat",
  "nouilles-de-riz-aux-sardines-et-au-gingembre": "plat",
  "cabillaud-facon-basquaise": "plat",
  "pates-au-maquereau-et-au-brocoli-chapelure-citronnee": "plat",
  "salade-de-chou-saumon-cuit-et-pommes-de-terre": "plat",
  "plaque-de-pois-chiches-chou-fleur-et-oignon-rouge": "plat",
  "poulet-roti-sur-plaque-aux-prunes-et-aux-echalotes": "plat",
  "aubergines-roties-tofu-fume-et-sauce-au-sesame": "plat",
  "fenouil-roti-gnocchis-croustillants-et-olives-vertes": "plat",
  "cotelettes-d-agneau-sur-plaque-au-chou-rouge-et-a-la-pomme": "plat",
  "plaque-de-brocoli-patate-douce-et-edamame-au-miso": "plat",
  "cabillaud-sur-plaque-aux-tomates-grenailles-et-olives-noires": "plat",
  "chou-rouge-roti-au-balsamique-lentilles-et-noix": "plat",
  "boulettes-de-dinde-et-panais-rotis-au-paprika-fume": "plat",
  "carottes-roties-pois-chiches-et-abricots-au-cumin": "plat",
  "cocotte-de-poulet-orge-et-poireaux": "plat",
  "cocotte-de-lentilles-corail-courge-et-citron": "plat",
  "cocotte-de-boeuf-carottes-et-oignons-grelots-a-l-orange": "plat",
  "mijote-de-pois-chiches-chou-vert-et-moutarde": "plat",
  "cocotte-de-quinoa-crevettes-et-fenouil-au-citron": "plat",
  "riz-a-la-tomate-haricots-noirs-et-patate-douce": "plat",
  "cocotte-de-porc-et-navets-au-paprika-fume": "plat",
  "curry-de-chou-blanc-haricots-rouges-et-noix-de-coco": "plat",
  "cocotte-de-poireaux-pommes-de-terre-et-haricots-blancs-au-citron": "plat",
  "perles-de-couscous-au-poulet-carottes-et-olives-vertes": "plat",
  "orzo-gratine-aux-epinards-et-tomates-cerises": "plat",
  "pain-gratine-aux-champignons-et-aux-epinards": "plat",
  "galette-epaisse-de-mais-courgette-et-cheddar": "plat",
  "nouilles-de-riz-au-bouillon-tofu-et-chou-rouge": "plat",
  "spaghetti-cuits-dans-un-bouillon-de-poireaux-jambon-et-citron": "plat",
  "risotto-au-chou-fleur-et-aux-noisettes": "plat",
  "oeufs-au-four-aux-poivrons-jaunes-et-haricots-blancs": "plat",
  "moelleux-renverse-aux-myrtilles": "dessert",
  "bananes-poelees-au-sesame-et-au-caramel-de-miel": "dessert",
  "cobbler-aux-pommes-et-aux-framboises": "dessert",
  "socca-croustillante-aux-olives-et-au-romarin": "plat",
  "soupe-de-vermicelles-aux-petits-pois-et-au-paprika-fume": "plat",
  "pommes-de-terre-farcies-au-thon-et-a-la-moutarde": "plat",
  "salade-de-betteraves-lentilles-et-cornichons": "plat",
  "pates-au-mais-et-au-piment-doux": "plat",
  "gratin-d-epinards-et-de-pommes-de-terre-a-la-noisette": "plat",
  "galettes-de-haricots-noirs-et-flocons-d-avoine": "plat",
  "riz-cremeux-aux-champignons-et-a-la-moutarde": "plat",
  "salade-de-mais-poivrons-rotis-et-haricots-rouges": "plat",
  "poelee-de-gnocchis-aux-petits-pois-et-chapelure-doree": "plat",
  "riz-au-four-oignons-fondants-et-pois-chiches": "plat",
  "veloute-de-carottes-et-de-mais-au-cumin": "plat",
  "sardines-et-pommes-de-terre-tiedes-vinaigrette-aux-cornichons": "plat",
  "tacos-de-pommes-de-terre-aux-poivrons-rotis": "plat",
  "nouilles-au-sesame-et-aux-haricots-verts": "plat",
  "tartines-de-petits-pois-et-d-anchois": "entree",
  "porridge-de-semoule-de-mais-aux-dattes-et-aux-noix": "petit-dej",
  "gateau-renverse-aux-abricots-secs": "dessert",
  "carres-de-semoule-au-miel-et-au-sesame": "encas",
  "creme-de-coco-au-cacao-et-compotee-de-fruits-rouges": "dessert",
  "asperges-roties-et-sauce-gribiche": "entree",
  "carpaccio-de-courgette-au-citron-et-aux-pistaches": "entree",
  "coupes-de-concombre-et-kiwi-au-sesame": "entree",
  "bouchees-de-sucrine-aux-feves-et-au-citron": "entree",
  "frittata-aux-asperges-et-aux-petits-pois": "plat",
  "salade-de-fraises-roquette-et-chevre-frais": "entree",
  "salade-de-quinoa-aux-asperges-et-aux-radis": "plat",
  "salade-de-nouilles-de-riz-a-la-mangue-et-a-l-edamame": "plat",
  "salade-de-semoule-aux-abricots-et-au-concombre": "plat",
  "salade-de-courgettes-grillees-et-lentilles-a-la-menthe": "plat",
  "rouleaux-frais-au-tofu-radis-et-menthe": "plat",
  "pitas-aux-asperges-et-au-poulet-citronne": "plat",
  "bagels-au-saumon-fume-radis-et-aneth": "plat",
  "sandwichs-au-poulet-fraises-et-vinaigre-balsamique": "plat",
  "spirales-de-pate-aux-courgettes-et-au-chevre": "plat",
  "brochettes-de-poulet-aux-abricots-et-au-thym": "plat",
  "brochettes-de-crevettes-et-nectarines-au-citron-vert": "plat",
  "brochettes-de-halloumi-et-pasteque-menthe-et-citron": "plat",
  "maquereau-grille-et-sauce-crue-aux-groseilles": "plat",
  "tofu-grille-et-relish-de-concombre-au-citron-vert": "plat",
  "dorade-grillee-au-fenouil-et-au-basilic": "plat",
  "soupe-froide-de-petits-pois-et-de-concombre": "entree",
  "tarte-aux-carottes-nouvelles-et-a-la-ricotta": "plat",
  "tagliatelles-aux-feves-citron-et-noisettes": "plat",
  "boulgour-au-poulet-courgette-et-citron-confit": "plat",
  "oeufs-marbres-a-la-betterave-creme-a-l-aneth": "entree",
  "concombres-ecrases-et-peches-au-gingembre": "entree",
  "tartines-de-fromage-frais-aux-abricots-et-aux-amandes": "petit-dej",
  "bols-d-avoine-froide-aux-cerises-et-au-cacao": "petit-dej",
  "cake-citronne-aux-framboises-et-a-la-polenta": "dessert",
  "galette-rustique-aux-fraises-et-a-la-rhubarbe": "dessert",
  "panna-cotta-au-yaourt-et-aux-fraises": "dessert",
  "sorbet-de-peche-et-basilic-a-la-fourchette": "dessert",
  "batonnets-glaces-a-l-abricot-et-au-yaourt": "dessert",
  "granite-de-pasteque-et-de-framboise": "dessert",
  "cerises-poelees-et-creme-de-ricotta-a-l-amande": "dessert",
  "fraises-roties-au-balsamique-et-sable-emiette": "dessert",
  "tartelettes-aux-cerises-et-aux-pistaches": "dessert",
  "rhubarbe-pochee-et-creme-d-amande": "dessert",
  "citronnade-aux-fraises-et-au-basilic": "boisson",
  "flans-de-panais-et-de-poireau": "entree",
  "flans-d-epinards-et-de-ricotta-a-la-vapeur": "entree",
  "quenelles-de-volaille-sauce-douce-aux-carottes": "plat",
  "bouchees-de-colin-au-bain-marie-creme-de-poireau": "plat",
  "gnudi-de-ricotta-et-d-epinards-au-beurre-doux": "plat",
  "aubergines-braisees-et-puree-de-pois-chiches": "plat",
  "fenouil-braise-et-ecrase-de-pommes-de-terre": "plat",
  "poireaux-braises-aux-haricots-blancs-et-au-citron": "plat",
  "navets-fondants-et-lentilles-corail-au-lait-de-coco": "plat",
  "chou-vert-braise-et-pois-casses-cremeux": "plat",
  "boulettes-de-boeuf-pochees-sauce-aux-tomates-douces": "plat",
  "pain-de-dinde-moelleux-en-tranches": "plat",
  "saumon-en-papillote-sur-un-lit-de-poireaux-fondus": "plat",
  "cabillaud-en-lait-de-coco-et-patate-douce": "plat",
  "gratin-tendre-de-celeri-rave-et-pommes-de-terre": "plat",
  "chou-fleur-en-sauce-blanche-aux-haricots": "plat",
  "polenta-onctueuse-et-carottes-braisees": "plat",
  "oeufs-cocotte-sur-une-puree-de-petits-pois": "plat",
  "veloute-de-patate-douce-et-de-haricots-blancs": "plat",
  "veloute-de-fenouil-a-la-pomme": "entree",
  "veloute-de-celeri-rave-et-de-poire": "entree",
  "riz-cremeux-a-la-pomme-cuite-pour-le-matin": "petit-dej",
  "bouillie-de-sarrasin-a-la-banane-fondue": "petit-dej",
  "oeufs-brouilles-tres-doux-a-la-courgette": "petit-dej",
  "peches-roties-au-miel-ricotta-fouettee": "dessert",
  "coupes-de-prunes-compotees-et-creme-de-riz": "dessert",
  "petit-pot-de-creme-a-la-vanille-au-bain-marie": "dessert",
  "pudding-moelleux-au-pain-de-mie-et-aux-abricots": "dessert",
  "creme-de-patate-douce-et-cacao": "dessert",
  "gateau-moelleux-de-polenta-a-la-poire": "dessert",
  "orzo-a-l-endive-et-au-jambon-grille": "plat",
  "spaghetti-au-beurre-de-miso-et-aux-poireaux": "plat",
  "coquillettes-sautees-au-chou-et-a-l-oeuf": "plat",
  "risotto-a-la-betterave-et-au-chevre": "plat",
  "galette-de-riz-et-courgette-a-la-feta": "plat",
  "cabillaud-au-four-lentilles-et-poivron-roti": "plat",
  "truite-aux-amandes-et-brocoli-roti": "plat",
  "sardines-ecrasees-sur-patate-douce-rotie": "plat",
  "poelee-de-maquereau-chou-et-pommes-de-terre": "plat",
  "tortillas-au-colin-et-a-l-avocat-chaud": "plat",
  "poulet-au-sesame-et-a-la-carotte-en-rubans": "plat",
  "escalope-de-dinde-endive-et-pomme-poelees": "plat",
  "burger-de-boeuf-dans-un-pain-pita-oignon-et-cornichon": "plat",
  "filet-mignon-en-medaillons-haricots-verts-et-noisettes": "plat",
  "polenta-souple-aux-feves-et-a-la-menthe": "plat",
  "haricots-noirs-gratines-sous-des-tortillas-de-mais": "plat",
  "crepe-de-pois-chiches-farcie-au-brocoli-et-au-chevre": "plat",
  "aubergine-a-la-cuillere-perles-de-couscous-et-yaourt-au-sesame": "plat",
  "pomme-de-terre-ouverte-aux-haricots-rouges-fumes": "plat",
  "pita-a-l-omelette-moelleuse-et-aux-poivrons": "plat",
  "pain-perdu-sale-aux-champignons-et-a-la-moutarde": "plat",
  "nouilles-de-riz-a-la-cacahuete-et-au-concombre-tiede": "plat",
  "soupe-de-lentilles-corail-et-de-poivron-en-bocal": "plat",
  "bol-de-quinoa-au-tofu-fume-et-a-la-betterave-poelee": "plat",
  "pates-au-chou-fleur-et-au-pesto-d-olives-vertes": "plat",
  "gratin-individuel-de-gnocchis-courge-et-comte": "plat",
  "cocotte-d-oeufs-au-fenouil-et-a-la-tomate": "plat",
  "courgette-entiere-farcie-a-la-ricotta-et-aux-noix": "plat",
  "ecrase-de-carotte-et-pois-chiches-oeuf-au-plat": "plat",
  "salade-tiede-d-orge-chou-rouge-et-feta": "plat",
  "brouillade-de-tofu-petits-pois-et-oignon-nouveau": "plat",
  "polenta-au-micro-ondes-epinards-et-ricotta": "plat",
  "chou-fleur-vapeur-et-pois-chiches-au-citron": "plat",
  "colin-vapeur-sur-rubans-de-courgette-et-semoule": "plat",
  "quinoa-au-micro-ondes-edamame-et-poivron": "plat",
  "penne-au-micro-ondes-courgette-et-tomates-cerises": "plat",
  "perles-de-couscous-aux-champignons-et-beurre-de-miso": "plat",
  "lentilles-corail-aux-tomates-et-au-paprika-fume": "plat",
  "veloute-de-brocoli-au-cheddar-tout-au-bol": "entree",
  "carottes-minute-a-l-orange-et-au-cumin": "entree",
  "endives-au-miel-et-aux-noix-cuites-a-la-vapeur": "entree",
  "petit-flan-de-mais-a-la-ciboulette": "entree",
  "ecrase-de-butternut-au-gingembre-et-au-sesame": "entree",
  "pomme-fondante-farcie-aux-pruneaux": "dessert",
  "bol-d-avoine-aux-abricots-et-a-l-amande": "petit-dej",
  "semoule-coco-mangue-au-micro-ondes": "petit-dej",
  "creme-de-cacao-a-l-orange": "dessert",
  "peche-pochee-aux-framboises-et-au-yaourt": "dessert",
  "gateau-minute-au-citron-et-a-l-amande": "dessert",
  "prunes-fondantes-et-crumble-d-avoine-minute": "dessert",
  "porc-aux-pruneaux-et-aux-echalotes": "plat",
  "dinde-aux-abricots-et-au-fenouil": "plat",
  "paleron-braise-aux-carottes-et-au-cafe": "plat",
  "poulet-effiloche-a-l-orange-et-au-gingembre": "plat",
  "ragout-de-saucisse-fumee-chou-et-haricots-blancs": "plat",
  "colin-mijote-a-la-tomate-au-fenouil-et-aux-olives": "plat",
  "galettes-de-saumon-et-de-patate-douce-au-four": "plat",
  "cocotte-de-pois-chiches-blettes-et-citron-confit": "plat",
  "haricots-noirs-mijotes-a-la-courge-et-au-cacao": "plat",
  "lentilles-vertes-aux-champignons-et-a-l-orge": "plat",
  "sauce-epaisse-de-lentilles-corail-et-d-aubergine": "plat",
  "navets-et-haricots-rouges-au-gingembre": "plat",
  "polenta-gratinee-aux-lentilles-et-aux-carottes": "plat",
  "gratin-de-chou-fleur-a-la-tomate-et-au-chevre": "plat",
  "cannellonis-au-potimarron-et-au-tofu-fume": "plat",
  "chaussons-de-carotte-et-pois-chiches-au-cumin": "plat",
  "petits-pains-farcis-au-poulet-et-au-poivron": "plat",
  "palets-de-quinoa-carotte-et-fromage-de-chevre": "plat",
  "veloute-de-carotte-rotie-et-tahini": "entree",
  "soupe-de-petits-pois-poireaux-et-haricots-blancs": "entree",
  "soupe-de-chou-rouge-et-de-pomme-au-vinaigre": "entree",
  "cubes-de-polenta-au-poivron-et-aux-olives": "entree",
  "muffins-de-mais-poivron-et-cheddar": "encas",
  "petits-cakes-epinards-et-sarrasin": "encas",
  "gaufres-de-patate-douce-a-la-cannelle": "petit-dej",
  "carres-d-avoine-au-four-banane-et-framboise": "petit-dej",
  "scones-moelleux-a-l-orange-et-aux-cranberries": "petit-dej",
  "muffins-de-pomme-et-de-noisette": "dessert",
  "gateau-amande-et-prunes-a-decouper": "dessert",
  "compotee-d-ananas-et-mangue-au-gingembre": "dessert",
  "salade-de-pain-grille-orange-et-fenouil": "entree",
  "soupe-de-pain-a-l-ail-et-aux-oeufs-poches": "plat",
  "tuiles-de-pain-rassis-aux-noix-et-au-paprika": "encas",
  "boulettes-de-pain-au-parmesan-dans-un-bouillon": "plat",
  "carres-croustillants-de-pain-aux-noisettes-et-au-chocolat": "dessert",
  "pommes-au-four-sous-une-croute-de-pain-et-de-noix": "dessert",
  "gaufres-de-brocoli-au-citron": "plat",
  "tartinade-de-carottes-cuites-et-haricots-blancs-au-cumin": "entree",
  "galette-de-chou-fleur-cuit-aux-oignons-dores": "plat",
  "feuilletes-aux-haricots-verts-cuits-et-a-la-moutarde": "plat",
  "sauce-de-courge-cuite-au-tahini-sur-sarrasin": "plat",
  "gnocchis-de-pommes-de-terre-cuites-au-beurre-de-sauge": "plat",
  "bricks-de-poulet-roti-abricots-et-amandes": "plat",
  "rillettes-de-poulet-roti-au-citron-et-a-la-ciboulette": "entree",
  "boulettes-de-poulet-roti-carotte-et-gingembre": "plat",
  "chou-farci-au-poulet-roti-et-au-sarrasin": "plat",
  "pains-de-mais-a-la-poele-farcis-au-poulet-et-aux-haricots-noirs": "plat",
  "oeufs-cocotte-au-poulet-roti-et-aux-poireaux": "plat",
  "nids-de-spaghetti-cuits-au-chevre-et-aux-olives": "plat",
  "crepe-de-pates-cuites-a-l-oignon-nouveau": "plat",
  "gratin-a-trancher-de-coquillettes-et-d-aubergine": "plat",
  "soupe-de-pates-cuites-lentilles-et-citron": "plat",
  "riz-de-la-veille-en-croute-au-poireau-et-aux-champignons": "plat",
  "poivrons-farcis-au-riz-cuit-aux-lentilles-et-au-citron": "plat",
  "croutons-de-pommes-de-terre-salade-d-endive-et-de-pomme": "entree",
  "petits-pains-plats-a-la-pomme-de-terre-et-a-la-ciboulette": "encas",
  "lentilles-cuites-en-steaks-a-la-betterave": "plat",
  "salade-de-lentilles-cuites-endives-et-poires": "plat",
  "pancakes-de-compote-et-de-sarrasin": "petit-dej",
  "flan-de-semoule-cuite-a-l-orange": "dessert",
  "endives-gratinees-aux-lentilles-et-a-la-sauce-aux-noix": "plat",
  "gratin-de-fenouil-aux-haricots-rouges-et-au-citron": "plat",
  "ravioles-poelees-aux-epinards-et-au-tofu-citronne": "plat",
  "quiche-sans-pate-au-chou-rouge-et-a-la-pomme": "plat",
  "macaronis-au-poivron-jaune-et-aux-amandes": "plat",
  "poulet-et-celeri-rave-sauce-au-jus-de-pomme": "plat",
  "truite-poelee-creme-d-epinards-et-capres": "plat",
  "navets-poeles-et-mousseline-de-pois-casses-au-citron": "plat",
  "tartinade-d-oignon-roti-et-d-amandes": "entree",
  "carottes-rapees-aux-raisins-secs-et-au-yaourt-de-soja": "entree",
  "rubans-de-courgette-a-la-creme-de-petits-pois-et-a-l-aneth": "entree",
  "veloute-de-poivrons-et-de-lentilles-corail": "entree",
  "petits-pains-feuilletes-aux-epinards-et-au-sesame": "petit-dej",
  "brioches-a-l-huile-d-olive-et-a-l-orange": "petit-dej",
  "bol-de-millet-aux-myrtilles-eclatees": "petit-dej",
  "carres-moelleux-a-la-chataigne-et-aux-pruneaux": "petit-dej",
  "clafoutis-de-prunes-rouges-a-la-boisson-de-soja": "dessert",
  "creme-prise-au-the-noir-et-poire-a-la-cardamome": "dessert",
  "tartelettes-au-citron-et-pate-a-l-huile-d-olive": "dessert",
  "petits-souffles-au-cacao-et-au-zeste-d-orange": "dessert",
};

/** La nature d'une recette. Sans entrée écrite (une recette toute neuve),
 *  on retombe sur ce que dit la banque, et le banc le signale. */
export function natureDe(r: Recipe): NatureRecette {
  const ecrite = NATURE[r.id];
  if (ecrite) return ecrite;
  if (r.mealTypes.includes("petit-dejeuner")) return "petit-dej";
  if (r.mealTypes.includes("gouter")) return "dessert";
  return "plat";
}

/* Les repos que les étapes demandent, en minutes. `texte` n'existe que pour
   un repos long : on l'écrit à côté du temps de préparation au lieu de
   l'additionner (« 10 min · une nuit au frais » se lit, « 490 min » non). */
export const REPOS: Record<string, { min: number; texte?: string }> = {
  "chia-pudding-coco-mangue": { min: 240, texte: "4 h au frais" },
  "overnight-oats-chocolat-noisette": { min: 480, texte: "une nuit au frais" },
  "bircher-muesli-pomme-noisette": { min: 120, texte: "2 h au frais" },
  "madeleines-a-la-coque": { min: 60, texte: "1 h de repos" },
  "barres-proteinees-maison-chocolat-cacahuete": { min: 120, texte: "2 h au frais" },
  "nice-cream-banane": { min: 360, texte: "6 h au congélateur" },
  "semifreddo-amande": { min: 300, texte: "5 h au congélateur" },
  "cheesecake-glace-sans-cuisson": { min: 240, texte: "4 h au frais" },
  "granite-citron-menthe": { min: 180, texte: "3 h au congélateur" },
  "batonnets-glaces-smoothie-mangue-passion": { min: 360, texte: "6 h au congélateur" },
  "esquimaux-yaourt-fruits-rouges": { min: 360, texte: "6 h au congélateur" },
  "creme-glacee-vanille-maison": { min: 120, texte: "2 h au frais, puis au congélateur" },
  "energy-balls-chocolat-amande": { min: 15 },
  "boules-d-energie-canadiennes": { min: 20 },
  "gambas-grillees-ail-persil": { min: 10 },
  "blinis-au-saumon-fume": { min: 5 },
  "granola-maison-pomme-cannelle": { min: 20 },
  "lasagnes-epinards-ricotta": { min: 5 },
  "poulet-tikka-masala": { min: 30 },
  "buche-roulee-au-chocolat": { min: 120, texte: "2 h au frais" },
  "galette-des-rois-frangipane": { min: 30 },
  "salade-de-pates-d-ete": { min: 10 },
  "coleslaw-maison": { min: 10 },
  "panzanella-toscane": { min: 10 },
  "crepes-moelleuses": { min: 5 },
  "pancakes-proteines": { min: 5 },
  "filet-mignon-aux-deux-pommes": { min: 5 },
  "gratin-de-courgettes": { min: 5 },
  "croque-monsieur-poulet-pesto-revisite": { min: 1 },
  "mugcake-banane-cacao": { min: 1 },
  "gratin-dauphinois-leger": { min: 5 },
  "roti-de-dinde-aux-marrons": { min: 10 },
  "truffes-au-chocolat-noir": { min: 120, texte: "2 h au frais" },
  "cookies-proteines-aux-pepites-de-chocolat": { min: 10 },
  "glace-proteinee-au-chocolat": { min: 180, texte: "3 h au congélateur" },
  "mousse-au-chocolat-proteinee": { min: 120, texte: "2 h au frais" },
  "tiramisu-proteine-au-skyr": { min: 240, texte: "4 h au frais" },
  "brochettes-de-poulet-citron-paprika": { min: 30 },
  "galette-saucisse": { min: 30 },
  "gateau-de-crepes-au-chocolat": { min: 120, texte: "2 h au frais" },
  "nids-de-paques-au-chocolat": { min: 60, texte: "1 h au frais" },
  "brochettes-de-legumes-et-tofu-marine": { min: 30 },
  "cotelettes-d-agneau-grillees-au-romarin": { min: 30 },
  "tarte-au-citron-meringuee": { min: 60, texte: "1 h de repos" },
  "galettes-de-sarrasin-aux-champignons-et-oignons-confits": { min: 30, texte: "Repos de la pâte à galettes" },
  "galettes-de-sarrasin-aux-epinards-citronnes": { min: 30, texte: "Repos de la pâte" },
  "crepes-au-cacao-et-aux-pommes-poelees": { min: 30, texte: "Repos de la pâte" },
  "sorbet-mangue-et-citron-vert": { min: 240, texte: "Congélation" },
  "verrines-de-chocolat-noir-et-clementine": { min: 120, texte: "Repos au frais" },
  "feuilletes-aux-champignons-et-aux-noix": { min: 10, texte: "10 minutes pour laisser tiédir la farce" },
  "gougeres-au-comte": { min: 5, texte: "5 minutes pour laisser tiédir la pâte avant les œufs" },
  "rillettes-de-saumon-au-citron-et-a-la-ciboulette": { min: 65, texte: "5 minutes pour tiédir le saumon, puis 1 h au réfrigérateur" },
  "tatins-d-echalotes-au-vinaigre-balsamique": { min: 5, texte: "5 minutes avant de démouler" },
  "saumon-en-croute-aux-epinards": { min: 15, texte: "10 minutes pour refroidir les épinards, puis 5 minutes avant de découper" },
  "filet-mignon-aux-champignons-et-a-la-moutarde": { min: 5, texte: "5 minutes de repos pour la viande" },
  "wellington-vegetal-aux-lentilles-et-aux-champignons": { min: 40, texte: "30 minutes pour refroidir la farce, puis 10 minutes avant de découper" },
  "couronne-feuilletee-aux-epinards-et-a-la-feta": { min: 20, texte: "15 minutes pour refroidir les épinards, puis 5 minutes avant de servir" },
  "sables-a-l-orange-et-a-la-cannelle": { min: 50, texte: "30 minutes au frais, puis 20 minutes de refroidissement" },
  "biscuits-craqueles-au-chocolat": { min: 145, texte: "5 minutes pour tiédir le chocolat, 2 h au frais, puis 20 minutes de refroidissement" },
  "pavlovas-aux-poires-et-au-chocolat": { min: 120, texte: "2 h pour refroidir les meringues ; refroidir les poires pendant les 30 dernières minutes" },
  "buche-glacee-aux-marrons-et-a-la-vanille": { min: 495, texte: "8 h au congélateur, puis 15 minutes au réfrigérateur" },
  "tarte-aux-noix-et-au-caramel": { min: 80, texte: "20 minutes au frais, puis 1 h de refroidissement" },
  "brioches-roulees-a-la-cannelle": { min: 150, texte: "1 h 30 de première pousse, 45 minutes de seconde pousse et 15 minutes pour tiédir" },
  "cake-au-citron-et-a-l-huile-d-olive": { min: 45, texte: "15 minutes dans le moule puis 30 minutes sur une grille" },
  "flocons-d-avoine-au-four-poire-et-chocolat": { min: 5, texte: "5 minutes pour laisser tiédir" },
  "quiche-aux-poireaux-et-au-saumon": { min: 10, texte: "10 minutes pour laisser tiédir" },
  "cremes-au-chocolat-et-au-cafe": { min: 140, texte: "20 minutes pour tiédir puis 2 h au réfrigérateur" },
  "rochers-coco-au-chocolat-noir": { min: 50, texte: "30 minutes de refroidissement puis 20 minutes au réfrigérateur" },
  "tartelettes-au-chocolat-et-a-la-cacahuete": { min: 161, texte: "20 minutes pour la pâte, 20 minutes pour les fonds, 1 minute pour la ganache et 2 h au frais" },
  "crumble-de-rhubarbe-aux-amandes": { min: 15, texte: "15 minutes pour laisser tiédir" },
  "arancini-au-four-tomate-et-mozzarella": { min: 80, texte: "20 min pour tiédir puis 1 h au réfrigérateur" },
  "cannellonis-a-la-courge-et-aux-noisettes": { min: 5, texte: "5 min avant de servir" },
  "gateau-renverse-a-l-ananas": { min: 30, texte: "10 min avant démoulage puis 20 min pour tiédir" },
  "flan-coco-au-caramel": { min: 225, texte: "45 min pour refroidir puis 3 h au réfrigérateur" },
  "tarte-rustique-aux-abricots-et-aux-amandes": { min: 20, texte: "20 min pour tiédir" },
  "blondies-au-chocolat-blanc-et-aux-framboises": { min: 60, texte: "1 h pour refroidir" },
  "semoule-au-chocolat-et-a-l-orange": { min: 75, texte: "15 min pour tiédir puis 1 h au réfrigérateur" },
  "cheesecake-au-citron-et-aux-speculoos": { min: 480, texte: "8 h au réfrigérateur" },
  "granola-a-la-poele-miel-et-sesame": { min: 15, texte: "15 min pour refroidir le granola" },
  "cookie-geant-a-la-poele": { min: 15, texte: "5 min pour tiédir le beurre puis 10 min pour laisser prendre le cookie" },
  "petits-palmiers-au-sucre": { min: 25, texte: "15 min au réfrigérateur puis 10 min pour refroidir" },
  "chaussons-faciles-a-la-compote": { min: 10, texte: "10 min pour tiédir" },
  "biscuits-a-la-cacahuete-trois-ingredients": { min: 15, texte: "15 min pour refroidir" },
  "carres-d-avoine-a-la-confiture": { min: 30, texte: "30 min pour refroidir" },
  "pop-corn-au-caramel": { min: 10, texte: "10 min pour refroidir le caramel" },
  "dattes-fourrees-a-la-cacahuete-et-au-chocolat": { min: 20, texte: "20 min au réfrigérateur" },
  "mug-cake-moelleux-au-citron": { min: 2, texte: "2 min pour tiédir" },
  "creme-vanille-sans-oeuf": { min: 140, texte: "20 min pour tiédir puis 2 h au réfrigérateur" },
  "bouchees-glacees-de-banane-au-chocolat": { min: 95, texte: "1 h au congélateur avant le chocolat, puis 30 min après et 5 min avant de servir" },
  "quiche-lorraine": { min: 10, texte: "10 min avant de découper" },
  "lasagnes-bolognaises": { min: 10, texte: "10 min avant de servir" },
  "tomates-farcies-et-riz": { min: 5, texte: "5 min avant de servir" },
  "cordons-bleus-maison": { min: 15, texte: "15 min au réfrigérateur" },
  "steak-au-poivre-et-pommes-de-terre-sautees": { min: 5, texte: "5 min de repos pour les steaks" },
  "paella-au-poulet-et-aux-crevettes": { min: 5, texte: "5 min à couvert avant de servir" },
  "moussaka": { min: 15, texte: "15 min avant de découper" },
  "aubergines-a-la-parmigiana": { min: 10, texte: "10 min avant de servir" },
  "spaghetti-cacio-e-pepe": { min: 2, texte: "2 min pour laisser tiédir l’eau destinée au fromage" },
  "oeufs-mimosa": { min: 30, texte: "30 min au réfrigérateur" },
  "poireaux-vinaigrette": { min: 50, texte: "20 min pour refroidir, puis 30 min au réfrigérateur" },
  "salade-piemontaise": { min: 90, texte: "30 min pour refroidir les pommes de terre, puis 1 h au réfrigérateur" },
  "celeri-remoulade": { min: 30, texte: "30 min au réfrigérateur" },
  "clafoutis-aux-cerises": { min: 30, texte: "30 min pour laisser tiédir" },
  "tarte-tatin": { min: 15, texte: "15 min avant de démouler" },
  "creme-brulee-a-la-vanille": { min: 227, texte: "45 min pour refroidir, 3 h au réfrigérateur et 2 min après caramélisation" },
  "iles-flottantes": { min: 140, texte: "20 min pour refroidir la crème puis 2 h au réfrigérateur" },
  "gateau-marbre-vanille-chocolat": { min: 45, texte: "45 min pour laisser refroidir" },
  "far-breton-aux-pruneaux": { min: 60, texte: "1 h pour laisser refroidir" },
  "poisson-tandoori-au-yaourt-et-au-citron": { min: 20, texte: "Marinade au frais" },
  "riz-gluant-a-la-mangue-et-au-lait-de-coco": { min: 260, texte: "Trempage du riz et absorption du lait de coco" },
  "salade-mechouia-aux-poivrons-grilles": { min: 10, texte: "Repos des poivrons pour retirer la peau" },
  "msemmen-feuilletes-a-la-poele": { min: 20, texte: "Repos des pâtons avant de les étaler" },
  "baghrir-au-miel": { min: 25, texte: "Repos de la pâte à crêpes" },
  "poulet-yassa-aux-oignons-et-au-citron": { min: 30, texte: "Marinade au frais" },
  "riz-jollof-a-la-tomate-et-au-poivron": { min: 5, texte: "Repos du riz à couvert" },
  "mujaddara-aux-lentilles-et-aux-oignons-dores": { min: 5, texte: "Repos du riz et des lentilles à couvert" },
  "gaspacho-andalou-a-la-tomate": { min: 60, texte: "Une heure au réfrigérateur" },
  "pasteis-de-nata-a-la-cannelle": { min: 15, texte: "Refroidissement de la crème" },
  "brigadeiros-au-chocolat": { min: 45, texte: "Refroidissement avant de rouler les bouchées" },
  "gateau-mexicain-aux-trois-laits": { min: 200, texte: "Refroidissement de la génoise, puis trois heures au réfrigérateur" },
  "pain-pita-au-boeuf-poivron-roti-et-citron": { min: 25, texte: "Refroidissement au réfrigérateur avant l’assemblage" },
  "sandwich-de-tofu-fume-et-carottes-rapees": { min: 20, texte: "Refroidissement au réfrigérateur avant l’assemblage" },
  "salade-de-boulgour-betterave-et-orange": { min: 25, texte: "Refroidissement au réfrigérateur avant l’assemblage" },
  "salade-de-pois-casses-brocoli-roti-et-capres": { min: 25, texte: "Refroidissement au réfrigérateur avant l’assemblage" },
  "salade-de-grenailles-au-maquereau-et-aux-haricots-verts": { min: 25, texte: "Refroidissement au réfrigérateur avant l’assemblage" },
  "salade-de-lentilles-au-poulet-et-aux-raisins": { min: 25, texte: "Refroidissement au réfrigérateur avant l’assemblage" },
  "salade-de-haricots-noirs-patate-douce-et-orange": { min: 25, texte: "Refroidissement au réfrigérateur avant l’assemblage" },
  "salade-de-haricots-blancs-poivrons-rotis-et-parmesan": { min: 25, texte: "Refroidissement au réfrigérateur avant l’assemblage" },
  "sandwich-aux-aubergines-roties-et-aux-poivrons-citronnes": { min: 25, texte: "Refroidissement au réfrigérateur avant l’assemblage" },
  "carres-de-polenta-rotie-champignons-et-chevre": { min: 30, texte: "Raffermissement de la polenta au frais" },
  "petits-cakes-sales-aux-poivrons-et-aux-olives": { min: 20, texte: "Refroidissement des petits cakes" },
  "terrine-de-poulet-et-pistaches": { min: 90, texte: "Refroidissement de la terrine au réfrigérateur" },
  "chaussons-au-chou-rouge-pomme-et-chevre": { min: 20, texte: "Refroidissement des chaussons" },
  "crackers-aux-graines-de-courge-et-au-sesame": { min: 10 },
  "palets-de-sarrasin-aux-olives-noires": { min: 10 },
  "tuiles-de-parmesan-au-poivre": { min: 5 },
  "triangles-de-riz-grilles-au-sesame": { min: 5 },
  "boulgour-tiede-au-thon-et-aux-courgettes-grillees": { min: 3 },
  "salade-de-chou-saumon-cuit-et-pommes-de-terre": { min: 10 },
  "cotelettes-d-agneau-sur-plaque-au-chou-rouge-et-a-la-pomme": { min: 3, texte: "Laisser reposer l’agneau avant de servir." },
  "riz-a-la-tomate-haricots-noirs-et-patate-douce": { min: 5, texte: "Laisser le riz couvert hors du feu." },
  "cocotte-de-porc-et-navets-au-paprika-fume": { min: 3, texte: "Laisser reposer le porc hors du feu." },
  "moelleux-renverse-aux-myrtilles": { min: 10, texte: "Laisser tiédir avant de démouler." },
  "cobbler-aux-pommes-et-aux-framboises": { min: 10, texte: "Laisser tiédir avant de servir." },
  "socca-croustillante-aux-olives-et-au-romarin": { min: 20 },
  "gateau-renverse-aux-abricots-secs": { min: 30 },
  "carres-de-semoule-au-miel-et-au-sesame": { min: 60 },
  "creme-de-coco-au-cacao-et-compotee-de-fruits-rouges": { min: 75 },
  "salade-de-semoule-aux-abricots-et-au-concombre": { min: 15 },
  "spirales-de-pate-aux-courgettes-et-au-chevre": { min: 20 },
  "soupe-froide-de-petits-pois-et-de-concombre": { min: 30 },
  "tarte-aux-carottes-nouvelles-et-a-la-ricotta": { min: 10 },
  "oeufs-marbres-a-la-betterave-creme-a-l-aneth": { min: 60 },
  "concombres-ecrases-et-peches-au-gingembre": { min: 10 },
  "bols-d-avoine-froide-aux-cerises-et-au-cacao": { min: 480, texte: "Une nuit au réfrigérateur" },
  "cake-citronne-aux-framboises-et-a-la-polenta": { min: 30 },
  "galette-rustique-aux-fraises-et-a-la-rhubarbe": { min: 20 },
  "panna-cotta-au-yaourt-et-aux-fraises": { min: 135 },
  "sorbet-de-peche-et-basilic-a-la-fourchette": { min: 195 },
  "batonnets-glaces-a-l-abricot-et-au-yaourt": { min: 315 },
  "granite-de-pasteque-et-de-framboise": { min: 180 },
  "fraises-roties-au-balsamique-et-sable-emiette": { min: 5 },
  "tartelettes-aux-cerises-et-aux-pistaches": { min: 20 },
  "rhubarbe-pochee-et-creme-d-amande": { min: 75 },
  "citronnade-aux-fraises-et-au-basilic": { min: 10 },
  "flans-d-epinards-et-de-ricotta-a-la-vapeur": { min: 5 },
  "pain-de-dinde-moelleux-en-tranches": { min: 5 },
  "gratin-tendre-de-celeri-rave-et-pommes-de-terre": { min: 8 },
  "peches-roties-au-miel-ricotta-fouettee": { min: 10 },
  "coupes-de-prunes-compotees-et-creme-de-riz": { min: 75 },
  "petit-pot-de-creme-a-la-vanille-au-bain-marie": { min: 140 },
  "pudding-moelleux-au-pain-de-mie-et-aux-abricots": { min: 20 },
  "creme-de-patate-douce-et-cacao": { min: 80 },
  "gateau-moelleux-de-polenta-a-la-poire": { min: 25 },
  "crepe-de-pois-chiches-farcie-au-brocoli-et-au-chevre": { min: 10 },
  "brouillade-de-tofu-petits-pois-et-oignon-nouveau": { min: 2 },
  "polenta-au-micro-ondes-epinards-et-ricotta": { min: 2 },
  "chou-fleur-vapeur-et-pois-chiches-au-citron": { min: 2 },
  "colin-vapeur-sur-rubans-de-courgette-et-semoule": { min: 5 },
  "quinoa-au-micro-ondes-edamame-et-poivron": { min: 5 },
  "penne-au-micro-ondes-courgette-et-tomates-cerises": { min: 2 },
  "perles-de-couscous-aux-champignons-et-beurre-de-miso": { min: 4 },
  "lentilles-corail-aux-tomates-et-au-paprika-fume": { min: 3 },
  "veloute-de-brocoli-au-cheddar-tout-au-bol": { min: 2 },
  "carottes-minute-a-l-orange-et-au-cumin": { min: 2 },
  "endives-au-miel-et-aux-noix-cuites-a-la-vapeur": { min: 2 },
  "petit-flan-de-mais-a-la-ciboulette": { min: 3 },
  "ecrase-de-butternut-au-gingembre-et-au-sesame": { min: 2 },
  "pomme-fondante-farcie-aux-pruneaux": { min: 3 },
  "bol-d-avoine-aux-abricots-et-a-l-amande": { min: 2 },
  "semoule-coco-mangue-au-micro-ondes": { min: 3 },
  "creme-de-cacao-a-l-orange": { min: 80 },
  "peche-pochee-aux-framboises-et-au-yaourt": { min: 5 },
  "gateau-minute-au-citron-et-a-l-amande": { min: 3 },
  "prunes-fondantes-et-crumble-d-avoine-minute": { min: 7 },
  "polenta-gratinee-aux-lentilles-et-aux-carottes": { min: 8 },
  "petits-pains-farcis-au-poulet-et-au-poivron": { min: 10 },
  "palets-de-quinoa-carotte-et-fromage-de-chevre": { min: 5 },
  "cubes-de-polenta-au-poivron-et-aux-olives": { min: 60 },
  "muffins-de-mais-poivron-et-cheddar": { min: 10 },
  "petits-cakes-epinards-et-sarrasin": { min: 8 },
  "carres-d-avoine-au-four-banane-et-framboise": { min: 12 },
  "muffins-de-pomme-et-de-noisette": { min: 10 },
  "gateau-amande-et-prunes-a-decouper": { min: 20 },
  "boulettes-de-pain-au-parmesan-dans-un-bouillon": { min: 10 },
  "carres-croustillants-de-pain-aux-noisettes-et-au-chocolat": { min: 25 },
  "pains-de-mais-a-la-poele-farcis-au-poulet-et-aux-haricots-noirs": { min: 8 },
  "gratin-a-trancher-de-coquillettes-et-d-aubergine": { min: 8 },
  "flan-de-semoule-cuite-a-l-orange": { min: 35 },
  "tuiles-de-pain-rassis-aux-noix-et-au-paprika": { min: 18 },
  "ravioles-poelees-aux-epinards-et-au-tofu-citronne": { min: 20 },
  "quiche-sans-pate-au-chou-rouge-et-a-la-pomme": { min: 5 },
  "tartinade-d-oignon-roti-et-d-amandes": { min: 12 },
  "carottes-rapees-aux-raisins-secs-et-au-yaourt-de-soja": { min: 10 },
  "brioches-a-l-huile-d-olive-et-a-l-orange": { min: 110 },
  "carres-moelleux-a-la-chataigne-et-aux-pruneaux": { min: 10 },
  "clafoutis-de-prunes-rouges-a-la-boisson-de-soja": { min: 15 },
  "creme-prise-au-the-noir-et-poire-a-la-cardamome": { min: 130 },
  "tartelettes-au-citron-et-pate-a-l-huile-d-olive": { min: 55 },
};

/** Le temps que la recette demande vraiment, repos compris. */
export function minutesTotales(r: Recipe): number {
  return r.prepMin + r.cookMin + (REPOS[r.id]?.min ?? 0);
}

/** « 45 min », ou « 3 h 20 » à partir d’une heure : « 200 min » ne se lit pas. */
export function enHeures(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

/** « 20 min », ou « 10 min · une nuit au frais » quand le repos est long. */
export function dureeRecette(r: Recipe): string {
  const repos = REPOS[r.id];
  if (repos?.texte) return `${enHeures(r.prepMin + r.cookMin)} · ${repos.texte}`;
  return enHeures(minutesTotales(r));
}

/* ── Le régime ─────────────────────────────────────────────────────────
   Végétalien vaut aussi végétarien. Une clé qu'on ne connaît pas ne filtre
   RIEN : `pickRecipes` vidait toute la banque devant un régime inconnu. */
const REGIMES: DietKey[] = ["vegetarien", "vegan", "sans-gluten", "sans-lactose", "sans-viande", "sans-porc", "sans-poisson", "sans-oeufs"];

/* Ce qu'on a dit ne pas manger dans les premiers pas (Louis, 2026-11-05) : aucune
   recette ne le déclare, ça se lit dans ses ingrédients. */
const LU_DANS_LES_INGREDIENTS: Partial<Record<DietKey, RegExp>> = {
  "sans-viande": VIANDES, "sans-porc": PORC, "sans-poisson": POISSONS, "sans-oeufs": OEUFS,
};

export function regimeConnu(brut: unknown): DietKey[] {
  if (!Array.isArray(brut)) return [];
  const net = (v: unknown) => String(v).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  return brut.map(net).filter((v): v is DietKey => (REGIMES as string[]).includes(v));
}

export function convient(r: Recipe, regime: DietKey[]): boolean {
  return regime.every((d) => {
    const motif = LU_DANS_LES_INGREDIENTS[d];
    if (motif) return !r.ingredients.some((i) => motif.test(normaliser(i.nom)));
    return r.diet.includes(d) || (d === "vegetarien" && r.diet.includes("vegan"));
  });
}

/* ── Les envies (Louis, 2026-10-25) ───────────────────────────────────
   « Trouver une recette » se range par ENVIE, plus par plat : on fouille
   la banque sans savoir ce qu'on veut (sucré, frais, faire vite…). La
   loupe reste là pour chercher un plat précis. 38 envies en 7 familles ;
   une recette entre dans plusieurs envies, et dans la vue d'une envie les
   autres envies s'additionnent comme des filtres (sucré, puis chocolat,
   puis faire vite). Maquette : page « Envies et extras » du canevas.

   ⚠️ UN MOT PEUT EN CONTENIR UN AUTRE. « Semoule » contient « moule »,
   « oignon nouveau » contient « veau », « bœuf » contient « œuf ». Les
   règles qui lisent un nom posent leurs bornes, et check:nutrition rejoue
   ces pièges.

   ⚠️ LES RECETTES SALÉES DU MATIN S'ÉCRIVENT À LA MAIN (`MATINS_SALES`) :
   sans elles, une omelette du petit-déjeuner serait « sucrée ». Le banc
   refuse un petit-déjeuner ou un encas qui n'est ni dans la liste ni
   sucré par ses ingrédients. */

export const PROTEINES_APRES_SPORT = 25;
export const MINUTES_RAPIDE = 25;

export type IdFamille = "saveur" | "humeur" | "plat" | "ingredient" | "ailleurs" | "temps" | "moment";
export const FAMILLES: { id: IdFamille; nom: string }[] = [
  { id: "saveur", nom: "Une saveur" },
  { id: "humeur", nom: "Une humeur" },
  { id: "plat", nom: "Un plat" },
  { id: "ingredient", nom: "Un ingrédient" },
  { id: "ailleurs", nom: "Ailleurs" },
  { id: "temps", nom: "Le temps qu’on a" },
  { id: "moment", nom: "Un moment" },
];

export type IdEnvie =
  | "sucre" | "chocolat" | "fruite" | "fromage" | "epice"
  | "reconfort" | "frais" | "leger" | "regaler" | "croustillant"
  | "pates" | "riz" | "soupe" | "gratin" | "salade" | "mains"
  | "legumes" | "poulet" | "poisson" | "viande" | "oeufs"
  | "asie" | "italie" | "mediterranee" | "mexique" | "classique"
  | "vite" | "sanscuisson" | "avance" | "longtemps"
  | "petitdej" | "repas" | "grignoter" | "dessert" | "boire" | "apero" | "recevoir" | "sport";

export type Envie = {
  id: IdEnvie;
  label: string;
  famille: IdFamille;
  /** Ce qui fait entrer une recette dans l'envie, dit tel quel. */
  sousTitre: string;
  /** La photo de la tuile et du haut de la page : une recette de l'envie. */
  tuile: string;
  /** Ce qui suit « une autre idée de recette » dans la demande au Guide. */
  demande: string;
  garde: (r: Recipe) => boolean;
};

const net = (v: string) => v.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'");
const nom = (r: Recipe) => net(r.nom);
const ingredients = (r: Recipe) => r.ingredients.map((i) => net(i.nom));
const aTag = (r: Recipe, ...t: string[]) => r.tags.some((x) => t.includes(net(x)));
const parmi = (...ids: string[]) => { const s = new Set(ids); return (r: Recipe) => s.has(r.id); };

/** Les petits-déjeuners et les encas salés. Tout le reste du matin et des encas est sucré. */
export const MATINS_SALES = new Set([
  "petits-pains-feuilletes-aux-epinards-et-au-sesame",
  "petits-pains-plats-a-la-pomme-de-terre-et-a-la-ciboulette",
  "tuiles-de-pain-rassis-aux-noix-et-au-paprika",
  "avocado-toast", "oeufs-cocotte-epinards-jambon", "oeufs-brouilles-au-saumon-fume-et-a-l-avocat",
  "omelette-aux-blancs-d-oeufs-epinards-et-feta", "muffins-sales-epinards-feta-tomates-sechees",
  "tartines-chaudes-aux-champignons-et-oeuf",
  "oeufs-brouilles-aux-tomates-et-au-cheddar",
  "oeufs-brouilles-aux-poireaux-et-au-chevre",
  "oeufs-a-la-turque-yaourt-et-beurre-au-paprika", "scones-au-cheddar-et-a-la-ciboulette",
  "gaufres-de-patate-douce-et-oeuf-au-plat",
  "msemmen-feuilletes-a-la-poele",
  "porridge-sale-aux-carottes-et-au-cumin",
  "brouillade-de-tofu-aux-poivrons",
  "pain-perdu-sale-a-la-moutarde-et-au-comte",
  "bol-de-yaourt-sale-au-concombre-et-au-sesame",
  "pommes-de-terre-ecrasees-aux-oeufs-et-au-paprika",
  "semoule-cremeuse-aux-epinards-et-au-citron",
  "bouillie-de-riz-au-gingembre-et-aux-champignons",
  "crepes-de-pois-chiches-aux-oignons-nouveaux",
  "patate-douce-rotie-ouverte-a-la-feta",
  "petits-pains-poeles-au-yaourt-et-au-zaatar",
  "crackers-aux-graines-de-courge-et-au-sesame",
  "coques-de-concombre-au-thon-et-a-la-moutarde",
  "triangles-de-pita-grilles-au-sumac",
  "radis-farcis-au-chevre-et-a-la-ciboulette",
  "edamame-tiedes-au-citron-et-au-sesame",
  "mini-brochettes-de-tomate-et-mozzarella",
  "palets-de-sarrasin-aux-olives-noires",
  "tuiles-de-parmesan-au-poivre",
  "frites-de-carotte-au-sesame",
  "triangles-de-riz-grilles-au-sesame",
  "oeufs-brouilles-tres-doux-a-la-courgette",
  "muffins-de-mais-poivron-et-cheddar",
  "petits-cakes-epinards-et-sarrasin",
]);
export const estSale = (r: Recipe) => { const n = natureDe(r); return n === "plat" || n === "entree" || MATINS_SALES.has(r.id); };
const sucre = (r: Recipe) => !estSale(r);
/* Un repas salé : un plat, un petit-déjeuner salé, ou une entrée qui se
   mange comme un repas. Les tartinades de l'apéro n'en sont pas. */
const repasSale = (r: Recipe) => natureDe(r) === "plat"
  || (natureDe(r) === "petit-dej" && MATINS_SALES.has(r.id))
  || (natureDe(r) === "entree" && /soupe|veloute|salade|taboule/.test(nom(r)));
const vegetal = (r: Recipe) => r.diet.includes("vegetarien") || r.diet.includes("vegan");

const FROMAGE = /emmental|parmesan|mozzarella|reblochon|comte|gruyere|raclette|cheddar|chevre|feta|ricotta|burrata|halloumi|mascarpone|camembert|brie|roquefort|pecorino|beaufort|paneer/;
const FRUIT = /pomme|poire|banane|fraise|framboise|myrtille|mangue|citron|orange|agrume|kiwi|clementine|peche|passion|fruits rouges|grenade|abricot|cerise|ananas/;
const POISSON = /saumon|cabillaud|thon|crevette|gambas|\bmoules?\b|saint-jacques|poisson|sardine|maquereau|truite|dorade|merlu|colin|crabe|calamar/;
const VIANDE = /boeuf|\bveau\b|agneau|porc|steak|saucisse|lardon|canard|magret|guanciale|chorizo|jambon|bacon/;
const PATES = /\b(pates|orzo|cannellonis?|coquillettes|rigatoni|fusilli|spaghetti|penne|tagliatelle|lasagnes?|gnocchis?)\b/;

export const ENVIES: Envie[] = [
  /* Une saveur */
  { id: "sucre", label: "Sucré", famille: "saveur", tuile: "crepes-moelleuses", demande: "sucrée",
    sousTitre: "Des petits-déjeuners, des encas, des desserts et des boissons.", garde: sucre },
  { id: "chocolat", label: "Chocolat", famille: "saveur", tuile: "fondant-au-chocolat-coeur-coulant", demande: "au chocolat",
    sousTitre: "Du chocolat ou du cacao dans la recette.",
    garde: (r) => ingredients(r).some((i) => /chocolat|cacao|pepites/.test(i)) || aTag(r, "chocolat") },
  { id: "fruite", label: "Fruité", famille: "saveur", tuile: "smoothie-bowl-fruits-rouges", demande: "fruitée",
    sousTitre: "Des recettes sucrées autour d’un fruit.",
    garde: (r) => sucre(r) && (FRUIT.test(nom(r)) || aTag(r, "fruite", "fruits", "riche en fruits")) },
  { id: "fromage", label: "Fromage", famille: "saveur", tuile: "tartiflette-allegee", demande: "avec du fromage",
    sousTitre: "Du fromage dedans, fondu ou en morceaux.",
    garde: (r) => estSale(r) && ingredients(r).some((i) => FROMAGE.test(i)) },
  { id: "epice", label: "Épicé", famille: "saveur", tuile: "poulet-tikka-masala", demande: "épicée",
    sousTitre: "Des plats relevés au curry, au piment ou au cumin.",
    garde: parmi("curry-de-lentilles-corail-et-epinards", "tajine-d-agneau-aux-abricots-citron-confit-et-couscous", "shakshuka-express",
      "buddha-bowl-pois-chiches-rotis-houmous", "chili-sin-carne", "chili-con-carne", "bowl-mexicain-poulet-mais-haricots-noirs",
      "harira-aux-lentilles-et-pois-chiches", "pho-au-boeuf", "poulet-tikka-masala", "curry-thai-de-legumes-au-tofu",
      "soupe-thaie-au-poulet-et-au-lait-de-coco", "curry-de-pois-chiches-et-patate-douce", "poulet-au-citron-et-aux-olives",
      "bowl-coreen-au-boeuf-facon-bibimbap", "fajitas-de-poulet-aux-poivrons", "falafels-au-four-et-sauce-tahini",
      "veloute-de-chou-fleur-au-curry-et-lait-de-coco", "semoule-au-poulet-carotte-et-paprika", "pitas-aux-haricots-rouges-et-au-mais", "oeufs-au-curry-et-semoule", "riz-saute-a-l-ananas-et-aux-cacahuetes", "riz-cremeux-au-thon-et-au-curry", "riz-au-boeuf-mais-et-paprika", "emince-de-porc-au-cumin-et-semoule", "rougail-saucisses-et-riz", "couscous-au-poulet-et-aux-legumes", "mapo-tofu-au-boeuf-et-au-piment", "larb-de-poulet-au-citron-vert", "palak-paneer-au-fromage-poele", "chana-masala-a-la-tomate", "poisson-tandoori-au-yaourt-et-au-citron", "zaalouk-d-aubergine-a-la-tomate", "riz-jollof-a-la-tomate-et-au-poivron", "poelee-d-oeufs-tomate-et-plantain", "tostadas-au-poulet-tinga", "soupe-azteque-a-la-tortilla-et-a-l-avocat", "pide-turc-au-boeuf-et-aux-poivrons", "salade-de-chou-croquant-edamame-et-sesame", "porridge-sale-aux-carottes-et-au-cumin", "edamame-tiedes-au-citron-et-au-sesame", "tacos-de-colin-au-chou-croquant", "plaque-de-pois-chiches-chou-fleur-et-oignon-rouge", "boulettes-de-dinde-et-panais-rotis-au-paprika-fume", "carottes-roties-pois-chiches-et-abricots-au-cumin", "cocotte-de-lentilles-corail-courge-et-citron", "riz-a-la-tomate-haricots-noirs-et-patate-douce", "cocotte-de-porc-et-navets-au-paprika-fume", "curry-de-chou-blanc-haricots-rouges-et-noix-de-coco", "galettes-de-haricots-noirs-et-flocons-d-avoine", "salade-de-mais-poivrons-rotis-et-haricots-rouges", "veloute-de-carottes-et-de-mais-au-cumin", "tacos-de-pommes-de-terre-aux-poivrons-rotis") },

  /* Une humeur */
  { id: "reconfort", label: "Réconfort", famille: "humeur", tuile: "veloute-de-potimarron-et-chataignes", demande: "réconfortante",
    sousTitre: "Des plats chauds et des douceurs qui réconfortent.",
    garde: (r) => aTag(r, "reconfortant", "mijote", "plat mijote") },
  { id: "frais", label: "Frais", famille: "humeur", tuile: "salade-grecque", demande: "fraîche",
    sousTitre: "Des recettes qui se mangent ou se boivent froides.",
    garde: (r) => !/tiede/.test(nom(r)) && (aTag(r, "frais", "rafraichissant", "glace", "glace maison") || (estSale(r) && r.cookMin === 0)
      || /sorbet|granite|glace|smoothie|citronnade|frozen|esquimau|milkshake|frappe|tartare|taboule|verrine|salade de|salade grecque|panzanella|poke/.test(nom(r))) },
  { id: "leger", label: "Léger", famille: "humeur", tuile: "gambas-grillees-ail-persil", demande: "légère",
    sousTitre: "Des plats de 400 kcal ou moins par portion.",
    garde: (r) => repasSale(r) && r.calories <= 400 },
  { id: "regaler", label: "Me régaler", famille: "humeur", tuile: "burger-maison-gourmand-equilibre", demande: "gourmande",
    sousTitre: "Des recettes gourmandes, pour se faire plaisir.",
    garde: (r) => aTag(r, "gourmand") || parmi("fish-chips-maison", "quesadillas-jambon-fromage", "lasagnes-epinards-ricotta",
      "cheesecake-glace-sans-cuisson", "creme-glacee-vanille-maison", "crepes-moelleuses", "nuggets-de-poulet-au-four",
      "pates-bolognaise-maison", "galette-saucisse", "tarte-fine-aux-pommes")(r) },
  /* Une coupure conditionnelle (­) dans les deux mots qui touchent le bord
     d'une tuile à 360 px : « Crous-tillant », « Méditer-ranée ». Elle ne
     se voit que si le mot doit passer à la ligne. */
  { id: "croustillant", label: "Crous­tillant", famille: "humeur", tuile: "fish-chips-maison", demande: "croustillante",
    sousTitre: "Des recettes qui croustillent sous la dent.",
    garde: parmi("tuiles-de-pain-rassis-aux-noix-et-au-paprika", "crepe-de-pates-cuites-a-l-oignon-nouveau", "salade-cesar-legere-et-croustillante", "fish-chips-maison", "guacamole-nachos", "crumble-pomme-poire-a-l-avoine",
      "granola-maison-pomme-cannelle", "moules-marinieres-et-frites-au-four", "nuggets-de-poulet-au-four",
      "bowl-de-tofu-croustillant-nouilles-de-riz-et-edamame", "falafels-au-four-et-sauce-tahini", "bruschetta-tomate-basilic",
      "galettes-de-riz-au-beurre-de-cacahuete-et-banane", "cookies-proteines-aux-pepites-de-chocolat", "tarte-fine-aux-pommes",
      "croque-monsieur-poulet-pesto-revisite", "galettes-de-sarrasin-completes",
      "feuilletes-aux-champignons-et-aux-noix", "tatins-d-echalotes-au-vinaigre-balsamique", "wellington-vegetal-aux-lentilles-et-aux-champignons", "couronne-feuilletee-aux-epinards-et-a-la-feta", "sables-a-l-orange-et-a-la-cannelle", "tarte-aux-noix-et-au-caramel", "champignons-farcis-a-l-ail-et-au-persil", "samoussas-aux-legumes-et-au-curry", "croquettes-de-mais-a-la-feta", "patatas-bravas-et-sauce-tomate-fumee", "arancini-au-four-tomate-et-mozzarella", "poisson-pane-a-la-noix-de-coco-et-salade-de-mangue", "granola-a-la-poele-miel-et-sesame", "petits-palmiers-au-sucre", "chaussons-faciles-a-la-compote", "tortillas-roulees-a-la-cannelle", "biscuits-a-la-cacahuete-trois-ingredients", "carres-d-avoine-a-la-confiture", "pop-corn-au-caramel", "crumble-de-banane-a-la-poele-et-a-la-coco", "spaghetti-a-l-ail-au-citron-et-a-la-chapelure", "tortillas-a-l-omelette-epinards-et-fromage", "croque-madame-a-la-poele", "tartines-chaudes-a-la-tomate-et-a-la-mozzarella", "tartines-aux-sardines-et-a-la-tomate", "cordons-bleus-maison", "pissaladiere", "tarte-tatin", "creme-brulee-a-la-vanille", "katsu-de-porc-et-chou-emince", "dumplings-poeles-au-porc-et-au-chou", "banh-mi-au-porc-grille", "bricks-tunisiennes-a-l-oeuf-et-au-thon", "msemmen-feuilletes-a-la-poele", "empanadas-argentines-au-boeuf-et-aux-olives", "lomo-saltado-au-boeuf-et-aux-pommes-de-terre", "tostadas-au-poulet-tinga", "salade-fattouche-au-pain-pita-croustillant", "borek-aux-epinards-et-a-la-feta", "crumble-sale-de-pois-chiches-et-epinards-au-citron", "chaussons-au-chou-rouge-pomme-et-chevre", "pommes-de-terre-ecrasees-aux-oeufs-et-au-paprika", "crepes-de-pois-chiches-aux-oignons-nouveaux", "crackers-aux-graines-de-courge-et-au-sesame", "triangles-de-pita-grilles-au-sumac", "radis-farcis-au-chevre-et-a-la-ciboulette", "palets-de-sarrasin-aux-olives-noires", "tuiles-de-parmesan-au-poivre", "frites-de-carotte-au-sesame", "triangles-de-riz-grilles-au-sesame", "cabillaud-en-croute-de-noisettes-et-puree-de-carottes", "croquettes-de-thon-et-pommes-de-terre", "pates-au-maquereau-et-au-brocoli-chapelure-citronnee", "fenouil-roti-gnocchis-croustillants-et-olives-vertes", "chou-rouge-roti-au-balsamique-lentilles-et-noix", "galette-epaisse-de-mais-courgette-et-cheddar", "socca-croustillante-aux-olives-et-au-romarin", "gratin-d-epinards-et-de-pommes-de-terre-a-la-noisette", "galettes-de-haricots-noirs-et-flocons-d-avoine", "poelee-de-gnocchis-aux-petits-pois-et-chapelure-doree", "tartines-de-petits-pois-et-d-anchois", "carres-de-semoule-au-miel-et-au-sesame", "fraises-roties-au-balsamique-et-sable-emiette") },

  /* Un plat */
  { id: "pates", label: "Pâtes", famille: "plat", tuile: "spaghetti-aux-boulettes-de-dinde", demande: "de pâtes",
    sousTitre: "Des plats de pâtes, de gnocchis ou de lasagnes.",
    garde: (r) => natureDe(r) === "plat" && !/soupe|minestrone/.test(nom(r)) && (PATES.test(nom(r)) || ingredients(r).some((i) => PATES.test(i))) },
  { id: "riz", label: "Riz", famille: "plat", tuile: "risotto-cremeux-aux-champignons", demande: "avec du riz",
    sousTitre: "Des plats avec du riz.",
    garde: (r) => natureDe(r) === "plat" && (/risotto/.test(nom(r))
      || ingredients(r).some((i) => /\briz\b/.test(i) && !/(nouilles|vermicelles|galettes?|feuilles?|farine) de riz/.test(i))) },
  { id: "soupe", label: "Soupe", famille: "plat", tuile: "ramen-au-poulet-et-oeuf-mollet", demande: "de soupe",
    sousTitre: "Des soupes, des veloutés et des bouillons.",
    garde: (r) => /soupe|veloute|ramen|\bpho\b|harira|minestrone|pot-au-feu|gaspacho andalou|chaudree de cabillaud|nouilles de riz au bouillon/.test(nom(r)) },
  { id: "gratin", label: "Gratin", famille: "plat", tuile: "gratin-dauphinois-leger", demande: "de gratin",
    sousTitre: "Des plats gratinés au four.",
    garde: (r) => natureDe(r) !== "entree" && /gratin|lasagne|cannelloni|enchilada|parmentier|tartiflette|brandade|moussaka|parmigiana/.test(nom(r)) },
  { id: "salade", label: "Salades et bowls", famille: "plat", tuile: "salade-cesar-legere-et-croustillante", demande: "de salade ou de bowl",
    sousTitre: "Des salades et des bols composés.",
    garde: (r) => (natureDe(r) === "plat" || natureDe(r) === "entree") && /salade|bowl|poke|panzanella|taboule|larb de poulet|carpaccio de courgette|concombres ecrases et peches/.test(nom(r)) },
  { id: "mains", label: "Avec les mains", famille: "plat", tuile: "quesadillas-jambon-fromage", demande: "à manger avec les mains",
    sousTitre: "Des recettes qui se mangent avec les doigts.",
    garde: (r) => /burger|pizza|samoussa|wrap|quesadilla|croque|fajita|nuggets|fish|galette-saucisse|rouleaux frais au poulet|banh mi|bricks tunisiennes|arepas|empanadas|tostadas|pide turc|larb de poulet|sandwich|focaccia au jambon|pain pita au boeuf|petits cakes sales|chaussons au chou rouge|petits pains poeles au yaourt|crackers aux graines|coques de concombre|triangles de pita|radis farcis|mini brochettes de tomate|palets de sarrasin|tuiles de parmesan|frites de carotte|triangles de riz grilles|tacos de colin|croquettes de thon|bouchees de sucrine|rouleaux frais au tofu|pitas aux asperges|bagels au saumon|spirales de pate aux courgettes/.test(nom(r)) },

  /* Un ingrédient */
  { id: "legumes", label: "Légumes", famille: "ingredient", tuile: "buddha-bowl-pois-chiches-rotis-houmous", demande: "sans viande ni poisson",
    sousTitre: "Des plats sans viande ni poisson.", garde: (r) => repasSale(r) && vegetal(r) },
  { id: "poulet", label: "Poulet", famille: "ingredient", tuile: "brochettes-de-poulet-citron-paprika", demande: "avec du poulet",
    sousTitre: "Du poulet ou de la dinde.",
    garde: (r) => ingredients(r).some((i) => /poulet|dinde/.test(i) && !/bouillon/.test(i)) },
  /* Pas le poisson entier à la plancha (Louis, 2026-10-25 : « elle donne pas envie ») : le saumon laqué. */
  { id: "poisson", label: "Poisson", famille: "ingredient", tuile: "saumon-laque-au-soja-riz-et-pak-choi", demande: "avec du poisson",
    sousTitre: "Du poisson ou des fruits de mer.",
    garde: (r) => ingredients(r).some((i) => POISSON.test(i) && !/bouillon|sauce/.test(i)) },
  { id: "viande", label: "Viande", famille: "ingredient", tuile: "cotelettes-d-agneau-grillees-au-romarin", demande: "avec de la viande",
    sousTitre: "Du bœuf, du veau, de l’agneau, du porc ou du canard.",
    garde: (r) => ingredients(r).some((i) => VIANDE.test(i) && !/bouillon/.test(i)) },
  { id: "oeufs", label: "Œufs", famille: "ingredient", tuile: "oeufs-cocotte-epinards-jambon", demande: "avec des œufs",
    sousTitre: "Des plats où l’œuf compte.",
    garde: (r) => estSale(r) && /(^|[\s-])oeufs?(\s|$)|omelette|frittata|shakshuka/.test(nom(r)) },

  /* Ailleurs */
  { id: "asie", label: "Asie", famille: "ailleurs", tuile: "bowl-coreen-au-boeuf-facon-bibimbap", demande: "d’Asie",
    sousTitre: "Des plats d’Asie, de l’Inde à la Corée.",
    garde: (r) => /ramen|\bpho\b|wok|cantonais|poke|thai|soja|bibimbap|coreen|nouilles|tikka|masala|miso|satay|dhal|porc au caramel|samoussa|okonomiyaki|oyakodon|katsu de porc|aubergines vapeur au gingembre|mapo tofu|dumplings|rouleaux frais au poulet|banh mi|poisson vapeur au gingembre|larb de poulet|poulet adobo|palak paneer|tandoori|riz gluant a la mangue/.test(nom(r)) },
  { id: "italie", label: "Italie", famille: "ailleurs", tuile: "lasagnes-epinards-ricotta", demande: "italienne",
    sousTitre: "Des recettes venues d’Italie.",
    garde: parmi("pates-bolognaise-maison", "rigatoni-creme-parmesan-guanciale", "fusilli-mediterraneens", "semifreddo-amande",
      "risotto-cremeux-aux-champignons", "bruschetta-tomate-basilic", "tartare-tomates-burrata", "panzanella-toscane",
      "minestrone-d-hiver", "lasagnes-epinards-ricotta", "gnocchis-poeles-a-la-butternut-et-a-la-sauge", "tiramisu-proteine-au-skyr",
      "spaghetti-aux-boulettes-de-dinde", "pates-completes-au-thon-tomates-cerises-et-capres", "frittata-aux-legumes",
      "risotto-aux-poireaux-et-aux-saint-jacques", "risotto-aux-asperges-et-au-citron", "polenta-cremeuse-champignons-et-oeuf-au-plat", "pizza-aux-champignons-et-a-la-mozzarella", "arancini-au-four-tomate-et-mozzarella", "cannellonis-a-la-courge-et-aux-noisettes", "pates-au-pesto-de-petits-pois", "spaghetti-a-l-ail-au-citron-et-a-la-chapelure", "gnocchis-aux-tomates-cerises-et-a-la-feta", "polenta-cremeuse-a-la-tomate-et-aux-olives", "lasagnes-bolognaises", "aubergines-a-la-parmigiana", "spaghetti-a-la-puttanesca", "spaghetti-cacio-e-pepe", "gnudi-de-ricotta-et-d-epinards-au-beurre-doux", "polenta-onctueuse-et-carottes-braisees") },
  { id: "mediterranee", label: "Méditer­ranée", famille: "ailleurs", tuile: "falafels-au-four-et-sauce-tahini", demande: "méditerranéenne",
    sousTitre: "Du Maroc au Liban, en passant par la Grèce.",
    garde: (r) => /tajine|harira|houmous|falafel|taboule|tzatziki|grecque|shakshuka|caviar d'aubergine|aubergines grillees|halloumi|citron et aux olives|fenouil a l'orange|pasteque, feta|kefta|oeufs a la turque|zaalouk|bricks tunisiennes|mechouia|msemmen|baghrir|fattouche|mujaddara|borek|pide turc|tortilla espagnole|gaspacho andalou/.test(nom(r)) },
  { id: "mexique", label: "Mexique", famille: "ailleurs", tuile: "guacamole-nachos", demande: "mexicaine",
    sousTitre: "Des recettes tex-mex et mexicaines.",
    garde: (r) => /chili|mexicain|quesadilla|guacamole|nachos|fajita|tacos|enchilada|tostadas au poulet tinga|soupe azteque/.test(nom(r)) },
  { id: "classique", label: "Un classique", famille: "ailleurs", tuile: "boeuf-bourguignon", demande: "d’un grand classique français",
    sousTitre: "Les grands classiques de la cuisine française.",
    garde: parmi("boeuf-bourguignon", "blanquette-de-veau-legere", "pot-au-feu", "coq-au-vin", "petit-sale-aux-lentilles",
      "tartiflette-allegee", "gratin-dauphinois-leger", "soupe-a-l-oignon-gratinee", "hachis-parmentier-a-la-patate-douce",
      "endives-au-jambon-gratinees", "brandade-de-cabillaud-gratinee", "moules-marinieres-et-frites-au-four",
      "galettes-de-sarrasin-completes", "galettes-de-sarrasin-poireaux-et-chevre", "galette-saucisse", "crepes-moelleuses",
      "crepes-suzette-sans-alcool", "crepes-au-jambon-gratinees", "poulet-roti-aux-marrons-et-panais", "madeleines-a-la-coque",
      "financiers-amande", "pain-d-epices", "gateau-au-yaourt-moelleux", "riz-au-lait-vanille", "tarte-fine-aux-pommes",
      "tarte-au-citron-meringuee", "galette-des-rois-frangipane", "buche-roulee-au-chocolat", "croque-monsieur-poulet-pesto-revisite",
      "soupe-poireaux-pommes-de-terre", "magret-de-canard-a-l-orange", "filet-mignon-aux-deux-pommes", "crumble-pomme-poire-a-l-avoine",
      "gougeres-au-comte", "vol-au-vent-au-poulet-et-aux-champignons", "gratin-de-cardons-au-parmesan", "navarin-d-agneau-aux-legumes-de-printemps", "quiche-aux-poireaux-et-au-saumon", "poulet-basquaise-et-riz", "croque-madame-a-la-poele", "quiche-lorraine", "tomates-farcies-et-riz", "saucisses-et-puree-maison", "cordons-bleus-maison", "steak-au-poivre-et-pommes-de-terre-sautees", "escalopes-de-veau-a-la-creme-et-tagliatelles", "veau-marengo-et-riz", "oeufs-mimosa", "poireaux-vinaigrette", "salade-piemontaise", "celeri-remoulade", "chou-farci-a-la-viande", "poulet-chasseur-et-riz", "pissaladiere", "clafoutis-aux-cerises", "tarte-tatin", "creme-brulee-a-la-vanille", "iles-flottantes", "gateau-marbre-vanille-chocolat", "far-breton-aux-pruneaux", "truite-meuniere-aux-amandes", "colin-poche-et-sauce-au-persil", "asperges-roties-et-sauce-gribiche") },

  /* Le temps qu'on a */
  { id: "vite", label: "Faire vite", famille: "temps", tuile: "wrap-poulet-crudites-sauce-yaourt", demande: `prête en ${MINUTES_RAPIDE} minutes ou moins`,
    sousTitre: `Prêt en ${MINUTES_RAPIDE} minutes ou moins, repos compris.`, garde: (r) => minutesTotales(r) <= MINUTES_RAPIDE },
  { id: "sanscuisson", label: "Sans cuisson", famille: "temps", tuile: "tartare-de-saumon-aux-agrumes", demande: "sans cuisson",
    sousTitre: "Rien à cuire, ni au four ni à la poêle.", garde: (r) => r.cookMin === 0 },
  { id: "avance", label: "D’avance", famille: "temps", tuile: "meal-prep-poulet-riz-et-brocoli", demande: "à préparer d’avance",
    sousTitre: "Se prépare la veille ou pour plusieurs jours.",
    garde: (r) => aTag(r, "meal prep", "a emporter") || /nuit/.test(REPOS[r.id]?.texte ?? "") },
  { id: "longtemps", label: "Prendre mon temps", famille: "temps", tuile: "pot-au-feu", demande: "qui mijote longtemps",
    sousTitre: "Des recettes qui mijotent ou cuisent longtemps.",
    garde: (r) => (natureDe(r) === "plat" || natureDe(r) === "dessert") && r.prepMin + r.cookMin >= 70 },

  /* Un moment */
  { id: "petitdej", label: "Petit-déj", famille: "moment", tuile: "pancakes-proteines", demande: "pour le petit-déjeuner",
    sousTitre: "Des petits-déjeuners, sucrés ou salés.", garde: (r) => natureDe(r) === "petit-dej" },
  { id: "repas", label: "Un vrai repas", famille: "moment", tuile: "bowl-de-poulet-quinoa-et-avocat", demande: "pour midi ou pour le soir",
    sousTitre: "Des plats pour midi ou pour le soir.", garde: (r) => natureDe(r) === "plat" },
  { id: "grignoter", label: "Grignoter", famille: "moment", tuile: "cookies-proteines-aux-pepites-de-chocolat", demande: "à grignoter",
    sousTitre: "Des encas pour entre les repas.",
    garde: (r) => natureDe(r) === "encas" || parmi("madeleines-a-la-coque", "financiers-amande", "muffins-chocolat-moelleux",
      "muffins-myrtilles-flocons-d-avoine", "pain-d-epices", "banana-bread-aux-noix", "truffes-au-chocolat-noir")(r) },
  { id: "dessert", label: "Un dessert", famille: "moment", tuile: "tarte-au-citron-meringuee", demande: "de dessert",
    sousTitre: "Des desserts à préparer toi-même.", garde: (r) => natureDe(r) === "dessert" },
  { id: "boire", label: "Boire", famille: "moment", tuile: "shaker-fruits-rouges-et-skyr", demande: "à boire, comme un shaker",
    sousTitre: "Des shakers et des boissons, chaudes ou fraîches.", garde: (r) => natureDe(r) === "boisson" },
  { id: "apero", label: "L’apéro", famille: "moment", tuile: "bruschetta-tomate-basilic", demande: "pour l’apéro",
    sousTitre: "De quoi grignoter à plusieurs.",
    garde: parmi("tuiles-de-pain-rassis-aux-noix-et-au-paprika", "petits-pains-plats-a-la-pomme-de-terre-et-a-la-ciboulette", "tzatziki-concombre-yaourt", "melon-jambon-cru", "bruschetta-tomate-basilic", "guacamole-nachos", "blinis-au-saumon-fume",
      "verrines-avocat-crevettes", "houmous-de-betterave", "caviar-d-aubergine", "tartare-de-saumon-aux-agrumes",
      "epis-de-mais-grilles-au-beurre-et-au-paprika", "salade-de-pasteque-feta-et-menthe", "muffins-sales-epinards-feta-tomates-sechees",
      "aubergines-grillees-au-yaourt-et-a-la-menthe", "mais-poele-au-paprika-et-au-citron-vert",
      "feuilletes-aux-champignons-et-aux-noix", "gougeres-au-comte", "rillettes-de-saumon-au-citron-et-a-la-ciboulette", "verrines-de-betterave-pomme-et-chevre", "couronne-feuilletee-aux-epinards-et-a-la-feta", "scones-au-cheddar-et-a-la-ciboulette", "champignons-farcis-a-l-ail-et-au-persil", "samoussas-aux-legumes-et-au-curry", "croquettes-de-mais-a-la-feta", "patatas-bravas-et-sauce-tomate-fumee", "aubergines-vapeur-au-gingembre-et-au-sesame", "zaalouk-d-aubergine-a-la-tomate", "crackers-aux-graines-de-courge-et-au-sesame", "coques-de-concombre-au-thon-et-a-la-moutarde", "triangles-de-pita-grilles-au-sumac", "radis-farcis-au-chevre-et-a-la-ciboulette", "edamame-tiedes-au-citron-et-au-sesame", "mini-brochettes-de-tomate-et-mozzarella", "palets-de-sarrasin-aux-olives-noires", "tuiles-de-parmesan-au-poivre", "frites-de-carotte-au-sesame", "triangles-de-riz-grilles-au-sesame", "sardines-ecrasees-au-citron-et-aux-capres", "tartines-de-petits-pois-et-d-anchois", "bouchees-de-sucrine-aux-feves-et-au-citron", "oeufs-marbres-a-la-betterave-creme-a-l-aneth") },
  { id: "recevoir", label: "Recevoir", famille: "moment", tuile: "magret-de-canard-a-l-orange", demande: "pour recevoir",
    sousTitre: "Des recettes pour les fêtes et les invités.", garde: (r) => aTag(r, "festif") },
  { id: "sport", label: "Après le sport", famille: "moment", tuile: "steak-hache-patate-douce-rotie-et-haricots-verts",
    demande: "riche en protéines, pour après le sport",
    sousTitre: `Au moins ${PROTEINES_APRES_SPORT} g de protéines par portion.`, garde: (r) => r.proteins >= PROTEINES_APRES_SPORT },
];

/* ── Les envies du jour ────────────────────────────────────────────────
   Les neuf envies de l'écran Nutrition changent chaque jour (Louis,
   2026-10-25 : « un roulement journalier, histoire que l'Asie ne soit pas
   toujours mise en avant »). Les 38 envies tournent dans un ordre fixe où
   les familles s'entremêlent (`ROULEMENT`), et chaque jour prend les neuf
   suivantes : deux jours qui se suivent ne partagent aucune envie, et une
   envie revient tous les quatre ou cinq jours. Une envie trop maigre pour
   le régime sort du tour. Le jour vient du téléphone (useJourLocal). */
export const NB_ENVIES_DU_JOUR = 9;

/** Les envies dans l'ordre du roulement : chaque famille s'étale sur tout le
 *  tour, au prorata de sa taille, pour qu'une journée mêle les familles. */
export const ROULEMENT: IdEnvie[] = (() => {
  const place = new Map<IdEnvie, number>();
  for (const f of FAMILLES) {
    const membres = ENVIES.filter((e) => e.famille === f.id);
    membres.forEach((e, i) => place.set(e.id, (i + 0.5) / membres.length));
  }
  const rangFamille = (e: Envie) => FAMILLES.findIndex((f) => f.id === e.famille);
  return [...ENVIES]
    .sort((a, b) => (place.get(a.id) ?? 0) - (place.get(b.id) ?? 0) || rangFamille(a) - rangFamille(b))
    .map((e) => e.id);
})();

/* L'ordre des puces d'une envie : ce qu'on mange d'abord (un plat, un
   dessert, une boisson), puis le temps, puis le reste. Une puce qui ne
   change rien à la liste (toutes les recettes, ou une seule) ne s'affiche pas. */
export const ORDRE_PUCES: IdEnvie[] = [
  "repas", "petitdej", "dessert", "grignoter", "boire", "apero", "vite", "sanscuisson", "sport", "sucre", "legumes", "leger", "reconfort",
  "frais", "regaler", "chocolat", "fruite", "fromage", "epice", "croustillant", "avance", "longtemps", "recevoir", "pates", "riz",
  "soupe", "gratin", "salade", "mains", "poulet", "poisson", "viande", "oeufs", "asie", "italie", "mediterranee", "mexique", "classique",
];
export const MAX_PUCES = 14;
/** Une envie ne s'affiche qu'à partir de deux recettes pour le régime. */
export const SEUIL_ENVIE = 2;

export function envie(id: IdEnvie): Envie {
  return ENVIES.find((e) => e.id === id) ?? ENVIES[0];
}

/** Les recettes d'une envie, compatibles avec le régime, et avec chaque
 *  envie ajoutée comme filtre. « Faire vite » se lit de la plus courte à
 *  la plus longue, et « Après le sport » commence par les shakers : dans
 *  l'ordre de la banque, ils arrivaient après tous les plats. */
export function recettesDe(id: IdEnvie, regime: DietKey[] = [], filtres: IdEnvie[] = []): Recipe[] {
  const gardes = [envie(id), ...filtres.map(envie)].map((e) => e.garde);
  const liste = RECIPES.filter((r) => convient(r, regime) && gardes.every((g) => g(r)));
  if (id === "vite") return [...liste].sort((a, b) => minutesTotales(a) - minutesTotales(b));
  if (id === "sport") {
    const boisson = (r: Recipe) => natureDe(r) === "boisson";
    return [...liste.filter(boisson), ...liste.filter((r) => !boisson(r))];
  }
  return liste;
}

export type PuceEnvie = { id: IdEnvie; label: string; choisie: boolean };

/** Les envies qui affinent une envie ouverte : celles déjà choisies d'abord,
 *  puis celles qui changent vraiment la liste, dans `ORDRE_PUCES`. */
export function pucesDe(id: IdEnvie, regime: DietKey[] = [], filtres: IdEnvie[] = []): PuceEnvie[] {
  const liste = recettesDe(id, regime, filtres);
  const autres = ORDRE_PUCES
    .filter((x) => x !== id && !filtres.includes(x))
    .map((x) => ({ x, n: liste.filter(envie(x).garde).length }))
    .filter(({ n }) => n >= 2 && n < liste.length)
    .slice(0, MAX_PUCES)
    .map(({ x }) => ({ id: x, label: envie(x).label, choisie: false }));
  return [...filtres.map((f) => ({ id: f, label: envie(f).label, choisie: true })), ...autres];
}

/** La photo d'une envie : sa tuile, ou la première recette qui convient au régime. */
export function photoEnvie(id: IdEnvie, regime: DietKey[] = []): string {
  const e = envie(id);
  const tuile = RECIPES.find((r) => r.id === e.tuile);
  if (tuile && convient(tuile, regime)) return tuile.image;
  return recettesDe(id, regime)[0]?.image ?? imageRecette(e.tuile);
}

/** Le numéro d'un jour « AAAA-MM-JJ », en jours depuis 1970. Il se lit
 *  sur la chaîne, en UTC : la chaîne est déjà le jour du téléphone, la
 *  repasser par un fuseau ferait sauter le roulement d'un cran. */
export function numeroDuJour(jour: string): number {
  const [a, m, j] = jour.split("-").map(Number);
  return Math.floor(Date.UTC(a, m - 1, j) / 86_400_000);
}

/** Les neuf envies de l'écran Nutrition, ce jour-là, pour ce régime. */
export function enviesDuJour(jour: string, regime: DietKey[] = []): IdEnvie[] {
  const tour = ROULEMENT.filter((id) => recettesDe(id, regime).length >= SEUIL_ENVIE);
  if (tour.length <= NB_ENVIES_DU_JOUR) return tour;
  const debut = (((numeroDuJour(jour) * NB_ENVIES_DU_JOUR) % tour.length) + tour.length) % tour.length;
  return Array.from({ length: NB_ENVIES_DU_JOUR }, (_, i) => tour[(debut + i) % tour.length]);
}

/** Les envies d'une famille qui s'affichent pour ce régime, avec leur nombre de recettes. */
export function enviesDeFamille(famille: IdFamille, regime: DietKey[] = []): { id: IdEnvie; n: number }[] {
  return ENVIES.filter((e) => e.famille === famille)
    .map((e) => ({ id: e.id, n: recettesDe(e.id, regime).length }))
    .filter(({ n }) => n >= SEUIL_ENVIE);
}

/* Ce que la personne demande au Guide en touchant « Demander une autre
   idée » au bas d'une envie. Ce sont SES mots (comme une suggestion de la
   conversation), donc ils vivent ici et pas dans guides.ts. Les envies
   ajoutées comme filtres entrent dans la phrase. */
export function demandeAuGuide(id: IdEnvie, filtres: IdEnvie[] = []): string {
  const morceaux = [id, ...filtres].map((x) => envie(x).demande);
  const fin = morceaux.length > 1 ? `${morceaux.slice(0, -1).join(", ")} et ${morceaux[morceaux.length - 1]}` : morceaux[0];
  return `Tu as une autre idée de recette ${fin} ?`;
}

/** Le moment d'une recette ajoutée à la journée : un encas ou une boisson
 *  est un extra, le reste suit l'heure. */
export function momentDeRecette(r: Recipe, heure: number): MealType {
  const n = natureDe(r);
  return n === "encas" || n === "boisson" ? EXTRA : momentDuRepas(heure);
}

/** L'image d'une recette, d'après son identifiant. */
export function imageRecette(id: string): string {
  return RECIPES.find((r) => r.id === id)?.image ?? `/recipes/${id}.jpg`;
}

/* ── Les idées du moment ───────────────────────────────────────────────
   Midi et soir proposent des plats, le matin des petits-déjeuners, le
   goûter un encas, un dessert ou une boisson. Jamais une entrée seule.

   ⚠️ UNE IDÉE POUR CE REPAS SE PRÉPARE POUR CE REPAS. Sans plafond, le
   classement mettait un tajine de 95 minutes en tête à midi, et un
   overnight oats (une nuit au frais) le matin même. Les recettes plus
   longues restent dans les collections : on les cherche, on ne les
   propose pas pour tout de suite. */
export const MINUTES_IDEE: Record<MealType, number> = {
  "petit-dejeuner": 30, "dejeuner": 45, "gouter": 45, "diner": 60,
};

export function poolDuMoment(moment: MealType): Recipe[] {
  return RECIPES.filter((r) => {
    if (minutesTotales(r) > MINUTES_IDEE[moment]) return false;
    const n = natureDe(r);
    if (moment === "petit-dejeuner") return n === "petit-dej";
    if (moment === "gouter") return n === "dessert" || n === "encas" || n === "boisson";
    return n === "plat";
  });
}

/** Un tirage fixé par une graine (mulberry32) : le même jour donne le même
 *  ordre, à chaque rendu, sur le serveur comme dans le navigateur. */
export function aleaFixe(graine: string): () => number {
  let h = 1779033703 ^ graine.length;
  for (let i = 0; i < graine.length; i++) {
    h = Math.imul(h ^ graine.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Les besoins de la journée qui classent les idées (Levier A de la banque). */
export function besoinsDuJour(p: {
  moment: MealType;
  objectif: { calories: number; proteins: number };
  mange: { calories: number; proteins: number };
  dejaManges: string[];
  aimes: string[];
}): DayNeeds {
  return {
    mealType: p.moment,
    goalCalories: p.objectif.calories,
    remaining: Math.max(p.objectif.calories - p.mange.calories, 0),
    proteinRemaining: Math.max(p.objectif.proteins - p.mange.proteins, 0),
    likedBases: p.aimes,
    avoidNames: p.dejaManges,
  };
}

/** Les idées du moment, de la plus juste à la moins juste pour la journée. */
export function ideesDuMoment(p: { moment: MealType; regime: DietKey[]; besoins: DayNeeds; graine: string }): Recipe[] {
  const pool = poolDuMoment(p.moment).filter((r) => convient(r, p.regime));
  return rankRecipes(pool, p.besoins, aleaFixe(p.graine));
}
