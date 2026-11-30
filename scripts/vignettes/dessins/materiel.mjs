// Le matériel des séances (2026-11-30) : ce qu'il faut sous la main pour une séance.
// Même kit, même lumière que les vignettes des recettes ; servi dans public/materiel/.
import { M, dessiner, ell, capsule, arrondi, lisse, hasard, mix, boite } from "../kit.mjs";
import { assombrir, dans, bosses, sphere } from "../modeles.mjs";

const X = {};
const plastique = (c) => ({ hi: mix(c, "#FFFFFF", 0.55), mid: c, lo: mix(c, "#000000", 0.35), rim: mix(c, "#000000", 0.5), rimOp: 0.5 });
const violet = plastique("#8B5CF6");
const teal = plastique("#22B58A");
const corail = plastique("#F0645A");
const fonte = { hi: "#7E7896", mid: "#3A3650", lo: "#17141F", rim: "#0C0A12", rimOp: 0.6 };
const chrome = { hi: "#FFFFFF", mid: "#D6D2E2", lo: "#8E889E", rim: "#6E687E", rimOp: 0.5 };
const mousse = plastique("#2E2A3E");
const bois = M.bois;

/* ── Tapis de sol : à moitié déroulé, l'autre bout encore en rouleau ── */
X.tapis = dessiner("tapis", (d) => {
  d.vol("M2.4 20.4L16.6 13L29.6 19.6L15.4 27.4Z", assombrir(violet, 0.3), { rim: false });
  const tapis = "M2.4 19.4L16.6 12L29.6 18.6L15.4 26.4Z";
  d.vol(tapis, violet, { lx: 0.3, ly: 0.3 });
  d.trait("M4.2 19.4L16.6 13", "#D6C6FF", 0.5, 0.7);
  for (const k of [0.3, 0.55, 0.8]) d.trait(`M${2.4 + 13 * k} ${19.4 + 7 * k}L${16.6 + 13 * k} ${12 + 6.6 * k}`, "#A88AF8", 0.35, 0.5);
  const rouleau = capsule(13.4, 9.4, 26.6, 16.2, 4.2);
  d.vol(rouleau, violet, { lx: 0.3, ly: 0.25 });
  d.vol(ell(13.4, 9.4, 2.2, 4.2, 27), assombrir(violet, 0.15), { rim: false });
  for (const k of [3.4, 2.4, 1.4]) d.trait(ell(13.4, 9.4, k * 0.52, k, 27), "#C8B4FF", 0.4, 0.8);
  d.filet("M15 6.6L26.4 12.6", "#FFFFFF", 0.8, 0.6, 0.35);
});

/* ── Haltères : une paire, têtes hexagonales noires, poignée chromée moletée ── */
X.halteres = dessiner("halteres", (d) => {
  const haltere = (x1, y1, x2, y2, t) => {
    const a = Math.atan2(y2 - y1, x2 - x1), deg = (a * 180) / Math.PI;
    d.vol(capsule(x1, y1, x2, y2, 1.3), assombrir(chrome, t), { lx: 0.3, ly: 0.3 });
    dans(d, capsule(x1, y1, x2, y2, 1.3), () => { for (let k = 0.3; k < 0.72; k += 0.06) { const x = x1 + (x2 - x1) * k, y = y1 + (y2 - y1) * k; d.trait(`M${x - Math.sin(a) * 1.4} ${y + Math.cos(a) * 1.4}l${Math.sin(a) * 2.8} ${-Math.cos(a) * 2.8}`, "#8E889E", 0.3, 0.6); } });
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      const hex = [];
      for (let i = 0; i < 6; i++) { const b = (i / 6) * Math.PI * 2 + Math.PI / 6; hex.push([x + Math.cos(b) * 2.6, y + Math.sin(b) * 4.4]); }
      const pts = hex.map(([px, py]) => { const dx = px - x, dy = py - y; return [x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a)]; });
      d.vol(arrondi(pts, 0.8), assombrir(fonte, t), { lx: 0.3, ly: 0.25 });
      d.trait(`M${pts[4][0]} ${pts[4][1]}L${pts[5][0]} ${pts[5][1]}`, "#9C96B4", 0.5, 0.8);
    }
    void deg;
  };
  haltere(6.4, 9.4, 22.4, 4.4, 0.12);
  haltere(9.6, 25, 25.6, 20, 0);
});

/* ── Kettlebell : la boule de fonte, l'anse, la base plate ── */
X.kettlebell = dessiner("kettlebell", (d) => {
  const anse = `M9.6 13.6C8.6 9 9.4 3.4 16 3.4C22.6 3.4 23.4 9 22.4 13.6H19.4C20 10.4 19.8 6.6 16 6.6C12.2 6.6 12 10.4 12.6 13.6Z`;
  d.vol(anse, fonte, { lx: 0.3, ly: 0.25 });
  d.trait("M11 12C10.6 8.6 11.6 5 16 5", "#9C96B4", 0.5, 0.7);
  const corps = "M16 10.6C23.4 10.6 28.4 15.6 28.4 21.4C28.4 24.6 27 27 25.4 28.6H6.6C5 27 3.6 24.6 3.6 21.4C3.6 15.6 8.6 10.6 16 10.6Z";
  d.vol(corps, fonte, { lx: 0.3, ly: 0.25 });
  d.reflet(corps, ell(10.6, 16, 3, 1.8, -30), 0.4, 0.6);
  d.vol(arrondi([[11.6, 18.6], [20.4, 18.6], [20.4, 23], [11.6, 23]], 1.2), teal, { rim: false, lx: 0.3, ly: 0.3 });
  d.trait("M13.4 20.8H18.6", "#FFFFFF", 0.8, 0.85);
  d.vol(ell(16, 28.8, 9.4, 1.4), assombrir(fonte, 0.3), { rim: false });
});

/* ── Barre et disques : la barre olympique, deux disques de chaque côté ── */
X.barre = dessiner("barre", (d) => {
  d.vol(capsule(1.6, 24.6, 30.4, 7.4, 0.9), chrome, { lx: 0.3, ly: 0.3 });
  const disque = (cx, cy, rx, ry, couleur, t) => {
    d.vol(ell(cx + 0.9, cy + 0.5, rx, ry, -31), assombrir(fonte, 0.3), { rim: false });
    d.vol(ell(cx, cy, rx, ry, -31), assombrir(fonte, t), { lx: 0.3, ly: 0.28 });
    d.trait(ell(cx, cy, rx * 0.86, ry * 0.86, -31), couleur, 0.9, 0.95);
    d.vol(ell(cx, cy, rx * 0.26, ry * 0.26, -31), chrome, { rim: false });
  };
  for (const [cx, cy, s, c, t] of [[5.6, 22.2, 0.8, "#22B58A", 0.12], [7.8, 20.9, 1, "#8B5CF6", 0]]) disque(cx, cy, 3.4 * s, 6.8 * s, c, t);
  d.vol(capsule(9.8, 19.7, 22.2, 12.3, 0.8), chrome, { lx: 0.3, ly: 0.3 });
  for (const [cx, cy, s, c, t] of [[24.2, 11.1, 1, "#8B5CF6", 0], [26.4, 9.8, 0.8, "#22B58A", 0.05]]) disque(cx, cy, 3.4 * s, 6.8 * s, c, t);
  d.vol(capsule(28.4, 8.6, 30.6, 7.3, 1.1), chrome, { rim: false });
});

/* ── Banc de musculation : coussin matelassé, pieds d'acier en T ── */
X.banc = dessiner("banc", (d) => {
  const b = boite(11.4, 20.4, 17.6, 6, 3.2, 1.4);
  const { B0, B1, B2 } = b.sommets;
  for (const [x, y, t] of [[B2[0] + 1.4, B2[1] + 0.2, 0.2], [B1[0] - 1.6, B1[1] + 0.6, 0.15], [B0[0] + 0.4, B0[1] - 0.6, 0]]) {
    d.vol(capsule(x, y, x, y + 7.4, 0.95), assombrir(chrome, t), { rim: false, lx: 0.3, ly: 0.3 });
    d.vol(capsule(x - 2.6, y + 8.9, x + 2.6, y + 5.9, 0.8), assombrir(fonte, t), { rim: false });
  }
  d.vol(b.gauche, assombrir(mousse, 0.1), { rim: false });
  d.vol(b.droite, assombrir(mousse, 0.02), { rim: false });
  d.vol(b.dessus, plastique("#4A4560"), { rim: false, lx: 0.35, ly: 0.35 });
  const { T0, T1, T2, T3 } = b.sommets;
  d.trait(`M${(T0[0] + T2[0]) / 2} ${(T0[1] + T2[1]) / 2}L${(T1[0] + T3[0]) / 2} ${(T1[1] + T3[1]) / 2}`, "#8B5CF6", 0.8, 0.95);
  d.trait(`M${T2[0] + 0.6} ${T2[1] + 0.3}L${T3[0] - 0.4} ${T3[1] + 0.2}`, "#8C86A2", 0.45, 0.8);
});

/* ── Chaise : une chaise de bois, de trois quarts ── */
X.chaise = dessiner("chaise", (d) => {
  for (const [x1, y1, x2, y2, t] of [[9.6, 18.4, 9.2, 28.6, 0.2], [22.4, 17.6, 22.8, 27.6, 0.2], [6.4, 21, 6, 30, 0], [19.4, 21, 19.8, 30.4, 0]]) d.vol(capsule(x1, y1, x2, y2, 0.9), assombrir(bois, t), { rim: false, lx: 0.3, ly: 0.3 });
  for (const [x1, y1, x2, y2] of [[9.4, 3.4, 9.6, 18], [22.4, 2.4, 22.4, 17.6]]) d.vol(capsule(x1, y1, x2, y2, 1), M.boisFonce, { rim: false, lx: 0.3, ly: 0.3 });
  d.vol(arrondi([[9, 3.6], [22.8, 2.6], [22.8, 8.4], [9, 9.4]], 1.2), bois, { lx: 0.3, ly: 0.3 });
  d.trait("M10 5L21.8 4.2", "#FFE1B5", 0.5, 0.7);
  d.vol("M5.4 21.4L18.6 21.6L23.6 17.6L10.4 17.4Z", assombrir(bois, 0.25), { rim: false });
  d.vol("M5.4 20.6L18.6 20.8L23.6 16.8L10.4 16.6Z", bois, { lx: 0.35, ly: 0.3 });
  d.vol("M5.4 20.6L18.6 20.8L18.6 22L5.4 21.8Z", M.boisFonce, { rim: false });
});

/* ── Barre de traction : dans l'encadrement d'une porte, poignées gainées ── */
X["barre-traction"] = dessiner("barretraction", (d) => {
  d.vol("M3.4 2.4H28.6V30H25.6V5.6H6.4V30H3.4Z", bois, { lx: 0.3, ly: 0.25 });
  d.trait("M6.4 5.6H25.6V30M6.4 5.6V30", "#8C4C1E", 0.5, 0.6);
  d.filet("M4.4 4V29", "#FFFFFF", 0.6, 0.5, 0.25);
  for (const x of [7.6, 24.4]) d.vol(arrondi([[x - 1.6, 9.6], [x + 1.6, 9.6], [x + 1.6, 15.6], [x - 1.6, 15.6]], 0.8), fonte, { lx: 0.3, ly: 0.3 });
  d.vol(capsule(6.6, 12.6, 25.4, 12.6, 1.3), chrome, { lx: 0.3, ly: 0.25 });
  for (const [x1, x2] of [[9.6, 14], [18, 22.4]]) d.vol(capsule(x1, 12.6, x2, 12.6, 2.1), mousse, { lx: 0.3, ly: 0.25 });
  d.filet("M10.4 11.4H13.2M18.8 11.4H21.6", "#9C96B4", 0.6, 0.8, 0.2);
});

/* ── Barres parallèles : deux barres de dips sur leurs pieds ── */
X["barres-paralleles"] = dessiner("paralleles", (d) => {
  const barre = (x1, y1, x2, y2, t) => {
    for (const [x, y] of [[x1 + 2, y1], [x2 - 2, y2]]) { d.vol(capsule(x, y, x, y + 13, 0.9), assombrir(fonte, t), { rim: false, lx: 0.3, ly: 0.3 }); d.vol(capsule(x - 2.6, y + 13, x + 2.6, y + 13, 0.8), assombrir(fonte, t), { rim: false }); }
    d.vol(capsule(x1, y1, x2, y2, 1.3), assombrir(chrome, t), { lx: 0.3, ly: 0.25 });
    d.vol(capsule(x1 + (x2 - x1) * 0.3, y1 + (y2 - y1) * 0.3, x1 + (x2 - x1) * 0.7, y1 + (y2 - y1) * 0.7, 1.6), assombrir(mousse, t), { lx: 0.3, ly: 0.25 });
  };
  barre(9.4, 5, 28.4, 11, 0.2);
  barre(3.6, 12, 22.6, 18, 0);
});

/* ── Corde à sauter : deux poignées, la corde qui fait une boucle ── */
X.corde = dessiner("corde", (d) => {
  d.trait("M8.4 9.4C4 16 3.4 26.6 14 28.4C23 29.8 28.6 22 25.6 12", "#2E2A3E", 1.4);
  d.trait("M8.4 9.4C4 16 3.4 26.6 14 28.4C23 29.8 28.6 22 25.6 12", "#8C86A2", 0.5, 0.7);
  for (const [x1, y1, x2, y2] of [[8.4, 9.4, 10.6, 2.4], [25.6, 12, 21.4, 5.6]]) {
    d.vol(capsule(x1, y1, x2, y2, 1.6, 1.9), teal, { lx: 0.3, ly: 0.25 });
    d.vol(ell(x1, y1, 1.4, 0.9, (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 90), chrome, { rim: false });
    d.filet(`M${x1 - 0.6} ${y1 - 1.4}L${x2 - 0.6} ${y2 + 1.4}`, "#FFFFFF", 0.5, 0.6, 0.2);
  }
});

/* ── Caisse de pliométrie : boîte de bois, deux poignées découpées ── */
X.box = dessiner("box", (d) => {
  const b = boite(15, 30, 13.6, 11.6, 13.4, 1.4);
  d.vol(b.gauche, assombrir(bois, 0.12), { rim: false, lx: 0.2 });
  d.vol(b.droite, bois, { rim: false, lx: 0.2 });
  d.vol(b.dessus, { hi: "#FFE6C0", mid: "#F2C78A", lo: "#C99254" }, { rim: false, lx: 0.35, ly: 0.35 });
  const { B0, B1, B2, T0, T1, T2 } = b.sommets;
  const centre = (A, B, C, D) => [(A[0] + B[0] + C[0] + D[0]) / 4, (A[1] + B[1] + C[1] + D[1]) / 4];
  const [gx, gy] = centre(B0, T0, T2, B2), [dx, dy] = centre(B0, B1, T1, T0);
  d.vol(ell(gx, gy - 3, 2.6, 1, 30), M.boisFonce, { rim: false });
  d.vol(ell(dx, dy - 3, 2.6, 1, -30), M.boisFonce, { rim: false });
  for (const face of [b.gauche, b.droite]) dans(d, face, () => { for (let k = 0; k < 5; k++) d.trait(`M0 ${17 + k * 3}L32 ${12 + k * 3 + (face === b.gauche ? 9 : -9)}`, "#A8642B", 0.35, 0.4); });
  d.trait(`M${T0[0]} ${T0[1]}L${T1[0]} ${T1[1]}`, "#FFF0D6", 0.5, 0.8);
  d.trait(`M${T0[0]} ${T0[1]}L${T2[0]} ${T2[1]}`, "#FFF0D6", 0.5, 0.8);
});

/* ── Poulie : le portique, la poulie en haut, le câble et sa poignée, la pile de poids ── */
X.poulie = dessiner("poulie", (d) => {
  d.vol(arrondi([[4, 2], [8, 2], [8, 30], [4, 30]], 1), fonte, { lx: 0.3, ly: 0.3 });
  d.vol(arrondi([[4, 2], [24, 2], [24, 5.4], [4, 5.4]], 1), fonte, { lx: 0.3, ly: 0.3 });
  d.vol(arrondi([[2.6, 27.6], [14.4, 27.6], [14.4, 30], [2.6, 30]], 1), fonte, { rim: false });
  for (let k = 0; k < 7; k++) d.vol(arrondi([[9.4, 15.6 + k * 1.8], [13.6, 15.6 + k * 1.8], [13.6, 17.1 + k * 1.8], [9.4, 17.1 + k * 1.8]], 0.4), k < 2 ? violet : chrome, { rim: false, lx: 0.3, ly: 0.3 });
  d.trait("M11.5 6.4V15.6", "#2E2A3E", 0.6);
  d.vol(ell(21.6, 7.2, 2.4, 2.4), chrome, { lx: 0.3, ly: 0.3 });
  d.vol(ell(21.6, 7.2, 0.8, 0.8), fonte, { rim: false });
  d.trait("M23.8 7.4L25.6 20", "#2E2A3E", 0.7);
  d.trait("M11.5 6.2Q16 4.2 21.6 4.8", "#2E2A3E", 0.6);
  d.vol(capsule(21.8, 21.4, 29.4, 19.6, 1.2), mousse, { lx: 0.3, ly: 0.3 });
  d.trait("M25.6 20L22 21.2M25.6 20L29 19.6", "#8C86A2", 0.5);
});

/* ── Machine guidée : siège, dossier, levier, pile de poids ── */
X.machine = dessiner("machine", (d) => {
  d.vol(arrondi([[19.6, 2.4], [24.4, 2.4], [24.4, 29.6], [19.6, 29.6]], 1), fonte, { lx: 0.3, ly: 0.3 });
  for (let k = 0; k < 8; k++) d.vol(arrondi([[20.6, 9 + k * 2.1], [27.6, 9 + k * 2.1], [27.6, 10.7 + k * 2.1], [20.6, 10.7 + k * 2.1]], 0.4), k === 3 ? violet : chrome, { rim: false, lx: 0.3, ly: 0.3 });
  d.vol(arrondi([[26.6, 2.4], [29.4, 2.4], [29.4, 29.6], [26.6, 29.6]], 1), fonte, { rim: false });
  d.vol(arrondi([[2.6, 27.6], [29.4, 27.6], [29.4, 30], [2.6, 30]], 1), fonte, { rim: false });
  d.vol(capsule(8, 27.4, 9, 20.6, 1), chrome, { rim: false });
  d.vol(arrondi([[3, 18.6], [17.4, 18.6], [17.4, 21.6], [3, 21.6]], 1.4), mousse, { lx: 0.3, ly: 0.3 });
  d.vol(arrondi([[14.4, 8], [17.6, 7.6], [18.4, 19], [15.4, 19.4]], 1.4), mousse, { lx: 0.3, ly: 0.3 });
  d.vol(capsule(19, 6.4, 6, 10.4, 0.8), chrome, { rim: false });
  d.vol(capsule(6, 10.4, 6, 14.4, 1.4), mousse, { rim: false });
  d.trait("M4 19.4H16.4", "#8B5CF6", 0.6, 0.9);
});

/* ── Rameur : le rail, le siège, la roue d'inertie, la poignée ── */
X.rameur = dessiner("rameur", (d) => {
  d.vol(capsule(4, 24.6, 28, 20.6, 0.9), fonte, { rim: false });
  d.vol(capsule(2.6, 26.6, 2.6, 23.4, 0.9), fonte, { rim: false });
  d.vol(capsule(28.6, 22.4, 28.6, 26.6, 0.9), fonte, { rim: false });
  d.vol(capsule(8, 22.4, 24.6, 19.6, 1.2), chrome, { lx: 0.3, ly: 0.3 });
  d.vol(arrondi([[13, 17.6], [19.4, 16.6], [19.6, 19.2], [13.2, 20.2]], 1.4), mousse, { lx: 0.3, ly: 0.3 });
  d.vol(ell(7.4, 18, 5.6, 5.6), fonte, { lx: 0.3, ly: 0.28 });
  d.vol(ell(7.4, 18, 4, 4), plastique("#3E3A52"), { rim: false, lx: 0.4, ly: 0.35 });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; d.trait(`M7.4 18L${7.4 + Math.cos(a) * 3.6} ${18 + Math.sin(a) * 3.6}`, "#8C86A2", 0.4, 0.7); }
  d.vol(ell(7.4, 18, 1.1, 1.1), teal, { rim: false });
  d.vol(capsule(12.4, 9.4, 13, 17, 0.6), fonte, { rim: false });
  d.vol(arrondi([[10.6, 6], [16, 6.4], [15.6, 10], [10.2, 9.6]], 1), plastique("#141220"), { rim: false });
  d.aplat(arrondi([[11.4, 7], [15, 7.2], [14.8, 9], [11.2, 8.8]], 0.5), "#2BD4A0", 0.8);
  d.trait("M9.6 15.4L22 13.4", "#2E2A3E", 0.5);
  d.vol(capsule(21, 11.6, 23.4, 15.6, 0.8), teal, { rim: false });
  for (const x of [16.6, 22.6]) d.vol(arrondi([[x - 1.4, 18.6], [x + 1.4, 18.2], [x + 1.6, 20], [x - 1.2, 20.4]], 0.6), plastique("#3E3A52"), { rim: false });
});

/* ── Tapis de course : la bande, les montants, la console ── */
X["tapis-course"] = dessiner("tapiscourse", (d) => {
  d.vol("M2.6 25.4L22 18.4L29.4 21.6L10 28.6Z", assombrir(fonte, 0.2), { rim: false });
  d.vol("M2.6 24.4L22 17.4L29.4 20.6L10 27.6Z", plastique("#3E3A52"), { lx: 0.3, ly: 0.3 });
  d.vol("M5 24.2L21.6 18.2L26.8 20.4L10.2 26.4Z", fonte, { rim: false, lx: 0.4, ly: 0.4 });
  for (let k = 1; k < 6; k++) d.trait(`M${5 + k * 2.77} ${24.2 - k * 1}L${10.2 + k * 2.77} ${26.4 - k * 1}`, "#5E5878", 0.35, 0.7);
  for (const [x, y] of [[20.6, 18.2], [26, 20.4]]) d.vol(capsule(x, y, x - 1.4, y - 12, 0.9), chrome, { rim: false, lx: 0.3, ly: 0.3 });
  d.vol(capsule(19.4, 7, 25, 9.4, 0.8), chrome, { rim: false });
  d.vol(arrondi([[17.6, 2.6], [27.6, 5.4], [27, 10.4], [17, 7.6]], 1.4), plastique("#141220"), { lx: 0.3, ly: 0.3 });
  d.aplat(arrondi([[19, 4.4], [25.6, 6.2], [25.2, 8.4], [18.6, 6.6]], 0.6), "#2BD4A0", 0.8);
  d.trait("M20.4 5.6L24.4 6.8", "#FFFFFF", 0.4, 0.8);
});

/* ── Vélo d'appartement : selle, guidon, roue d'inertie, pédales ── */
X.velo = dessiner("velo", (d) => {
  d.vol(capsule(5, 29, 13, 29, 1), fonte, { rim: false });
  d.vol(capsule(19, 29, 28, 29, 1), fonte, { rim: false });
  d.vol(capsule(9, 28.6, 13.6, 12, 1.3), plastique("#3E3A52"), { lx: 0.3, ly: 0.3 });
  d.vol(capsule(13.6, 21, 24, 28.6, 1.3), plastique("#3E3A52"), { lx: 0.3, ly: 0.3 });
  d.vol(capsule(21.4, 26, 24.6, 9.4, 1.2), plastique("#3E3A52"), { lx: 0.3, ly: 0.3 });
  const roue = ell(22.6, 22.6, 5.4, 5.4);
  d.vol(roue, violet, { lx: 0.3, ly: 0.28 });
  d.vol(ell(22.6, 22.6, 3.4, 3.4), plastique("#6E4AD8"), { rim: false, lx: 0.4, ly: 0.35 });
  d.vol(ell(22.6, 22.6, 1, 1), chrome, { rim: false });
  d.vol(capsule(13.6, 12, 12.6, 8, 0.8), chrome, { rim: false });
  d.vol("M7.4 7.4C7.4 6 9 5.4 12 5.4C15.6 5.4 17.4 6.2 17.4 7.4C17.4 8.6 15 9 12 9C9 9 7.4 8.6 7.4 7.4Z", mousse, { lx: 0.3, ly: 0.3 });
  d.vol(capsule(24.6, 9.4, 28.6, 6.4, 0.9), chrome, { rim: false });
  d.vol(capsule(27.4, 7, 29.6, 4, 1), mousse, { rim: false });
  d.vol(ell(15.6, 22.4, 1.6, 1.6), chrome, { rim: false });
  d.vol(capsule(15.6, 22.4, 12.6, 25.6, 0.6), chrome, { rim: false });
  d.vol(capsule(11, 25.6, 14, 25.6, 0.8), mousse, { rim: false });
});

/* ── Élastique de résistance : une bande en boucle, enroulée ── */
X.elastique = dessiner("elastique", (d) => {
  const bande = (cx, cy, rx, ry, deg, m) => {
    const anneau = `${ell(cx, cy, rx, ry, deg)}${ell(cx, cy, rx - 2.4, ry - 1.8, deg)}`;
    d.path(anneau, d.rad([[0, m.hi], [0.5, m.mid], [1, m.lo]], { cx: 0.3, cy: 0.25, r: 1 }), ' fill-rule="evenodd"');
    d.trait(ell(cx, cy, rx - 1.2, ry - 0.9, deg), "#FFFFFF", 0.35, 0.35);
  };
  bande(18.6, 13, 11, 8.4, 20, violet);
  bande(13.4, 19.6, 11, 8.4, -14, teal);
  bande(16.6, 23.6, 9.4, 5.6, 6, corail);
});

/* ── Ballon de gym : la grosse balle violette, brillante ── */
X["swiss-ball"] = dessiner("swissball", (d) => {
  d.halo(ell(16, 29, 10, 1.6), "#2E2A3E", 0.3, 0.8);
  const b = sphere(d, 16, 16, 13, violet, { brillance: 0.5 });
  dans(d, b, () => { d.trait("M3 16Q16 22 29 16", "#6E4AD8", 0.6, 0.6); d.trait("M16 3Q10 16 16 29", "#6E4AD8", 0.5, 0.4); });
  d.reflet(b, ell(10, 9, 4.4, 2.6, -35), 0.55, 0.8);
});

/* ── Médecine-ball : la balle lestée, sa surface granuleuse, ses coutures ── */
X["medecine-ball"] = dessiner("medecineball", (d) => {
  d.halo(ell(16, 28.6, 10, 1.6), "#2E2A3E", 0.3, 0.8);
  const b = ell(16, 16, 12.6, 12.6);
  d.vol(b, fonte, { lx: 0.3, ly: 0.28 });
  const r = hasard(5);
  dans(d, b, () => {
    for (let i = 0; i < 70; i++) d.aplat(ell(3.4 + r() * 25, 3.4 + r() * 25, 0.35, 0.3), r() > 0.5 ? "#6E6886" : "#0C0A12", 0.6);
    d.path("M3.4 13.6Q16 9.4 28.6 13.6V18.4Q16 14.2 3.4 18.4Z", "#F5B120");
    d.trait("M3.4 13.6Q16 9.4 28.6 13.6M3.4 18.4Q16 14.2 28.6 18.4", "#B8780A", 0.5, 0.8);
    d.trait("M16 3.4Q11 16 16 28.6", "#0C0A12", 0.6, 0.8);
  });
  d.reflet(b, ell(10.6, 9, 3.4, 1.8, -35), 0.45, 0.6);
});

/* ── Rouleau de massage : le cylindre de mousse à picots ── */
X["rouleau-massage"] = dessiner("rouleaumassage", (d) => {
  const cyl = capsule(6, 22.6, 24.6, 10, 6.4);
  d.vol(cyl, teal, { lx: 0.3, ly: 0.25 });
  const r = hasard(3);
  dans(d, cyl, () => { for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9; const x = 6 + 18.6 * t, y = 22.6 - 12.6 * t; for (const u of [-0.7, 0, 0.7]) d.vol(arrondi([[x - 0.9 + u * 4.4, y - 0.9 + u * 6], [x + 0.9 + u * 4.4, y - 1.4 + u * 6], [x + 1.2 + u * 4.4, y + 0.6 + u * 6], [x - 0.6 + u * 4.4, y + 1 + u * 6]], 0.4), assombrir(teal, 0.2 + r() * 0.05), { rim: false }); } });
  d.vol(ell(6, 22.6, 3.4, 6.4, -34), assombrir(teal, 0.25), { rim: false });
  d.vol(ell(6, 22.6, 1.6, 3, -34), fonte, { rim: false });
  d.filet("M9 18.6L25 8", "#FFFFFF", 0.8, 0.5, 0.35);
});

/* ── Step : la marche d'aérobic, ses deux pieds réglables ── */
X.step = dessiner("step", (d) => {
  for (const [x, y] of [[6.4, 22.6], [24.6, 15.4]]) { const b = boite(x, y + 4, 4, 9, 3.4, 0.8); d.vol(b.gauche, assombrir(mousse, 0.15), { rim: false }); d.vol(b.droite, mousse, { rim: false }); d.vol(b.dessus, plastique("#4A4560"), { rim: false }); }
  const b = boite(10, 24.4, 19.6, 9.6, 2.6, 1.2);
  d.vol(b.gauche, assombrir(violet, 0.2), { rim: false });
  d.vol(b.droite, assombrir(violet, 0.1), { rim: false });
  d.vol(b.dessus, plastique("#3E3A52"), { rim: false, lx: 0.35, ly: 0.35 });
  const { T0, T1, T2, T3 } = b.sommets;
  dans(d, b.dessus, () => { for (let k = 1; k < 8; k++) { const u = k / 8; d.trait(`M${T0[0] + (T1[0] - T0[0]) * u} ${T0[1] + (T1[1] - T0[1]) * u}L${T2[0] + (T3[0] - T2[0]) * u} ${T2[1] + (T3[1] - T2[1]) * u}`, "#5E5878", 0.4, 0.8); } });
});

/* ── Roue abdominale : la roue et ses deux poignées ── */
X["roue-abdos"] = dessiner("roueabdos", (d) => {
  d.vol(capsule(2.6, 16, 29.4, 16, 1), chrome, { lx: 0.3, ly: 0.3 });
  for (const [x1, x2] of [[2.4, 9], [23, 29.6]]) d.vol(capsule(x1, 16, x2, 16, 2.2), mousse, { lx: 0.3, ly: 0.25 });
  const roue = ell(16, 16, 6, 11);
  d.vol(roue, plastique("#141220"), { lx: 0.3, ly: 0.3 });
  d.vol(ell(16, 16, 4.4, 8.8), violet, { rim: false, lx: 0.35, ly: 0.3 });
  d.vol(ell(16, 16, 2, 3.6), chrome, { rim: false });
  d.reflet(roue, ell(14, 9.6, 1, 3, 0), 0.5, 0.5);
});

/* ── Anneaux de gym : deux anneaux de bois sur leurs sangles ── */
X.anneaux = dessiner("anneaux", (d) => {
  for (const [x, t] of [[9.6, 0], [22.4, 0.1]]) {
    d.vol(arrondi([[x - 1.2, 0], [x + 1.2, 0], [x + 1.2, 14], [x - 1.2, 14]], 0.4), assombrir(teal, t), { rim: false, lx: 0.3, ly: 0.3 });
    d.vol(arrondi([[x - 1.8, 8.4], [x + 1.8, 8.4], [x + 1.8, 11], [x - 1.8, 11]], 0.6), assombrir(chrome, t), { rim: false });
    const anneau = `${ell(x, 21, 6.6, 7.6)}${ell(x, 21, 4.4, 5.4)}`;
    d.path(anneau, d.rad([[0, bois.hi], [0.5, bois.mid], [1, bois.lo]], { cx: 0.3, cy: 0.25, r: 1 }), ' fill-rule="evenodd"');
    d.trait(ell(x, 21, 5.5, 6.5), "#FFE1B5", 0.4, 0.5);
    d.vol(arrondi([[x - 1.4, 12], [x + 1.4, 12], [x + 1.4, 15.6], [x - 1.4, 15.6]], 0.5), assombrir(teal, t), { rim: false });
  }
});

/* ── Sangles de suspension : deux sangles depuis un point d'ancrage, poignées ── */
X.sangles = dessiner("sangles", (d) => {
  d.vol(ell(16, 3, 2.6, 2.6), fonte, { lx: 0.3, ly: 0.3 });
  d.vol(ell(16, 3, 1.2, 1.2), chrome, { rim: false });
  for (const [x2, t] of [[8, 0], [24, 0.08]]) {
    d.trait(`M16 4.6L${x2} 21`, "#141220", 2);
    d.trait(`M16 4.6L${x2} 21`, "#F5B120", 0.6, 0.9, ' stroke-dasharray="1.6 1.4"');
    d.vol(arrondi([[x2 - 1.6, 12 + (x2 > 16 ? 1 : 0)], [x2 + 1.6, 12], [x2 + 1.6, 15], [x2 - 1.6, 15]], 0.5), assombrir(chrome, t), { rim: false });
    d.trait(`M${x2} 21L${x2 - 3} 25M${x2} 21L${x2 + 3} 25`, "#141220", 1);
    d.vol(capsule(x2 - 3.6, 25.6, x2 + 3.6, 25.6, 1.6), assombrir(mousse, t), { lx: 0.3, ly: 0.25 });
  }
});

/* ── Poids de chevilles : deux bracelets lestés refermés, la bande de scratch ── */
X["poids-chevilles"] = dessiner("poidschevilles", (d) => {
  const bracelet = (cx, cy, m, t) => {
    const mm = t ? assombrir(m, t) : m;
    d.path(`${ell(cx, cy + 1.4, 10.6, 5.8)}${ell(cx, cy + 0.8, 6.6, 2.8)}`, mix(mm.lo, "#000000", 0.3), ' fill-rule="evenodd"');
    d.vol(ell(cx, cy - 0.2, 6.6, 2.8), assombrir(mm, 0.45), { rim: false, lx: 0.5, ly: 0.8 });
    const anneau = `${ell(cx, cy, 10.6, 5.8)}${ell(cx, cy - 0.6, 6.6, 2.8)}`;
    d.path(anneau, d.rad([[0, mm.hi], [0.5, mm.mid], [1, mm.lo]], { cx: 0.3, cy: 0.25, r: 1 }), ' fill-rule="evenodd"');
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; d.trait(`M${cx + Math.cos(a) * 6.8} ${cy - 0.6 + Math.sin(a) * 3}L${cx + Math.cos(a) * 10.4} ${cy + Math.sin(a) * 5.6}`, mix(mm.lo, "#000000", 0.2), 0.5, 0.6); }
    d.vol(arrondi([[cx + 4.6, cy + 2.6], [cx + 10.4, cy + 0.8], [cx + 10.6, cy + 3.4], [cx + 5, cy + 5.6]], 1), fonte, { rim: false });
    d.trait(`M${cx - 8} ${cy - 2.6}Q${cx} ${cy - 6.6} ${cx + 8} ${cy - 2.6}`, "#FFFFFF", 0.5, 0.5);
  };
  bracelet(15.4, 10.6, violet, 0.12);
  bracelet(16.6, 21.6, teal, 0);
});

/* ── Vélo elliptique : les deux rails, les poignées, la console ── */
X.elliptique = dessiner("elliptique", (d) => {
  d.vol(capsule(3, 28.6, 28, 28.6, 1), fonte, { rim: false });
  d.vol(capsule(22.4, 28, 23, 9.6, 1.4), plastique("#3E3A52"), { lx: 0.3, ly: 0.3 });
  d.vol(arrondi([[19.4, 4.4], [27, 5.6], [26.4, 9.4], [18.8, 8.2]], 1.2), plastique("#141220"), { lx: 0.3, ly: 0.3 });
  d.aplat(arrondi([[20.6, 5.6], [25.4, 6.4], [25, 8.2], [20.2, 7.4]], 0.5), "#2BD4A0", 0.8);
  for (const [x1, y1, x2, y2, c] of [[22.4, 14, 10.6, 26, violet], [22.6, 14.6, 14.6, 25, teal]]) { d.vol(capsule(x1, y1, x2, y2, 0.8), chrome, { rim: false }); d.vol(arrondi([[x2 - 4, y2 - 0.6], [x2 + 2.6, y2 - 1.2], [x2 + 2.8, y2 + 0.8], [x2 - 3.8, y2 + 1.4]], 0.6), c, { rim: false }); }
  for (const [x, t] of [[15.6, 0.1], [18, 0]]) d.vol(capsule(x, 3, 21.6, 15, 0.8), assombrir(chrome, t), { rim: false });
  for (const [x, t] of [[15.6, 0.1], [18, 0]]) d.vol(capsule(x - 0.4, 2, x + 0.4, 6, 1.1), assombrir(mousse, t), { rim: false });
  d.vol(ell(23, 22.6, 3.6, 3.6), violet, { lx: 0.3, ly: 0.3 });
  d.vol(ell(23, 22.6, 1.1, 1.1), chrome, { rim: false });
});

export default X;
