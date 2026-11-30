import { M, dessiner, ell, capsule } from "../kit.mjs";

const moule = dessiner("moule-batonnets", (d) => {
  d.vol("M4 13H28L25 25Q24 28 21 28H11Q8 28 7 25Z", M.bleu);
  d.vol("M5 10H27Q29 10 29 12V15Q29 17 26 17H6Q3 17 3 15V12Q3 10 5 10Z", M.verre);
  for (const x of [8.8, 16, 23.2]) {
    d.vol(ell(x, 13, 2.8, 1.9), M.bleu);
    d.vol(capsule(x, 5, x, 12.6, 1.05), M.bois);
    d.trait("M" + (x - 0.35) + " 6V10.8", "#FFE2B8", 0.4, 0.8);
  }
  d.trait("M10 19L11.5 24M16 19V25M22 19L20.5 24", "#D8F0FF", 0.65, 0.56);
});

export default { "moule-batonnets": moule };
