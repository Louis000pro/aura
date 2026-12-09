// Range les poses prolongées dans mouvements-src : toutes les poses d'un mouvement sur une même toile,
// le cadre d'origine de chacune au même endroit (géométrie d'avant recalage conservée), fond gris uni.
// Les poses non prolongées du mouvement reçoivent la même marge.
// usage : node integrer-pro.mjs guide cle pose1,pose2,... destination
import sharp from "sharp";
import fs from "fs";
sharp.cache(false);
const [, , g, k, liste, dest] = process.argv;
const poses = liste.split(",");
const items = poses.map(p => {
  const pro = `pro/${g}-${k}-${p}.png`;
  if (!fs.existsSync(pro)) return { p, f: `det/${g}-${k}-${p}.png`, gauche: 0, haut: 0, W: 1024, H: 1536 };
  const fj = fs.existsSync(`pro/${g}-${k}-${p}.json`) ? `pro/${g}-${k}-${p}.json` : `pro/${g}-${k}.json`;
  return { p, f: pro, ...JSON.parse(fs.readFileSync(fj, "utf8")) };
});
for (const it of items) { const m = await sharp(it.f).metadata(); it.W = m.width; it.H = m.height; }
const G = Math.max(...items.map(i => i.gauche)), Ht = Math.max(...items.map(i => i.haut));
const W = Math.max(...items.map(i => i.W - i.gauche)) + G, H = Math.max(...items.map(i => i.H - i.haut)) + Ht;
// fond : la médiane des coins de l'image d'origine de la première pose
const src = `C:/aura/mouvements-src/${g}/${k}-${poses[0]}.webp`;
const o = await sharp(src).raw().toBuffer({ resolveWithObject: true });
const coins = []; for (const [cx, cy] of [[4, 4], [o.info.width - 5, 4], [4, o.info.height - 5], [o.info.width - 5, o.info.height - 5]]) { const i = (cy * o.info.width + cx) * o.info.channels; coins.push([o.data[i], o.data[i + 1], o.data[i + 2]]); }
const med = c => coins.map(x => x[c]).sort((a, b) => a - b)[1];
const fond = { r: med(0), g: med(1), b: med(2), alpha: 1 };
fs.mkdirSync(dest, { recursive: true });
for (const it of items) {
  await sharp({ create: { width: W, height: H, channels: 3, background: fond } })
    .composite([{ input: it.f, left: G - it.gauche, top: Ht - it.haut }])
    .webp({ quality: 88 }).toFile(`${dest}/${k}-${it.p}.webp`);
}
console.log(g, k, `${W}x${H}`, "cadre d'origine en", G, Ht, "fond", fond.r, fond.g, fond.b);
