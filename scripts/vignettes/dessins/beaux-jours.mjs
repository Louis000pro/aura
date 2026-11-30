import { M, dessiner, ell } from "../kit.mjs";

const agar = dessiner("agar-agar", (d) => {
  d.vol("M4 20H28L25 26Q16 30 7 26Z", M.lilas);
  d.vol(ell(16, 20, 12, 4.4), M.ceramique);
  d.vol("M5 20Q9 18 12 13Q16 9 21 15Q24 18 27 20Q17 25 5 20Z", M.blancFroid);
  for (const [x, y] of [[11, 19], [13, 17], [16, 15], [20, 18], [24, 20], [17, 21]]) {
    d.aplat(ell(x, y, 0.6, 0.4), "#B6A88D", 0.42);
  }
  d.vol("M5 14Q2 7 6 3Q10 7 8 12Q12 7 15 7Q14 13 8 16Z", M.vin);
  d.trait("M7 15L6 7", "#F59491", 0.45, 0.7);
});

const citron = dessiner("citron-confit", (d) => {
  const bocal = "M8 8H24V11Q27 13 27 17V26Q27 29 24 29H8Q5 29 5 26V17Q5 13 8 11Z";
  d.vol(bocal, M.verre);
  d.aplat("M6 17Q16 14 26 17V26Q26 28 24 28H8Q6 28 6 26Z", "#E1BC5D", 0.5);
  for (const [x, y, angle] of [[12, 17, -30], [20, 19, 30], [13, 24, 17]]) {
    d.vol(ell(x, y, 4.2, 3.2, angle), M.moutarde);
    d.vol(ell(x - 0.1, y - 0.2, 3.2, 2.2, angle), M.jaune);
    d.reflet(bocal, ell(x - 1.15, y - 1, 1.5, 0.55, angle), 0.5, 0.2);
  }
  d.trait("M8 16V23", "#FFFFFF", 0.9, 0.7);
  d.vol("M7 5Q7 3 10 3H22Q25 3 25 5V9H7Z", M.acier);
  d.trait("M9 8H23", "#756981", 0.55, 0.7);
});

export default { "agar-agar": agar, "citron-confit": citron };
