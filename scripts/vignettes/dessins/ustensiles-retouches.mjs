// Retouches du 2026-11-30 : les ustensiles des derniers lots redessinés.
import { M, dessiner, ell, capsule, lisse, mix } from "../kit.mjs";

const U = {};

/* ── Rouleau à pâtisserie : cylindre de bois veiné, deux poignées tournées ── */
U.rouleau = dessiner("rouleau", (d) => {
  const ax = [[9.2, 22.8], [22.8, 9.2]];
  const poignee = (x1, y1, x2, y2) => {
    d.vol(capsule(x1, y1, x2, y2, 1.25, 1.55), M.boisFonce, { lx: 0.3, ly: 0.25 });
    d.vol(ell(x1, y1, 1.75, 1.75), M.boisFonce, { lx: 0.3, ly: 0.25 });
    d.aplat(ell(x1 - 0.5, y1 - 0.55, 0.55, 0.4, -45), "#FFFFFF", 0.45);
  };
  poignee(2.8, 29.2, 8.4, 23.6);
  poignee(29.2, 2.8, 23.6, 8.4);
  const corps = capsule(ax[0][0], ax[0][1], ax[1][0], ax[1][1], 4.3);
  d.vol(corps, M.bois, { lx: 0.3, ly: 0.22 });
  const cl = d.clip(corps);
  d.brut(`<g clip-path="${cl}">`);
  for (const [k, op, a, b] of [[1.4, 0.45, 0.1, 0.55], [2.6, 0.4, 0.4, 0.95], [-1.2, 0.3, 0.3, 0.8], [3.4, 0.35, 0.05, 0.4]]) {
    const x0 = 6.4 + 19.2 * a + k * 0.7, y0 = 25.6 - 19.2 * a + k * 0.7, x1 = 6.4 + 19.2 * b + k * 0.7, y1 = 25.6 - 19.2 * b + k * 0.7;
    d.trait(`M${x0} ${y0}Q${(x0 + x1) / 2 + 0.5} ${(y0 + y1) / 2 + 0.5} ${x1} ${y1}`, "#B26A2E", 0.45, op);
  }
  d.brut("</g>");
  d.filet("M8.6 20.2L20.2 8.6", "#FFFFFF", 1.1, 0.75, 0.45);
});

/* ── Emporte-pièce étoile : un ruban d’acier qui a de l’épaisseur, bord roulé brillant ── */
U["emporte-piece"] = dessiner("emportepiece", (d) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 6.4 : 13.4;
    pts.push([16 + r * Math.cos(a), 15 + r * Math.sin(a) * 0.86]);
  }
  const etoile = (dy) => "M" + pts.map(([x, y]) => `${x.toFixed(2)} ${(y + dy).toFixed(2)}`).join("L") + "Z";
  // ombre portée douce
  d.brut(`<path d="${etoile(4.8)}" stroke="#3E3650" stroke-opacity="0.22" stroke-width="2.4" stroke-linejoin="round" fill="none" filter="${d.flou(0.8)}"/>`);
  // l’épaisseur du ruban : on empile le contour de bas en haut
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    d.trait(etoile(3.6 - t * 3.6), mix("#6E6680", "#B8B0C8", t), 1.9);
  }
  // le bord roulé du dessus
  d.trait(etoile(0), d.lin([[0, "#FFFFFF"], [0.5, "#DCD6E8"], [1, "#9C93AD"]], { x1: 0, y1: 0, x2: 1, y2: 1 }), 2.2);
  d.trait(etoile(-0.35), "#FFFFFF", 0.6, 0.85);
  // reflet vertical sur la face avant
  d.filet(`M${pts[6][0] + 1} ${pts[6][1] + 0.8}L${pts[6][0] + 1.4} ${pts[6][1] + 3.2}`, "#FFFFFF", 0.9, 0.7, 0.3);
  d.filet(`M${pts[4][0] - 0.6} ${pts[4][1] + 0.8}L${pts[4][0] - 0.8} ${pts[4][1] + 3.2}`, "#FFFFFF", 0.7, 0.55, 0.3);
});

/* ── Poche à douille : poche translucide pleine de crème, douille étoilée qui pose une rosace ── */
U["poche-douille"] = dessiner("pochedouille", (d) => {
  const creme = { hi: "#FFFFFF", mid: "#FFE6EE", lo: "#EFAEC2", rim: "#D9879F", rimOp: 0.45 };
  const T = [23, 7], P = [12.6, 20.6], u = [-0.608, 0.795], n = [0.795, 0.608];
  const at = (t, w) => [T[0] + u[0] * t + n[0] * w, T[1] + u[1] * t + n[1] * w];
  // la rosace en cours
  d.halo(ell(8.6, 29.2, 5.4, 1.2), "#8A5A6A", 0.25, 0.7);
  for (const [y, rx, ry] of [[28.2, 5, 2.1], [26.5, 3.8, 1.8], [25, 2.5, 1.3]]) {
    d.vol(ell(8.6, y, rx, ry), creme, { lx: 0.35, ly: 0.25 });
    for (const k of [-0.55, 0, 0.55]) d.trait(`M${8.6 + k * rx} ${y - ry * 0.85}Q${8.6 + k * rx * 1.25} ${y} ${8.6 + k * rx * 0.85} ${y + ry * 0.9}`, "#E294AC", 0.4, 0.75);
  }
  // la douille
  const N = at(21.8, 0), p1 = at(17, -1.5), p2 = at(17, 1.5), q1 = at(21.6, -0.6), q2 = at(21.6, 0.6);
  const douille = `M${p1[0]} ${p1[1]}L${q1[0]} ${q1[1]}Q${N[0]} ${N[1]} ${q2[0]} ${q2[1]}L${p2[0]} ${p2[1]}Z`;
  d.vol(douille, M.acier, { lx: 0.3, ly: 0.25 });
  for (const t of [18.4, 19.8]) { const a1 = at(t, -1.5 + (t - 17) * 0.19), a2 = at(t, 1.5 - (t - 17) * 0.19); d.trait(`M${a1[0]} ${a1[1]}L${a2[0]} ${a2[1]}`, "#8C8399", 0.4, 0.7); }
  // la poche, en cône
  const poche = lisse([at(-0.4, -5.6), at(7.7, -5.2), at(15, -2.4), at(17.2, -1.6), at(17.2, 1.6), at(15, 2.4), at(7.7, 5.2), at(-0.4, 5.6), at(-1.2, 0)], true, 0.16);
  d.vol(poche, { hi: "#FFFFFF", mid: "#F2EEF9", lo: "#C8BFDA", rim: "#A69ABC", rimOp: 0.5 }, { lx: 0.3, ly: 0.25 });
  const dedans = lisse([at(3.2, -4.4), at(8.6, -4.2), at(14.6, -1.8), at(16.4, 0), at(14.6, 1.8), at(8.6, 4.2), at(3.2, 4.4), at(2.4, 0)], true, 0.16);
  d.vol(dedans, creme, { lx: 0.3, ly: 0.3 });
  for (const t of [6, 10]) { const a1 = at(t, -3.6 + t * 0.12), a2 = at(t + 1.2, 0), a3 = at(t, 3.6 - t * 0.12); d.trait(`M${a1[0]} ${a1[1]}Q${a2[0]} ${a2[1]} ${a3[0]} ${a3[1]}`, "#E294AC", 0.45, 0.6); }
  const h1 = at(1, -4.6), h2 = at(13, -2.4);
  d.filet(`M${h1[0]} ${h1[1]}L${h2[0]} ${h2[1]}`, "#FFFFFF", 1, 0.9, 0.35);
  // le haut torsadé
  const k = at(-3.6, 0.4);
  const torsade = `M${at(-0.4, -5.2)[0]} ${at(-0.4, -5.2)[1]}Q${at(-2.2, -2)[0]} ${at(-2.2, -2)[1]} ${k[0]} ${k[1]}Q${at(-2.2, 2.6)[0]} ${at(-2.2, 2.6)[1]} ${at(-0.4, 5.2)[0]} ${at(-0.4, 5.2)[1]}Z`;
  d.vol(torsade, { hi: "#FFFFFF", mid: "#E4DEF0", lo: "#AFA3C6" }, { rim: false, lx: 0.4, ly: 0.3 });
  for (const w of [-2.6, 0, 2.6]) { const a1 = at(-0.6, w), a2 = at(-3, w * 0.25); d.trait(`M${a1[0]} ${a1[1]}L${a2[0]} ${a2[1]}`, "#A69ABC", 0.4, 0.75); }
  d.vol(ell(k[0], k[1], 1.2, 1.2), { hi: "#F2EEF9", mid: "#C8BFDA", lo: "#8C8399" }, { rim: false });
});

export default U;
