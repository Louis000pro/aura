import { M, dessiner, ell } from "../kit.mjs";

const truite = dessiner("truite", (d) => {
  const peau = "M3 22Q4 13 17 9Q23 7 29 4L28 12Q23 22 12 27Q5 30 3 25Z";
  d.vol(peau, M.acier);
  const chair = "M3 21Q6 13 17 9Q24 7 29 4Q28 12 22 18Q15 23 8 26Q4 27 3 24Z";
  const rose = { hi: "#FCD3BE", mid: "#E79783", lo: "#B86157", rim: "#8E504D", rimOp: 0.5 };
  d.vol(chair, rose, { lx: 0.3, ly: 0.28 });
  const clip = d.clip(chair);
  d.brut(`<g clip-path="${clip}">`);
  for (let i = 0; i < 6; i++) {
    const x = 7 + i * 3.4;
    const y = 24 - i * 1.9;
    d.trait(`M${x - 4} ${y - 8}Q${x - 1} ${y - 4} ${x} ${y + 2}`, "#FFE6D1", 0.58, 0.86);
  }
  d.brut("</g>");
  d.reflet(chair, ell(12, 17, 6, 1.4, -30), 0.52, 0.45);
  for (const [x, y] of [[6, 27], [8, 27.2], [10, 26.8], [12, 26.1], [14, 25.2], [23, 18.4], [26, 15.5]]) {
    d.trait(`M${x} ${y}h0.45`, "#4F5763", 0.6);
  }
});

export default { truite };
