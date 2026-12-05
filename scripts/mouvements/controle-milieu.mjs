// Vérifie qu'une pose intermédiaire est bien à mi-chemin entre le départ et l'arrivée.
// On compare les silhouettes (personnage seul, sans l'ombre) des poses alignées :
// part = écart(départ, milieu) / (écart(départ, milieu) + écart(milieu, arrivée)).
// 0,5 = pile au milieu. Hors de 0,40 à 0,60, la transition a un trou : la pose se refait.
// usage : node controle-milieu.mjs depart.png milieu-aligne.png arrivee-aligne.png
import sharp from "sharp";

const [aF, mF, bF] = process.argv.slice(2);
const { width: W, height: H } = await sharp(aF).metadata();
async function masque(f) {
  const { data } = await sharp(f).resize(W, H, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) { const i = k * 4; const noir = data[i] < 6 && data[i + 1] < 6 && data[i + 2] < 6; m[k] = data[i + 3] > 128 && !noir ? 1 : 0; }
  return m;
}
const [A, M, B] = await Promise.all([aF, mF, bF].map(masque));
let am = 0, mb = 0;
for (let k = 0; k < W * H; k++) { am += A[k] ^ M[k]; mb += M[k] ^ B[k]; }
const part = am / (am + mb);
const bon = part >= 0.40 && part <= 0.60;
console.log((bon ? "OK    " : "REFUS ") + "milieu à " + Math.round(part * 100) + " % du chemin (attendu 40 à 60 %)");
process.exit(bon ? 0 : 1);
