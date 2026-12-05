// Compare la peau et les cheveux de chaque pose détourée à la pose de départ.
// Une retouche de retouche dérive en couleur : on la refuse au-delà de l'écart toléré.
// usage : node controle-couleurs.mjs depart.png pose2.png [pose3.png…]

import sharp from "sharp";

const TOLERE = 6; // écart moyen maximal par canal, sur 255
async function teintes(f) {
  const { data } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const peau = [0, 0, 0, 0], cheveux = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 250) continue;
    const R = data[i], G = data[i + 1], B = data[i + 2];
    if (R > 170 && G > 110 && G < 200 && B > 60 && B < 160 && R - B > 60) { peau[0] += R; peau[1] += G; peau[2] += B; peau[3]++; }
    if (R < 70 && G < 60 && B < 70) { cheveux[0] += R; cheveux[1] += G; cheveux[2] += B; cheveux[3]++; }
  }
  const moy = a => a.slice(0, 3).map(v => v / a[3]);
  return { peau: moy(peau), cheveux: moy(cheveux) };
}
const [depart, ...autres] = process.argv.slice(2);
const ref = await teintes(depart);
let ok = true;
for (const f of autres) {
  const t = await teintes(f);
  const ecart = k => Math.max(...t[k].map((v, c) => Math.abs(v - ref[k][c])));
  const ep = ecart("peau"), ec = ecart("cheveux");
  const bon = ep <= TOLERE && ec <= TOLERE; ok &&= bon;
  console.log((bon ? "OK    " : "REFUS ") + f, "peau ±" + ep.toFixed(1), "cheveux ±" + ec.toFixed(1));
}
process.exit(ok ? 0 : 1);
