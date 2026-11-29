/* Banc du point du matin (GO de Louis, 2026-11-29) :
   la règle des points, la forme, le suivi d'une gêne, les remplacements,
   la découverte du dimanche, et la note qui ne part jamais au coach. */

import {
  CASE_VIDE, choisir, conseillerConsulter, decouverte, forme, matinsPourCoach, points, proposerRetour,
  type CaseDuJour,
} from "@/lib/pointDuMatin";
import { planRemplacement, remplacantPourGene } from "@/lib/remplacementGene";
import { appliquerSituations, effetGene, type Situation } from "@/lib/situations";
import { sollicite } from "@/lib/zonesMouvements";
import { POINT_MATIN } from "@/lib/guides";

let ok = 0, ko = 0;
const t = (nom: string, v: boolean) => { if (v) ok++; else { ko++; console.error("✗", nom); } };

/* La règle des points. */
t("6 points = pleine", forme({ sommeil: 2, corps: "bien", suivi: null, energie: 2 }) === "pleine");
t("5 points = pleine", forme({ sommeil: 2, corps: "courbatures", suivi: null, energie: 2 }) === "pleine");
t("À plat ne donne jamais pleine forme", forme({ sommeil: 2, corps: "bien", suivi: null, energie: 0 }) === "moyenne");
t("3 points = moyenne", forme({ sommeil: 1, corps: "courbatures", suivi: null, energie: 1 }) === "moyenne");
t("2 points = petite", forme({ sommeil: 1, corps: "gene", suivi: null, energie: 0 }) === "petite");
t("une gêne vaut 1", points({ sommeil: 0, corps: "gene", suivi: null, energie: 0 }) === 1);
t("le suivi « pire » vaut 0", points({ sommeil: 0, corps: null, suivi: "pire", energie: 0 }) === 0);

/* Jamais la même phrase deux matins de suite. */
const banque = POINT_MATIN.verdict.pleine;
const a = choisir(banque, "2026-11-29");
t("une phrase évitée n'est pas reprise", choisir(banque, "2026-11-29", a) !== a);
t("deux jours qui se suivent changent de phrase", choisir(banque, "2026-11-29") !== choisir(banque, "2026-11-30"));

/* Le suivi d'une gêne. */
const avec = (jour: string, suivi: CaseDuJour["suivi"]): CaseDuJour => ({ ...CASE_VIDE(jour), suivi, forme: "moyenne" });
t("deux « mieux » proposent de reprendre", proposerRetour([avec("2026-11-28", "mieux"), avec("2026-11-29", "mieux")]));
t("un seul « mieux » ne propose rien", !proposerRetour([avec("2026-11-28", "pareil"), avec("2026-11-29", "mieux")]));
t("cinq matins sans mieux conseillent de consulter", conseillerConsulter(["24", "25", "26", "27", "28"].map((d) => avec(`2026-11-${d}`, "pareil"))));
t("quatre matins ne suffisent pas", !conseillerConsulter(["25", "26", "27", "28"].map((d) => avec(`2026-11-${d}`, "pareil"))));

/* Les remplacements : l'exemple de la maquette, genou droit, en salle. */
const bas = ["Squat barre", "Presse à cuisses", "Leg curl assis", "Leg extension", "Soulevé de terre roumain", "Mollets"];
const plan = planRemplacement(bas, ["Genou droit"], "salle", true);
t("le soulevé de terre roumain reste", plan.gardes.includes("Soulevé de terre roumain"));
t("les mollets restent", plan.gardes.includes("Mollets"));
for (const l of plan.lignes) {
  if (l.apres) t(`${l.apres} ne sollicite pas le genou`, sollicite(l.apres, ["Genou droit"]) === false);
}
t("la leg extension n'a pas de remplaçant", plan.lignes.find((l) => l.avant === "Leg extension")?.apres === null);
t("aucun remplaçant ne sert deux fois", new Set(plan.lignes.map((l) => l.apres).filter(Boolean)).size === plan.lignes.filter((l) => l.apres).length);
t("un remplaçant n'est jamais déjà dans la séance", plan.lignes.every((l) => !l.apres || !bas.includes(l.apres)));
const retire = planRemplacement(bas, ["Genou droit"], "salle", false);
t("retirer ne garde que deux exercices", retire.reste === 2);
t("au poids du corps, jamais une machine", (() => {
  const r = remplacantPourGene("Squat", ["Genou gauche"], "poids", ["Squat"]);
  return !r || !/machine|poulie|Presse/i.test(r.nom);
})());

/* La règle des pauses en mode remplacer : la séance n'est plus en pause. */
const effetRetire = effetGene([{ id: "bas", nom: "Bas du corps", exercices: bas }], { genre: "gene", zones: ["Genou droit"], mode: "eviter" });
const effetRemplace = effetGene([{ id: "bas", nom: "Bas du corps", exercices: bas }], { genre: "gene", zones: ["Genou droit"], mode: "remplacer" }, "salle");
t("retirer met Bas du corps en pause", effetRetire[0].pause);
t("remplacer ne la met plus en pause", !effetRemplace[0].pause);

/* Appliquer au lancement : le nom change, les séries restent. */
const sit: Situation = { id: "s", debut: "2026-11-29", fin: "2026-11-29", statut: "active", motif: null, reglages: { genre: "gene", zones: ["Genou droit"], mode: "remplacer" } };
type Ex = { name: string; sets: number };
const app = appliquerSituations<Ex>(bas.map((name) => ({ name, sets: 3 })), [sit], "2026-11-29", null, {
  nom: (x) => x.name, series: (x) => x.sets, avecSeries: (x, n) => ({ ...x, sets: n }), avecNom: (x, nom) => ({ ...x, name: nom }),
}, "salle");
t("la séance garde cinq exercices", app.liste.length === 5);
t("plus aucun mouvement ne sollicite le genou", app.liste.every((x) => sollicite(x.name, ["Genou droit"]) === false));
t("les séries ne changent pas", app.liste.every((x) => x.sets === 3));
t("la note dit les remplacements", app.notes.some((n) => /remplacé/.test(n)));

/* La découverte du dimanche. */
const jours = (n: number, f: (i: number) => Partial<CaseDuJour>) => Array.from({ length: n }, (_, i) => ({ ...CASE_VIDE(`2026-11-${String(i + 1).padStart(2, "0")}`), forme: "moyenne" as const, ...f(i) }));
const bonnes = jours(6, () => ({ sommeil: 2, ressenti: "juste" as const }));
const autres = jours(6, (i) => ({ sommeil: 1, ressenti: i < 4 ? ("dur" as const) : ("facile" as const), jour: `2026-11-${String(i + 10).padStart(2, "0")}` }));
t("le sommeil fait une découverte", decouverte([...bonnes, ...autres])?.genre === "sommeil");
t("trop peu de matins, aucune découverte", decouverte(bonnes.slice(0, 2)) === null);
t("une gêne qui revient passe avant", decouverte(jours(3, () => ({ corps: "gene" as const, zones: ["Genou droit"] }))) ?.genre === "gene");

/* La note ne part jamais au coach. */
const avecNote = { ...CASE_VIDE("2026-11-29"), forme: "petite" as const, sommeil: 0, energie: 0, note: "SECRET-NOTE" };
t("la note n'est jamais dans le contexte du coach", !(matinsPourCoach([avecNote]) ?? "").includes("SECRET-NOTE"));

/* Typographie : aucun tiret cadratin. */
t("aucun tiret cadratin dans les phrases", !JSON.stringify(POINT_MATIN).includes("—"));

console.log(`${ok} contrôles passés, ${ko} échec${ko > 1 ? "s" : ""}`);
if (ko) process.exit(1);
