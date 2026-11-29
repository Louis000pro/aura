import { M, dessiner, ell } from "../kit.mjs";

const I = {};

I["celeri-branche"] = dessiner("celeri-branche", (d) => {
  d.vol("M5 26Q12 17 18 6L21 8Q18 18 10 28Z", M.vert);
  d.vol("M10 27Q17 17 24 6L27 8Q23 20 15 30Z", M.olive);
  d.trait("M7 26L19 9M13 27L25 8", "#C9E481", .8);
  d.vol("M18 10Q14 9 15 5L19 6L20 2L23 5L26 3L27 8L24 11Z", M.vert);
});

I.focaccia = dessiner("focaccia", (d) => {
  d.vol("M2 14L19 6L30 12L29 22L12 29L3 24Z", M.beige);
  d.vol("M2 14L19 5L30 12L12 21Z", M.ambre);
  for (const [x,y] of [[9,14],[13,12],[14,17],[18,9],[20,14],[25,12]]) {
    d.vol(ell(x,y,1.35,.7), M.brun);
    d.trait(`M${x-1} ${y-.8}q1.1 -.8 2.2 0`, "#F8CA81", .5);
  }
});

I.maquereau = dessiner("maquereau", (d) => {
  d.vol("M3 15Q10 7 23 13L28 9L27 14L30 19L23 17Q10 23 4 18Z", M.acier);
  d.vol("M3 15Q10 7 23 13L28 9L26 14Q15 12 4 16Z", M.bleu);
  d.vol(ell(7,14,1.2,1.2), M.noir);
  for (const x of [11,14,17,20]) d.trait(`M${x} 11.5l1.5 2.2`, "#3F5569", .8);
});

I.orge = dessiner("orge", (d) => {
  d.vol("M3 17H29Q27 28 16 29Q5 28 3 17Z", M.ceramique);
  d.vol(ell(16,17,13,5.5), M.beige);
  for (const [x,y] of [[7,17],[11,16],[15,15],[19,16],[24,17],[9,19],[13,19],[17,20],[21,19]]) {
    d.vol(ell(x,y,2,1.05), M.kraft);
    d.trait(`M${x-1} ${y}h2`, "#D5AD70", .35);
  }
});

I.pistache = dessiner("pistache", (d) => {
  for (const [x,y] of [[2,8],[13,4],[16,15],[4,19]]) {
    d.vol(`M${x} ${y+3}q6 -6 11 -1q2 4 -4 8q-5 2 -7 -2Z`, M.olive);
    d.trait(`M${x+2} ${y+6}q4 -1 6 -3`, "#866144", .7);
  }
});

I["graines-de-courge"] = dessiner("graines-de-courge", (d) => {
  for (const [x,y] of [[2,9],[10,5],[19,8],[7,15],[17,16],[11,23]]) {
    d.vol(`M${x} ${y+5}q4 -5 10 -4q-1 5 -6 6q-3 0 -4 -2Z`, M.olive);
    d.trait(`M${x+1} ${y+5}l6 -3`, "#647C35", .55);
  }
});

export default I;
