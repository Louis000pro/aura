// À lancer depuis un dossier de travail qui contient det/ (poses détourées par detourer.mjs,
// nommées <guide>-<clé>-<pose>.png) ; écrit al3/ et recalage-tout.json.
// Recale tous les mouvements à plusieurs poses (Sasha et Nora) et contrôle le milieu.
// Modes : pieds (baskets de profil), mains (écart de deux appuis), milieu (de face, stature),
// mainsfixe / droite / fixe (pas d'échelle : sol + appui gauche, droit ou moyen),
// visuel (saut : la pose en l'air ne se cale pas sur le sol, contrôle à l'œil seulement).
import { execFileSync } from "child_process";
import fs from "fs";
import { fileURLToPath } from "url";
const MODES = {
  squat: "pieds", pompes: "mains", fentes: "droite", crunch: "mainsfixe", curl: "pieds", developpecouche: "fixe",
  souleveterre: "droite", militaire: "pieds", tractions: "visuel", hipthrust: "fixe", elevationslaterales: "milieu",
  jumpingjacks: "milieu", mountainclimbers: "mainsfixe", dips: "fixe", burpees: "droite", superman: "fixe",
  relevesjambes: "fixe", birddog: "mainsfixe", russiantwist: "fixe", situps: "mainsfixe", gobletsquat: "pieds",
  squatbulgare: "pieds", pompesdiamant: "mains", monteesgenoux: "fixe", skaters: "visuel", pompesinclinees: "mains",
  rowingbustepenchehalteres: "pieds", kettlebellswing: "pieds", curlmarteau: "pieds", extensiontricepshaltere: "pieds",
  pikepushups: "mains", elevationsfrontales: "pieds", rowing: "droite", developpecouchehalteres: "fixe",
  legextension: "fixe", squatbarre: "pieds", souleveterreclassique: "droite", mollets: "fixe", pressecuisses: "fixe",
  tiragepoitrine: "fixe", curlbarreez: "fixe", facepullpoulie: "pieds", extensiontricepspoulie: "pieds",
  developpeinclinehalteres: "fixe", rowingunilateralhaltere: "fixe", ecartepoulie: "milieu", pecdeck: "fixe",
  legcurlallonge: "fixe", legcurlassis: "fixe", pulloverhaltere: "fixe", oiseauhalteres: "fixe",
  developpearnold: "milieu", tiragementonhalteres: "milieu", thrusterhalteres: "pieds", stepupbanc: "fixe",
  squatsaute: "visuel", overheadsquat: "pieds", pompesexplosives: "droite", dipsbarresparalleles: "fixe",
  rowinginverse: "fixe", hipthrustmachine: "fixe", abducteursmachine: "fixe", developpeepaulesmachine: "fixe",
  dipsmachine: "fixe", rowingassispoulie: "fixe", kickbackfessierpoulie: "fixe", extensionslombairesbanc: "fixe",
  molletsassis: "fixe", deadbug: "fixe", reversecrunch: "mainsfixe", vups: "fixe", bicyclecrunch: "fixe",
  gainagedynamique: "droite", donkeykick: "mainsfixe", bearcrawl: "fixe", boxjump: "visuel", corde: "visuel",
  sprintsurplace: "fixe", coursetapis: "fixe", veloappartement: "fixe", catcow: "mainsfixe", cercleshanches: "milieu",
  rameur: "fixe", threadtheneedle: "fixe", downwarddogcobra: "mainsfixe", worldsgreateststretch: "mains",
  fentessautees: "mains",
};
const liste = fs.readFileSync(new URL("../../mouvements-src/sasha/LISTE.md", import.meta.url), "utf8").split("\n")
  .map(l => l.match(/^\| (\w+) \| ([\w, ]+) \|/)).filter(Boolean).map(m => [m[1], m[2].split(",").map(s => s.trim())])
  .filter(([k, p]) => k !== "Clé" && p.length > 1);
fs.mkdirSync("al3", { recursive: true });
const res = [];
for (const [k, poses] of liste) {
  const mode = MODES[k];
  if (!mode) { console.log("SANS MODE", k); continue; }
  for (const g of ["sasha", "nora"]) {
    const files = poses.map(p => `det/${g}-${k}-${p}.png`);
    if (!files.every(f => fs.existsSync(f))) { res.push({ k, g, mode, err: "pose absente" }); continue; }
    let out = "", milieu = null;
    if (mode === "visuel") { for (const f of files) fs.copyFileSync(f, f.replace("det/", "al3/")); }
    else out = execFileSync("node", [fileURLToPath(new URL("./recaler-poses.mjs", import.meta.url)), mode, "al3", ...files], { encoding: "utf8" });
    const echelles = [...out.matchAll(/échelle ([\d.]+) décalage (-?\d+) (-?\d+)/g)].map(m => [+m[1], +m[2], +m[3]]);
    if (poses.length === 3) {
      try { milieu = execFileSync("node", [fileURLToPath(new URL("./controle-milieu.mjs", import.meta.url)), ...files.map(f => f.replace("det/", "al3/"))], { encoding: "utf8" }); }
      catch (e) { milieu = e.stdout; }
      milieu = +milieu.match(/(\d+) %/)[1];
    }
    res.push({ k, g, mode, poses, echelles, milieu });
    console.log(k.padEnd(28), g.padEnd(6), mode.padEnd(9), JSON.stringify(echelles), milieu ?? "");
  }
}
fs.writeFileSync("recalage-tout.json", JSON.stringify(res, null, 1));
