// Prolonge un mouvement entier : la pose de départ avec sa version élargie, puis les autres poses
// avec l'appareil prolongé du départ. Sorties dans pro/<guide>-<clé>-<pose>.png, toutes sur la même toile.
// usage : node prolonger-mvt.mjs guide cle pose1,pose2[,pose3]
import { execFileSync } from "child_process";
import fs from "fs";
const [, , g, k, liste, zone] = process.argv;
const poses = liste.split(",");
fs.mkdirSync("pro", { recursive: true });
const el = `in/PRO_${g}_${k}-${poses[0]}.webp`, eld = `det/pro-${g}_${k}-${poses[0]}.png`;
execFileSync("node", ["detourer.mjs", el, eld], { stdio: "ignore" });
const info = JSON.parse(execFileSync("node", ["prolonger.mjs", `det/${g}-${k}-${poses[0]}.png`, eld, `pro/${g}-${k}-${poses[0]}.png`], { encoding: "utf8" }).trim().split("\n").pop());
console.log(poses[0], JSON.stringify(info)); fs.writeFileSync(`pro/${g}-${k}.json`, JSON.stringify(info));
const r = JSON.parse(fs.readFileSync("recalage-tout.json", "utf8")).find(x => x.k === k && x.g === g);
poses.slice(1).forEach((p, i) => {
  const t = r && r.echelles && r.echelles[i] ? r.echelles[i] : [1, 0, 0];
  const o = execFileSync("node", ["etendre-pose.mjs", `pro/${g}-${k}-${poses[0]}.png`, info.gauche, info.haut, `det/${g}-${k}-${p}.png`, t[0], t[1], t[2], `pro/${g}-${k}-${p}.png`, ...(zone ? [zone] : [])], { encoding: "utf8" });
  console.log(p, o.trim());
});
