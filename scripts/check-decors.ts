// Banc des décors du tunnel (2026-12-11).
// node --experimental-strip-types --disable-warning=ExperimentalWarning --import ./scripts/check-ia-alias.mjs scripts/check-decors.ts
import fs from "node:fs";
import { cheminDecor, DECORS_BASE, SEANCES_DEHORS, SEANCES_VOYAGE, decorDeSeance, numeroJour, type ContexteDecor } from "@/lib/decorsTunnel";
import { workoutSessions } from "@/lib/catalogueSeances";

let ok = 0, ko = 0;
const verifie = (nom: string, cond: boolean) => { if (cond) ok++; else { ko++; console.log("[ECHEC]", nom); } };
const base: ContexteDecor = { sessionId: "planning-x", categorie: "force", titre: "Push", lieu: "maison", equip: "poids", heure: 14, jour: 0 };
const d = (o: Partial<ContexteDecor>) => decorDeSeance({ ...base, ...o });

// la règle de la maquette, case par case
verifie("maison le matin : la chambre", d({ heure: 8 }) === "chambre");
verifie("maison à 10 h 59 : la chambre", d({ heure: 10 }) === "chambre");
verifie("maison à 11 h : le salon", d({ heure: 11 }) === "salon");
verifie("maison à 17 h : le salon", d({ heure: 17 }) === "salon");
verifie("maison à 18 h : le salon le soir", d({ heure: 18 }) === "salonsoir");
verifie("Le salon LED reste identique de 11 h à minuit", Array.from({length: 13}, (_, i) => cheminDecor(d({heure: i + 11}))).every(url => url === cheminDecor("salon") && url.includes("/salon.webp")));
verifie("maison sans lieu connu : la maison", d({ lieu: null }) === "salon");
verifie("haltères à la maison : le garage, matin", d({ equip: "halteres", heure: 7 }) === "garage");
verifie("haltères à la maison : le garage, soir", d({ equip: "halteres", heure: 21 }) === "garage");
verifie("salle le matin", d({ lieu: "salle", heure: 9 }) === "salle");
verifie("salle le soir", d({ lieu: "salle", heure: 19 }) === "sallesoir");
verifie("salle la journée alterne salle et loft",
  d({ lieu: "salle", jour: 10 }) === "salle" && d({ lieu: "salle", jour: 11 }) === "loft");
verifie("mobilité : le studio, à la salle comme à la maison",
  d({ categorie: "mobilite", lieu: "salle" }) === "studio" && d({ categorie: "mobilite", equip: "halteres" }) === "studio");
verifie("une séance au titre de récupération : le studio", d({ categorie: null, titre: "Récupération jambes" }) === "studio");
verifie("voyage : l'hôtel, même une séance de mobilité", d({ sessionId: "apres-trajet", categorie: "mobilite" }) === "hotel");
verifie("dehors avant 8 h : les toits", d({ sessionId: "banc-parc", heure: 6 }) === "toits");
verifie("dehors le matin : le quai", d({ sessionId: "banc-parc", heure: 9 }) === "quai");
verifie("dehors la journée : le parc", d({ sessionId: "banc-parc", categorie: "fullbody" }) === "parc");
verifie("dehors la journée, du cardio : la piste", d({ sessionId: "banc-parc", categorie: "cardio" }) === "piste");
verifie("dehors le soir : le balcon", d({ sessionId: "banc-parc", heure: 20 }) === "balcon");

// chaque décor de base peut sortir, et aucun autre
const sortis = new Set<string>();
for (const sessionId of ["planning-x", "apres-trajet", "banc-parc"])
  for (const categorie of ["force", "cardio", "mobilite"])
    for (const lieu of ["salle", "maison", null] as const)
      for (const equip of ["halteres", "poids", null] as const)
        for (let heure = 0; heure < 24; heure++)
          for (const jour of [0, 1]) sortis.add(decorDeSeance({ sessionId, categorie, titre: "", lieu, equip, heure, jour }));
verifie("les 14 décors de base peuvent sortir", DECORS_BASE.every(id => sortis.has(id)));
verifie("rien d'autre ne sort", [...sortis].every(id => (DECORS_BASE as readonly string[]).includes(id)));

// les listes recopiées du catalogue
const principale = (c: string) => workoutSessions.filter(s => s.collections?.[0] === c).map(s => s.id).sort().join();
verifie("SEANCES_VOYAGE = les séances dont la collection principale est « voyage »", principale("voyage") === [...SEANCES_VOYAGE].sort().join());
verifie("SEANCES_DEHORS = les séances de la collection « dehors »",
  workoutSessions.filter(s => s.collections?.includes("dehors")).map(s => s.id).sort().join() === [...SEANCES_DEHORS].sort().join());

// l'exporteur et les fichiers
const exporteur = fs.readFileSync("scripts/mouvements/exporter-decors.mjs", "utf8");
const liste = JSON.parse(exporteur.match(/const BASE = (\[[^\]]+\])/)![1]);
verifie("l'exporteur exporte exactement DECORS_BASE", liste.join() === DECORS_BASE.join());
verifie("les 14 décors existent", DECORS_BASE.every(id => fs.existsSync(`public/entrainement/decors/v1/${id}.webp`)));
verifie("aucun décor en trop", fs.readdirSync("public/entrainement/decors/v1").every(f => (DECORS_BASE as readonly string[]).includes(f.replace(".webp", ""))));

// le jour local, pour l'alternance
verifie("deux heures du même jour : même numéro", numeroJour(new Date(2026, 11, 11, 1)) === numeroJour(new Date(2026, 11, 11, 23)));
verifie("le lendemain : numéro suivant", numeroJour(new Date(2026, 11, 12, 1)) === numeroJour(new Date(2026, 11, 11, 23)) + 1);

// le tunnel s'en sert
const modal = fs.readFileSync("src/components/WorkoutGuideModal.tsx", "utf8");
const scene = fs.readFileSync("src/components/seance/SceneTunnel.tsx", "utf8");
verifie("le lecteur choisit le décor une fois, au lancement", /useState\(\(\) => new Date\(\)\)/.test(modal) && /decorDeSeance\(/.test(modal) && /decor=\{decorSeance\}/.test(modal));
verifie("jamais de décor derrière l'ancien démonstrateur", /avecDecor = !!decor && !!anim\?\.ombre/.test(scene) && /\{avecDecor && decor &&/.test(scene));
verifie("le décor part du haut du tunnel, au-dessus de la scène", /--dessus/.test(scene) && /relative flex-1 min-h-0 flex flex-col/.test(modal) && /relative z-\[2\] flex-shrink-0/.test(modal));

console.log(`\n${ok} contrôles passent, ${ko} échouent.`);
if (ko) process.exit(1);
