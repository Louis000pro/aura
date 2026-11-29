import { M, dessiner, ell } from "../kit.mjs";

const prune = dessiner("prune", (d) => {
  const fruit = "M5 17Q4 6 14 5Q19 4 24 9Q29 14 25 22Q21 30 12 27Q6 25 5 17Z";
  d.vol(fruit, M.vin, { lx: 0.33, ly: 0.26 });
  d.reflet(fruit, ell(11, 11, 4, 1.6, -42), 0.58, 0.52);
  d.trait("M17 6Q20 14 16 24", "#641B3C", 0.7, 0.58);
  d.trait("M16 7Q16 4 18 3", "#6C3C23", 1.1);
  d.vol("M18 5Q20 1 26 3Q23 7 18 5Z", M.vert);
});

const perles = dessiner("perles-couscous", (d) => {
  d.vol("M3 17H29L25 26Q16 31 7 26Z", M.ceramique);
  d.vol(ell(16, 17, 13, 5), M.blancFroid);
  d.vol("M5 17Q9 10 16 9Q24 9 27 17Q19 22 9 20Z", M.beige);
  const grains = [[8, 16], [11, 13], [14, 11], [17, 11], [20, 12], [23, 14],
    [11, 17], [14, 14], [17, 14], [20, 15], [25, 17], [14, 18], [17, 17], [21, 18]];
  for (const [x, y] of grains) d.vol(ell(x, y, 1.45, 1.35), M.kraft);
});

export default { prune, "perles-couscous": perles };
