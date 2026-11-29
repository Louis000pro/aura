import { M, dessiner } from "../kit.mjs";

const thermometre = dessiner("thermometre", (d) => {
  d.vol("M13 16L15 18L5 29L3 30L3.5 27.5Z", M.acier);
  d.vol("M11 15L22 4Q24 2 27 4L29 6Q31 8 29 10L18 21Q16 23 14 21L11 18Q10 17 11 15Z", M.fonte);
  d.vol("M15 14L23 6Q24 5 25 6L27 8Q28 9 27 10L19 18Z", M.eau);
  d.trait("M18 14L23 9M21 14L24 11", "#45677D", 0.6);
  d.vol("M14 17L15 16L17 18L16 19Z", M.rouge);
});

export default { thermometre };
