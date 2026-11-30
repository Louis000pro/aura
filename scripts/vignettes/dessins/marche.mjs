// Extension de la banque (2026-11-30) : fromages, charcuterie, produits de la mer,
// boulangerie, pâtes, sauces et boissons.
import { M, dessiner, feuille, nervure, ell, capsule, arrondi, lisse, hasard, mix } from "../kit.mjs";
import { assombrir, bosses, dans, bouteille, bocal, sphere } from "../modeles.mjs";
import { lireFluent, recolorer, hslVersHex as H } from "../fluent.mjs";

const I = {};
const reflet = (d, f, cx, cy, rx, ry, deg = -30, op = 0.55) => d.reflet(f, ell(cx, cy, rx, ry, deg), op, 0.45);
const blanc = { hi: "#FFFFFF", mid: "#F6F2EA", lo: "#D6CDBC", rim: "#B9AE98", rimOp: 0.45 };

/* ── Fromage bleu : le morceau de Fluent en ivoire, les trous devenus veines bleues ── */
I["fromage-bleu"] = dessiner("fromagebleu", (d) => {
  const c = recolorer(lireFluent("cheese_wedge"), (hex, [h, s, l]) => (l < 0.6 && s < 0.8 ? H(205, 0.32, 0.32 + l * 0.3) : H(44, 0.42 + s * 0.2, Math.min(0.96, 0.6 + l * 0.42))));
  d.inclure(c);
  const r = hasard(11);
  for (let i = 0; i < 16; i++) { const x = 6 + r() * 20, y = 13 + r() * 12; d.trait(`M${x} ${y}q${1 + r()} ${-0.6 + r()} ${2 + r() * 1.4} ${r() * 0.6}`, r() > 0.5 ? "#3E6E86" : "#5E8A6E", 0.6, 0.55); }
});

/* ── Camembert : une meule à croûte fleurie, une part entamée, pâte crème ── */
I.camembert = dessiner("camembert", (d) => {
  const croute = { hi: "#FFFFFF", mid: "#F4F1EA", lo: "#CFC8B8", rim: "#B4AC98", rimOp: 0.45 };
  const pate = { hi: "#FFF6CC", mid: "#F6DE8E", lo: "#D8B456", rim: "#BC9A3E", rimOp: 0.4 };
  // la meule (une part manque, côté droit)
  const cot = "M3 15.4V21.6C3 25.4 8.8 28.4 16 28.4C18.6 28.4 21 28 23 27.4V21.2Z";
  d.vol(cot, croute, { lx: 0.3, ly: 0.2 });
  const dessus = "M3 15.4C3 11.6 8.8 8.6 16 8.6C20 8.6 23.6 9.6 26 11.2L16 15.4L23 21.2C21 21.8 18.6 22.2 16 22.2C8.8 22.2 3 19.2 3 15.4Z";
  d.vol(dessus, croute, { lx: 0.4, ly: 0.35 });
  const r = hasard(3);
  dans(d, dessus, () => { for (let i = 0; i < 30; i++) d.aplat(ell(3 + r() * 24, 9 + r() * 13, 0.9, 0.5, r() * 180), "#E6DFCE", 0.6); });
  // la coupe
  d.vol("M16 15.4L23 21.2V27.4L16 21.6Z", pate, { lx: 0.3, ly: 0.3, rim: false });
  d.vol("M16 15.4L26 11.2V17.4L16 21.6Z", assombrir(pate, 0.1), { lx: 0.3, ly: 0.3, rim: false });
  // la part posée devant
  d.vol("M20.4 24.2L30 20.4L29.4 25.6L21 29.6Z", croute, { lx: 0.3, ly: 0.3 });
  d.vol("M20.4 24.2L21 29.6L19.6 29.2L19.2 23.6Z", pate, { rim: false });
  d.vol("M19.2 23.6L28.8 19.6L30 20.4L20.4 24.2Z", pate, { rim: false, lx: 0.4, ly: 0.3 });
  d.trait("M3.6 14.6C4.6 11.6 9.6 9.4 16 9.4", "#FFFFFF", 0.5, 0.8);
});

/* ── Saucisson : le bâton à fleur blanche, sa ficelle, deux tranches marbrées ── */
I.saucisson = dessiner("saucisson", (d) => {
  const peau = { hi: "#F2E6E0", mid: "#C29A92", lo: "#7E5652", rim: "#5E3A38", rimOp: 0.5 };
  const f = capsule(4.4, 22.4, 24.6, 6.6, 4.6, 4.2);
  d.vol(f, peau, { lx: 0.3, ly: 0.25 });
  const r = hasard(7);
  dans(d, f, () => { for (let i = 0; i < 30; i++) d.aplat(ell(2 + r() * 26, 2 + r() * 26, 1.2, 0.7, r() * 180), "#FFFFFF", 0.35); for (const t of [0.25, 0.5, 0.75]) { const x = 4.4 + 20.2 * t, y = 22.4 - 15.8 * t; d.trait(`M${x - 3.4} ${y - 3}Q${x + 0.4} ${y} ${x + 2.6} ${y + 3.6}`, "#E8DED6", 0.6, 0.7); } });
  d.trait("M24.6 2.6C27.6 2 29.2 4 27.6 6", "#E8DED6", 0.7);
  for (const [x, y, t] of [[19.6, 25, 0.12], [25.6, 21.6, 0]]) {
    d.vol(ell(x, y + 0.9, 5, 4.2), { hi: "#C29A92", mid: "#A07870", lo: "#6E4A46" }, { rim: false });
    const tr = ell(x, y, 5, 4.2);
    d.vol(tr, assombrir({ hi: "#E87A7E", mid: "#B23A48", lo: "#6E1A26", rim: "#5A1220", rimOp: 0.4 }, t), { lx: 0.4, ly: 0.35 });
    dans(d, tr, () => { for (let i = 0; i < 12; i++) d.vol(ell(x - 4 + r() * 8, y - 3.4 + r() * 6.8, 0.6 + r() * 0.5, 0.5 + r() * 0.3), { hi: "#FFFFFF", mid: "#FBEDE6", lo: "#E2C8BC" }, { rim: false }); });
    d.trait(ell(x, y, 4.7, 3.9), "#E8DED6", 0.5, 0.7);
  }
});

/* ── Foie gras : une tranche épaisse, bord jaune, fleur de sel, un toast ── */
I["foie-gras"] = dessiner("foiegras", (d) => {
  d.brut('<g transform="translate(-4 -6.4) scale(1.25)">');
  d.vol(arrondi([[2.6, 21], [22, 15], [29.4, 21.6], [10, 28.6]], 1.6), { hi: "#F8D49A", mid: "#D9974A", lo: "#9A5A1E", rim: "#7A4012", rimOp: 0.45 }, { lx: 0.35, ly: 0.3 });
  const tr = { hi: "#FFF0E6", mid: "#F2C7B0", lo: "#C98E78", rim: "#AE7460", rimOp: 0.45 };
  d.vol("M6 19.4L20.6 13.8L20.6 17.6L6 23.2Z", { hi: "#F0C0A8", mid: "#DCA086", lo: "#AE7460" }, { rim: false });
  d.vol("M20.6 13.8L26.6 18.2V22L20.6 17.6Z", { hi: "#E8B49A", mid: "#CE9076", lo: "#9E6450" }, { rim: false });
  const dessus = "M6 19.4L20.6 13.8L26.6 18.2L12 23.8Z";
  d.vol(dessus, tr, { lx: 0.4, ly: 0.35 });
  d.vol("M6 23.2L12 27.6V23.8L6 19.4Z", { hi: "#F6C9B2", mid: "#E2AE94", lo: "#B87C66" }, { rim: false });
  d.vol("M12 23.8L26.6 18.2V22L12 27.6Z", { hi: "#F2C0A6", mid: "#DCA286", lo: "#AE7460" }, { rim: false });
  d.trait("M6.2 19.6L20.6 14L26.4 18.2", "#FFE38A", 0.8, 0.9);
  d.trait("M12 24L26.4 18.4", "#F6D06A", 0.6, 0.8);
  const r = hasard(5);
  for (let i = 0; i < 10; i++) d.aplat(ell(10 + r() * 12, 17.4 + r() * 4, 0.5, 0.4, r() * 90), "#FFFFFF", 0.95);
  for (let i = 0; i < 5; i++) d.aplat(ell(11 + r() * 10, 18 + r() * 3, 0.3, 0.3), "#3A2A2A", 0.8);
  d.brut("</g>");
});

/* ── Crabe : carapace rouge orangé vue de dessus, pinces levées ── */
I.crabe = dessiner("crabe", (d) => {
  const m = { hi: "#FFB28A", mid: "#EE5A30", lo: "#A8281A", rim: "#861A10", rimOp: 0.5 };
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) {
    const x0 = 16 + s * 7, y0 = 19 + k * 2.4;
    d.vol(capsule(x0, y0, x0 + s * 6.4, y0 + 1.6 + k * 1.2, 1, 0.8), assombrir(m, 0.1), { rim: false, lx: 0.3, ly: 0.3 });
    d.vol(capsule(x0 + s * 6.4, y0 + 1.6 + k * 1.2, x0 + s * 8, y0 + 5 + k * 1.2, 0.8, 0.4), assombrir(m, 0.15), { rim: false });
  }
  for (const s of [-1, 1]) {
    d.vol(capsule(16 + s * 6, 15, 16 + s * 9, 10, 1.4), m, { rim: false, lx: 0.3, ly: 0.3 });
    const p = ell(16 + s * 9.6, 7.4, 3.6, 3, s * 20);
    d.vol(p, m, { lx: 0.3, ly: 0.3 });
    d.path(`M${16 + s * 9.6} 6.6L${16 + s * 12.6} 4L${16 + s * 13} 7.4Z`, "#FFF5F0", ' fill-opacity="0.95"');
  }
  const corps = bosses(16, 19, 10.6, 7.6, [[0.04, 8, 0.4]]);
  d.vol(corps, m, { lx: 0.32, ly: 0.3 });
  reflet(d, corps, 11.6, 15.6, 3, 1.4, -15, 0.55);
  for (const s of [-1, 1]) { d.vol(capsule(16 + s * 2.6, 13, 16 + s * 3, 10.4, 0.45), m, { rim: false }); d.vol(ell(16 + s * 3, 10, 1, 1), M.noir, { rim: false }); d.aplat(ell(16 + s * 3 - 0.3, 9.7, 0.3, 0.25), "#FFFFFF", 0.9); }
  d.trait("M10 21.6Q16 24.4 22 21.6", "#C23A22", 0.5, 0.6);
});

/* ── Homard : vu de dessus, queue segmentée, deux grosses pinces ── */
I.homard = dessiner("homard", (d) => {
  const m = { hi: "#FF9C80", mid: "#DC3A26", lo: "#8E1A12", rim: "#6E100A", rimOp: 0.5 };
  for (const s of [-1, 1]) {
    d.vol(capsule(16 + s * 2, 12, 16 + s * 6, 8, 1.1), m, { rim: false, lx: 0.3, ly: 0.3 });
    const p = `M${16 + s * 5} 9C${16 + s * 4} 4 ${16 + s * 7} 1.4 ${16 + s * 10.4} 2.4C${16 + s * 13} 3.4 ${16 + s * 12.6} 7 ${16 + s * 10.2} 8.6C${16 + s * 8.6} 9.8 ${16 + s * 6} 10.4 ${16 + s * 5} 9Z`;
    d.vol(p, m, { lx: 0.3, ly: 0.3 });
    d.trait(`M${16 + s * 9} 4.4L${16 + s * 7.4} 7.4`, "#FFF0E8", 0.6, 0.8);
    d.trait(`M${16 + s * 1.4} 10Q${16 + s * 7} 5 ${16 + s * 13.6} 9.4`, "#B8281A", 0.35, 0.8);
    for (const k of [0, 1, 2]) d.vol(capsule(16 + s * 3, 14.6 + k * 2, 16 + s * 7.6, 15.6 + k * 2.6, 0.55), assombrir(m, 0.12), { rim: false });
  }
  const tete = ell(16, 15.6, 3.6, 5.4);
  d.vol(tete, m, { lx: 0.3, ly: 0.3 });
  reflet(d, tete, 14.8, 13, 1, 2, 0, 0.5);
  for (let k = 0; k < 5; k++) {
    const y = 20.6 + k * 2, w = 3.4 - k * 0.3;
    const seg = arrondi([[16 - w, y], [16 + w, y], [16 + w - 0.3, y + 2.4], [16 - w + 0.3, y + 2.4]], 0.9);
    d.vol(seg, assombrir(m, k % 2 ? 0.08 : 0), { lx: 0.3, ly: 0.3 });
  }
  for (const [deg, L] of [[-40, 4.4], [0, 4.6], [40, 4.4]]) d.vol(feuille({ x: 16, y: 30, L, W: 3.4, deg: 180 + deg, ventre: 0.6, pointe: 0.1 }), assombrir(m, 0.1), { lx: 0.35, ly: 0.3 });
  for (const s of [-1, 1]) d.vol(ell(16 + s * 1.2, 10.8, 0.6, 0.6), M.noir, { rim: false });
});

/* ── Calamar : un encornet blanc rosé, ses nageoires et ses tentacules, un anneau ── */
I.calamar = dessiner("calamar", (d) => {
  const m = { hi: "#FFFFFF", mid: "#F6E2E6", lo: "#D2A6B4", rim: "#B88496", rimOp: 0.45 };
  for (const [x, c] of [[8.6, -2], [10.6, -1], [12.6, 0], [14.6, 1], [16.6, 2]]) d.trait(`M${12.6 + c * 0.4} 20Q${x + c} 25 ${x + c * 1.6} 29.6`, "#E2B4C2", 1.2);
  for (const [x, c] of [[9.6, -2], [12.6, 0], [15.6, 2]]) for (let k = 0; k < 4; k++) d.aplat(ell(x + c * (0.5 + k * 0.2), 22.6 + k * 1.8, 0.35, 0.35), "#B87890", 0.7);
  d.vol(`M5.6 6L12.6 1.6L19.6 6L16.4 8.4H8.8Z`, assombrir(m, 0.05), { lx: 0.35, ly: 0.3 });
  const f = "M9 6.4C9 4.6 10.6 3.4 12.6 3.4C14.6 3.4 16.2 4.6 16.2 6.4L16 19.6Q12.6 21.8 9.2 19.6Z";
  d.vol(f, m, { lx: 0.3, ly: 0.25 });
  const r = hasard(4);
  dans(d, f, () => { for (let i = 0; i < 18; i++) d.aplat(ell(9 + r() * 7, 4 + r() * 15, 0.35, 0.3), "#C26A8A", 0.55); });
  d.filet("M10.6 6L10.6 18", "#FFFFFF", 0.8, 0.8, 0.3);
  // l'anneau
  d.vol(ell(23.4, 23.6, 6.4, 4.4, -12), { hi: "#F6DCB0", mid: "#E2B474", lo: "#B07E38" }, { rim: false });
  d.vol(ell(23.4, 22.8, 6.4, 4.4, -12), { hi: "#FFF3D6", mid: "#F2CE8E", lo: "#C9944A", rim: "#A87A30", rimOp: 0.45 }, { lx: 0.35, ly: 0.3 });
  d.vol(ell(23.6, 22.8, 3.8, 2.2, -12), { hi: "#E8D6C6", mid: "#F6EEE6", lo: "#FFFFFF" }, { rim: false, lx: 0.7, ly: 0.7 });
  d.trait(ell(23.4, 22.8, 5.2, 3.3, -12), "#FFF8E6", 0.4, 0.7);
});

/* ── Poulpe : un tentacule qui s'enroule, ventouses crème ── */
I.poulpe = dessiner("poulpe", (d) => {
  const m = { hi: "#F2A2B4", mid: "#B33A62", lo: "#6A1636", rim: "#520E28", rimOp: 0.5 };
  const pts = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, a = -0.4 + t * 5.4, rr = 12.4 * (1 - t * 0.78); pts.push([15.6 + Math.cos(a) * rr, 16 + Math.sin(a) * rr, 3.4 * (1 - t * 0.82) + 0.3]); }
  const ext = pts.map(([x, y, w], i) => { const [nx, ny] = i < pts.length - 1 ? [pts[i + 1][0] - x, pts[i + 1][1] - y] : [x - pts[i - 1][0], y - pts[i - 1][1]]; const l = Math.hypot(nx, ny); return [x - (ny / l) * w, y + (nx / l) * w]; });
  const inte = pts.map(([x, y, w], i) => { const [nx, ny] = i < pts.length - 1 ? [pts[i + 1][0] - x, pts[i + 1][1] - y] : [x - pts[i - 1][0], y - pts[i - 1][1]]; const l = Math.hypot(nx, ny); return [x + (ny / l) * w, y - (nx / l) * w]; });
  const f = lisse([...ext, ...inte.reverse()], true, 0.16);
  d.vol(f, m, { lx: 0.3, ly: 0.25 });
  for (let i = 2; i < 38; i += 3) { const [x, y, w] = pts[i]; const [nx, ny] = [pts[i + 1][0] - x, pts[i + 1][1] - y]; const l = Math.hypot(nx, ny); const sx = x + (ny / l) * w * 0.55, sy = y - (nx / l) * w * 0.55; const rr = w * 0.42; d.vol(ell(sx, sy, rr, rr), { hi: "#FFFFFF", mid: "#FCE6E0", lo: "#E2B2B0" }, { rim: false, lx: 0.4, ly: 0.4 }); d.aplat(ell(sx, sy, rr * 0.45, rr * 0.45), "#D59AA0", 0.8); }
  d.filet(lisse(ext.slice(4, 22), false), "#FFFFFF", 0.7, 0.55, 0.35);
});

/* ── Huître : coquille rugueuse ouverte, chair nacrée, un quartier de citron ── */
I.huitre = dessiner("huitre", (d) => {
  const coq = bosses(15, 18, 13, 10, [[0.06, 7, 0.3], [0.04, 13, 1]], -12);
  d.vol(coq, { hi: "#D6D0DA", mid: "#8E8696", lo: "#4E4858", rim: "#3A3442", rimOp: 0.5 }, { lx: 0.3, ly: 0.25 });
  const r = hasard(9);
  dans(d, coq, () => { for (let i = 0; i < 9; i++) d.trait(lisse([...Array(12)].map((_, j) => { const a = (j / 11) * Math.PI * 2; const k = 0.95 - i * 0.04; return [15 + Math.cos(a) * 13 * k + r() * 0.6, 18 + Math.sin(a) * 10 * k + r() * 0.6]; }), true), "#B8B0C2", 0.4, 0.5); });
  const nacre = bosses(15, 17.4, 10.6, 7.6, [[0.05, 6, 1]], -12);
  d.vol(nacre, { hi: "#FFFFFF", mid: "#ECE6F2", lo: "#BDB2CC", rim: "#9E92B2", rimOp: 0.4 }, { lx: 0.4, ly: 0.35 });
  d.path(nacre, d.rad([[0, "#C9E6F2", 0.5], [0.6, "#F2DCEE", 0.35], [1, "#FFFFFF", 0]], { cx: 0.35, cy: 0.35, r: 0.7 }));
  const chair = bosses(15.4, 17.8, 7.6, 5.4, [[0.08, 9, 0.5]], -12);
  d.vol(chair, { hi: "#F6F2E8", mid: "#CFC6B2", lo: "#8E8670", rim: "#6E6650", rimOp: 0.5 }, { lx: 0.35, ly: 0.3 });
  d.trait(lisse([...Array(14)].map((_, j) => { const a = (j / 13) * Math.PI * 2; return [15.4 + Math.cos(a) * 6.6, 17.8 + Math.sin(a) * 4.6]; }), true), "#6E6650", 0.5, 0.6);
  reflet(d, chair, 13, 16, 2.2, 1, -15, 0.8);
  d.vol("M22.4 26.4L29.6 22.2Q31 26.6 27 28.8Q24 30 22.4 26.4Z", M.jaune, { lx: 0.35, ly: 0.3 });
  d.vol("M23.4 26L29 22.8Q29.8 26 27 27.6Q24.8 28.6 23.4 26Z", { hi: "#FFFDE0", mid: "#FFF09A", lo: "#E8C840" }, { rim: false });
});

/* ── Palourdes : deux coquillages striés, l'un entrouvert ── */
I.palourde = dessiner("palourde", (d) => {
  const m = { hi: "#FFF4E2", mid: "#CFAF86", lo: "#86643E", rim: "#644626", rimOp: 0.5 };
  const coq = (cx, cy, s, deg, t, ouvert) => {
    d.groupe(`transform="rotate(${deg} ${cx} ${cy})"`, () => {
      const forme = `M${cx} ${cy - 7 * s}C${cx + 5 * s} ${cy - 7 * s} ${cx + 9 * s} ${cy - 2 * s} ${cx + 9 * s} ${cy + 3 * s}C${cx + 9 * s} ${cy + 6 * s} ${cx + 5 * s} ${cy + 7 * s} ${cx} ${cy + 7 * s}C${cx - 5 * s} ${cy + 7 * s} ${cx - 9 * s} ${cy + 6 * s} ${cx - 9 * s} ${cy + 3 * s}C${cx - 9 * s} ${cy - 2 * s} ${cx - 5 * s} ${cy - 7 * s} ${cx} ${cy - 7 * s}Z`;
      if (ouvert) d.vol(`M${cx - 8.6 * s} ${cy + 4 * s}Q${cx} ${cy + 1 * s} ${cx + 8.6 * s} ${cy + 4 * s}Q${cx} ${cy + 10 * s} ${cx - 8.6 * s} ${cy + 4 * s}Z`, { hi: "#FFF4EE", mid: "#F2C6B6", lo: "#C88A78" }, { rim: false });
      d.vol(forme, t ? assombrir(m, t) : m, { lx: 0.35, ly: 0.25 });
      dans(d, forme, () => {
        for (let k = 1; k <= 5; k++) d.trait(`M${cx - 9 * s * k / 5.4} ${cy + 3 * s * k / 5}C${cx - 6 * s * k / 5} ${cy + 7.4 * s * k / 5} ${cx + 6 * s * k / 5} ${cy + 7.4 * s * k / 5} ${cx + 9 * s * k / 5.4} ${cy + 3 * s * k / 5}`, k % 2 ? "#7A5A34" : "#FFF0D6", 0.6, 0.7);
        for (let k = -4; k <= 4; k++) d.trait(`M${cx} ${cy - 6 * s}L${cx + k * 2.2 * s} ${cy + 7 * s}`, "#8A6A44", 0.3, 0.35);
        for (const k of [-0.6, 0.6]) d.aplat(ell(cx + k * 3 * s, cy + 2 * s, 2.6 * s, 4 * s, k * 20), "#7E6448", 0.15);
      });
      d.vol(ell(cx, cy - 6 * s, 1.6 * s, 1 * s), assombrir(m, 0.2), { rim: false });
      d.aplat(ell(cx - 3 * s, cy - 2.6 * s, 2 * s, 1 * s, -25), "#FFFFFF", 0.55);
    });
  };
  coq(20.4, 11.4, 1, 16, 0.12, false);
  coq(11.4, 20.4, 1.08, -10, 0, true);
});

/* ── Surimi : trois bâtonnets blancs, le dessus rouge orangé ── */
I.surimi = dessiner("surimi", (d) => {
  for (const [x1, y1, x2, y2, t] of [[5, 13, 22, 4.6, 0.15], [6, 20, 26, 10.6, 0.08], [8, 27.4, 28, 18, 0]]) {
    const f = capsule(x1, y1, x2, y2, 2.9);
    d.vol(f, assombrir(blanc, t), { lx: 0.35, ly: 0.3 });
    const a = Math.atan2(y2 - y1, x2 - x1), nx = Math.sin(a), ny = -Math.cos(a);
    dans(d, f, () => {
      d.vol(capsule(x1 + nx * 2.2, y1 + ny * 2.2, x2 + nx * 2.2, y2 + ny * 2.2, 2.2), assombrir({ hi: "#FF9A80", mid: "#EE4A32", lo: "#B0261E", rim: "#8E1A14", rimOp: 0.4 }, t), { lx: 0.35, ly: 0.2 });
      for (let k = 0; k < 6; k++) { const u = (k + 0.5) / 6; d.trait(`M${x1 + (x2 - x1) * u + nx * 2} ${y1 + (y2 - y1) * u + ny * 2}l${-nx * 4} ${-ny * 4}`, "#E6DCCC", 0.35, 0.6); }
    });
    d.filet(`M${x1 + 1} ${y1 - nx * 0}L${x2 - 1} ${y2}`, "#FFFFFF", 0.5, 0.5, 0.3);
  }
});

/* ── Farfalle : trois papillons de pâte, bords dentelés, pincés au milieu ── */
I.farfalle = dessiner("farfalle", (d) => {
  const m = { hi: "#FFF6C6", mid: "#F2CC6A", lo: "#C49230", rim: "#A2761C", rimOp: 0.45 };
  const pap = (cx, cy, s, deg, t) => d.groupe(`transform="rotate(${deg} ${cx} ${cy})"`, () => {
    const mm = t ? assombrir(m, t) : m;
    for (const k of [-1, 1]) {
      const pts = [[cx, cy - 1.4 * s]];
      for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push([cx + k * 7 * s + (i % 2 ? k * 0.6 * s : 0), cy - 4.6 * s + u * 9.2 * s]); }
      pts.push([cx, cy + 1.4 * s]);
      const f = lisse(pts, true, 0.1);
      d.vol(f, mm, { lx: k < 0 ? 0.3 : 0.5, ly: 0.3 });
      dans(d, f, () => { for (const u of [-0.5, 0, 0.5]) d.trait(`M${cx + k * 1.6 * s} ${cy + u * 2 * s}Q${cx + k * 4 * s} ${cy + u * 6 * s} ${cx + k * 6.6 * s} ${cy + u * 7.4 * s}`, mix(mm.lo, "#8A5A10", 0.3), 0.45, 0.55); });
    }
    d.vol(ell(cx, cy, 1.6 * s, 2.4 * s), assombrir(mm, 0.12), { rim: false });
    d.trait(`M${cx - 0.6 * s} ${cy - 1.8 * s}V${cy + 1.8 * s}M${cx + 0.6 * s} ${cy - 1.8 * s}V${cy + 1.8 * s}`, "#B07E20", 0.4, 0.7);
  });
  pap(20.4, 9.6, 1.05, 20, 0.15);
  pap(9.4, 15.6, 1.05, -25, 0.08);
  pap(19.2, 22.6, 1.15, 5, 0);
});

/* ── Raviolis : quatre coussins de pâte aux bords crantés ── */
I.raviolis = dessiner("raviolis", (d) => {
  const m = { hi: "#FFF6CC", mid: "#F2D07A", lo: "#C49638", rim: "#A27820", rimOp: 0.45 };
  const rav = (cx, cy, s, deg, t) => d.groupe(`transform="rotate(${deg} ${cx} ${cy})"`, () => {
    const mm = t ? assombrir(m, t) : m;
    const pts = [];
    const w = 6.4 * s;
    for (const [x0, y0, x1, y1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) for (let i = 0; i < 10; i++) { const u = i / 10; const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; const bump = i % 2 ? 1.08 : 1; pts.push([cx + x * w * bump, cy + y * w * bump]); }
    const f = lisse(pts, true, 0.08);
    d.vol(f, mm, { lx: 0.3, ly: 0.25 });
    const coussin = arrondi([[cx - w * 0.62, cy - w * 0.62], [cx + w * 0.62, cy - w * 0.62], [cx + w * 0.62, cy + w * 0.62], [cx - w * 0.62, cy + w * 0.62]], w * 0.45);
    d.vol(coussin, { ...mm, hi: "#FFFFFF" }, { lx: 0.32, ly: 0.28 });
    d.trait(arrondi([[cx - w * 0.8, cy - w * 0.8], [cx + w * 0.8, cy - w * 0.8], [cx + w * 0.8, cy + w * 0.8], [cx - w * 0.8, cy + w * 0.8]], 0.6), "#D9AE58", 0.4, 0.8);
  });
  rav(9, 9.4, 1, -8, 0.15);
  rav(22.6, 10, 1, 10, 0.12);
  rav(10.4, 22.6, 1, 12, 0.05);
  rav(22.4, 22.4, 1, -6, 0);
});

/* ── Brioche : la brioche à tête, base cannelée, dorure brillante ── */
I.brioche = dessiner("brioche", (d) => {
  const m = { hi: "#FFD89A", mid: "#E8892E", lo: "#A24E14", rim: "#7E380A", rimOp: 0.5 };
  const pts = [];
  for (let i = 0; i < 16; i++) { const t = i / 15; pts.push([4 + t * 24, 29]); }
  const base = "M3.6 18.6C3.6 14.6 9 12.6 16 12.6C23 12.6 28.4 14.6 28.4 18.6L26.6 27.4C26.2 29.2 21.6 30.2 16 30.2C10.4 30.2 5.8 29.2 5.4 27.4Z";
  d.vol(base, m, { lx: 0.32, ly: 0.25 });
  dans(d, base, () => { for (let i = 0; i < 9; i++) { const x = 5.6 + i * 2.6; d.trait(`M${x} 18.8Q${x + 0.2} 24 ${x + (x - 16) * 0.08} 30`, "#8A3C0C", 0.6, 0.45); d.trait(`M${x + 1} 18.8Q${x + 1.2} 24 ${x + 1 + (x - 16) * 0.08} 30`, "#FFD08A", 0.45, 0.5); } });
  const dome = ell(16, 17.4, 11.6, 5.6);
  d.vol(dome, m, { lx: 0.35, ly: 0.25 });
  d.reflet(dome, ell(11, 15.4, 4, 1.4, -8), 0.6, 0.6);
  const tete = ell(16, 9.6, 5.6, 5);
  d.vol(tete, m, { lx: 0.32, ly: 0.28 });
  d.reflet(tete, ell(13.8, 7.6, 1.8, 1.1, -30), 0.75, 0.4);
  d.trait("M11 12.4Q16 14.6 21 12.4", "#8A3C0C", 0.6, 0.5);
});

/* ── Croissant : la silhouette en lune, cinq bandes feuilletées, bien doré ── */
I.croissant = dessiner("croissant", (d) => {
  const m = { hi: "#FFE2A4", mid: "#EA9A3A", lo: "#A85A18", rim: "#86420C", rimOp: 0.5 };
  const E = (rx, ry, deg) => [16 + rx * Math.cos((deg * Math.PI) / 180), 25.4 + ry * Math.sin((deg * Math.PI) / 180)];
  const ext = (deg) => E(13.6, 15.4, deg), int = (deg) => E(8.6, 3.6, deg);
  const pts = [];
  for (let i = 0; i <= 24; i++) pts.push(ext(184 + (172 * i) / 24));
  for (let i = 0; i <= 18; i++) pts.push(int(352 - (164 * i) / 18));
  const forme = lisse(pts, true, 0.16);
  d.halo(ell(16, 27.4, 12.6, 2.2), "#6A3A12", 0.28, 0.9);
  d.vol(forme, m, { lx: 0.35, ly: 0.2 });
  const coupes = [212, 240, 300, 328];
  dans(d, forme, () => {
    const bornes = [184, ...coupes, 356];
    for (let i = 0; i < 5; i++) {
      const [a0, a1] = [bornes[i], bornes[i + 1]];
      const bande = `M${E(0, 0, 0)[0]} ${E(0, 0, 0)[1]}L${E(30, 30, a0)[0]} ${E(30, 30, a0)[1]}L${E(30, 30, a1)[0]} ${E(30, 30, a1)[1]}Z`;
      const mid = (a0 + a1) / 2, c = ext(mid), k = int(mid);
      d.path(bande, d.rad([[0, "#FFFFFF", 0.35], [0.5, "#FFFFFF", 0], [1, "#5A2A08", 0.25]], { cx: (c[0] * 0.6 + k[0] * 0.4 - 0) / 32, cy: (c[1] * 0.6 + k[1] * 0.4) / 32, r: 0.32 }));
    }
    for (const deg of coupes) {
      const o = ext(deg + 4), i = int(deg - 2);
      d.trait(`M${o[0]} ${o[1]}Q${(o[0] + i[0]) / 2 + 1} ${(o[1] + i[1]) / 2} ${i[0]} ${i[1]}`, "#8A3E0A", 0.8, 0.55);
      d.trait(`M${o[0] + 0.8} ${o[1] + 0.2}Q${(o[0] + i[0]) / 2 + 1.8} ${(o[1] + i[1]) / 2} ${i[0] + 0.7} ${i[1]}`, "#FFE6B2", 0.5, 0.6);
    }
  });
  d.reflet(forme, ell(12, 12.4, 3.2, 1.4, -25), 0.6, 0.6);
});

/* ── Bagel : l'anneau doré et brillant, graines de sésame ── */
I.bagel = dessiner("bagel", (d) => {
  const m = { hi: "#FFD596", mid: "#D88838", lo: "#94501A", rim: "#743A0E", rimOp: 0.5 };
  d.vol(ell(16, 19.6, 13.4, 8.6), assombrir(m, 0.2), { rim: false });
  const anneau = `${ell(16, 17.6, 13.4, 9)}${ell(16, 17.4, 4, 2.4)}`;
  d.path(anneau, d.rad([[0, m.hi], [0.5, m.mid], [1, m.lo]], { cx: 0.3, cy: 0.25, r: 1 }), ' fill-rule="evenodd"');
  d.vol(ell(16, 17.6, 4.4, 2.8), { hi: "#7A4212", mid: "#B06A2A", lo: "#E0A060" }, { rim: false, lx: 0.5, ly: 0.2 });
  d.reflet(ell(16, 17.6, 13.4, 9), `M5 15C7 10 12 9 16 9C12 10.6 8.4 12.6 7.4 16Z`, 0.55, 0.6);
  const r = hasard(13);
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, k = 0.45 + r() * 0.45; const x = 16 + Math.cos(a) * 12.4 * k, y = 17.4 + Math.sin(a) * 8.2 * k; if (Math.hypot((x - 16) / 4.6, (y - 17.4) / 2.9) < 1.2) continue; d.vol(ell(x, y, 0.7, 0.42, r() * 180), { hi: "#FFFFFF", mid: "#FFF4DC", lo: "#E2CC9C" }, { rim: false }); }
});

/* ── Pâte à tartiner : le bocal de chocolat aux noisettes ── */
I["pate-tartiner"] = dessiner("patetartiner", (d) => {
  bocal(d, {
    contenu: { hi: "#B07A5C", mid: "#6A3820", lo: "#3E1C0C", rim: "#2A1006", rimOp: 0.5 },
    haut: 7.6,
    embleme: (dd, x, y) => {
      dd.vol(ell(x, y + 0.4, 2.6, 2.4), { hi: "#E8B07A", mid: "#A8662E", lo: "#6A3A12" }, { rim: false });
      dd.vol(`M${x - 2.6} ${y - 0.4}Q${x} ${y - 3.4} ${x + 2.6} ${y - 0.4}Q${x} ${y + 0.6} ${x - 2.6} ${y - 0.4}Z`, { hi: "#C9A06A", mid: "#8A6034", lo: "#5A3A18" }, { rim: false });
    },
  });
});

/* ── Meringues : trois baisers blancs en tourbillon, pointes à peine dorées ── */
I.meringue = dessiner("meringue", (d) => {
  const m = { hi: "#FFFFFF", mid: "#FBF4EA", lo: "#E2D2BC", rim: "#C8B496", rimOp: 0.45 };
  const baiser = (cx, by, s, t) => {
    const mm = t ? assombrir(m, t) : m;
    d.halo(ell(cx, by + 0.4, 6 * s, 1.2 * s), "#7A6A50", 0.25, 0.6);
    for (let k = 0; k < 4; k++) {
      const y = by - k * 3 * s, w = (6.2 - k * 1.5) * s;
      const f = `M${cx - w} ${y}C${cx - w} ${y - 3.4 * s} ${cx - w * 0.4} ${y - 4 * s} ${cx} ${y - 4.2 * s}C${cx + w * 0.4} ${y - 4 * s} ${cx + w} ${y - 3.4 * s} ${cx + w} ${y}Q${cx} ${y + 1.4 * s} ${cx - w} ${y}Z`;
      d.vol(f, mm, { lx: 0.3, ly: 0.25 });
      dans(d, f, () => { for (const u of [-0.55, 0, 0.55]) d.trait(`M${cx + u * w} ${y + 0.4}Q${cx + u * w * 0.7} ${y - 2 * s} ${cx + u * w * 0.3} ${y - 4 * s}`, "#E6D6C0", 0.45, 0.7); });
    }
    d.vol(`M${cx - 1.4 * s} ${by - 11.4 * s}Q${cx + 0.4 * s} ${by - 14.8 * s} ${cx + 0.6 * s} ${by - 15.6 * s}Q${cx + 1.2 * s} ${by - 12.4 * s} ${cx + 1.4 * s} ${by - 11.4 * s}Z`, { hi: "#FFFFFF", mid: "#F8E8CC", lo: "#E2C08E" }, { rim: false });
  };
  baiser(23, 19.6, 0.82, 0.12);
  baiser(9.6, 21.6, 0.85, 0.06);
  baiser(16.6, 29, 0.95, 0);
});

/* ── Ketchup : flacon souple rouge, bouchon blanc en bas, étiquette tomate ── */
I.ketchup = dessiner("ketchup", (d) => {
  const rouge = { hi: "#FF8E80", mid: "#E2262C", lo: "#98101C", rim: "#780A14", rimOp: 0.5 };
  d.vol(arrondi([[10.6, 22.6], [21.4, 22.6], [21.8, 29.6], [10.2, 29.6]], 1.4), M.ceramique, { lx: 0.3, ly: 0.2 });
  const flacon = "M9.6 5.6C9.6 3.6 11.4 2.6 16 2.6C20.6 2.6 22.4 3.6 22.4 5.6L23.4 20.6C23.4 22.6 21.4 23.6 16 23.6C10.6 23.6 8.6 22.6 8.6 20.6Z";
  d.vol(flacon, rouge, { lx: 0.3, ly: 0.25 });
  d.reflet(flacon, capsule(11.4, 5.4, 11, 20, 0.9), 0.75, 0.4);
  const etiq = arrondi([[11, 9.4], [21, 9.4], [21.4, 17.6], [10.6, 17.6]], 1.4);
  d.vol(etiq, { hi: "#FFFFFF", mid: "#FBF6EA", lo: "#E2D8C2" }, { rim: false, ly: 0.2 });
  sphere(d, 16, 14, 2.8, M.rouge);
  d.vol(feuille({ x: 16, y: 11.6, L: 2.4, W: 1.6, deg: -30, pointe: 0.3 }), M.vert, { rim: false });
  d.vol(feuille({ x: 16, y: 11.6, L: 2.4, W: 1.6, deg: 30, pointe: 0.3 }), M.vert, { rim: false });
});

/* ── Sauce piquante : petite bouteille fine, sauce rouge, un piment sur l'étiquette ── */
I["sauce-piquante"] = dessiner("saucepiquante", (d) => {
  bouteille(d, { cx: 14, liquide: { hi: "#FF8A70", mid: "#D8261E", lo: "#8A0E10", rim: "#6A0A0A", rimOp: 0.55 }, haut: 12.4, mince: true, bouchon: "noir" });
  d.vol(arrondi([[9.8, 19], [18.2, 19], [18.2, 25.4], [9.8, 25.4]], 1), { hi: "#FFFFFF", mid: "#FBF2DC", lo: "#E0D0A8" }, { rim: false });
  d.vol(capsule(11.4, 23.6, 16.6, 20.6, 1.2, 0.5), M.rouge, { rim: false, lx: 0.3, ly: 0.3 });
  d.vol(capsule(16.6, 20.6, 17.6, 19.8, 0.5), M.vert, { rim: false });
  d.vol(capsule(21.4, 29, 28.4, 21.4, 2, 0.6), M.rouge, { lx: 0.3, ly: 0.3 });
  d.vol(capsule(28, 21.8, 29.4, 19.2, 0.6), M.vert, { rim: false });
  d.aplat(ell(23.6, 25.6, 1.6, 0.6, -45), "#FFFFFF", 0.6);
});

/* ── Cidre : bouteille vert sombre, cidre doré qui pétille dans une bolée ── */
I.cidre = dessiner("cidre", (d) => {
  bouteille(d, { cx: 10.4, liquide: { hi: "#7EA86A", mid: "#2E5A2E", lo: "#12301A", rim: "#0A2010", rimOp: 0.5 }, haut: 6 });
  d.vol(arrondi([[6, 17.6], [14.8, 17.6], [14.8, 23], [6, 23]], 0.8), { hi: "#FFF6E0", mid: "#F2E2BE", lo: "#D2BC8E" }, { rim: false });
  sphere(d, 10.4, 20.4, 1.8, M.rouge);
  const bolee = "M16.6 18.6H30C30 25.6 27.4 29.6 23.3 29.6C19.2 29.6 16.6 25.6 16.6 18.6Z";
  d.vol(bolee, M.ceramique, { lx: 0.3, ly: 0.2 });
  d.vol(ell(23.3, 18.6, 6.7, 1.8), { hi: "#FFEFB0", mid: "#F2C24A", lo: "#C48A1A" }, { rim: false, lx: 0.4, ly: 0.4 });
  const r = hasard(3);
  for (let i = 0; i < 6; i++) d.aplat(ell(18.6 + r() * 9, 18.2 + r() * 1, 0.4, 0.3), "#FFFFFF", 0.8);
  d.filet("M18.4 21Q18.8 25.6 21 28", "#FFFFFF", 0.7, 0.7, 0.3);
});

/* ── Rhum et alcools ambrés : bouteille à épaules, un verre bas avec un glaçon ── */
I.rhum = dessiner("rhum", (d) => {
  const ambre = { hi: "#FFC47A", mid: "#C46A1C", lo: "#6E300A", rim: "#4E1E04", rimOp: 0.55 };
  bouteille(d, { cx: 11.4, liquide: ambre, haut: 9.4 });
  d.vol(arrondi([[6.4, 17], [16.4, 17], [16.4, 23.6], [6.4, 23.6]], 0.8), { hi: "#2E2A38", mid: "#1A1724", lo: "#0C0A12" }, { rim: false });
  d.trait("M8.4 19.4H14.4M8.4 21.4H12.6", "#E8C27A", 0.6, 0.9);
  const verre = "M17.6 18.6H29.6L28.6 29.2Q23.6 30.4 18.6 29.2Z";
  d.vol(verre, M.verre, { lx: 0.3, ly: 0.2, rimOp: 0.4 });
  d.vol("M18 23.4H29.2L28.6 29.2Q23.6 30.4 18.6 29.2Z", ambre, { lx: 0.4, ly: 0.3 });
  d.vol(arrondi([[20.6, 21.4], [25, 20.6], [25.6, 24.6], [21.2, 25.4]], 0.9), M.eau, { rim: false, lx: 0.3, ly: 0.3 });
  d.filet("M19 20L19.6 28", "#FFFFFF", 0.7, 0.8, 0.25);
});

/* ── Champagne : une flûte, des bulles qui montent ── */
I.champagne = dessiner("champagne", (d) => {
  const verre = "M11.4 2.6H20.6L20.2 15.6C20 18.6 18.4 20.4 16 20.4C13.6 20.4 12 18.6 11.8 15.6Z";
  d.vol(verre, M.verre, { lx: 0.3, ly: 0.2, rimOp: 0.4 });
  d.vol("M11.6 7.4H20.4L20.2 15.6C20 18.6 18.4 20.4 16 20.4C13.6 20.4 12 18.6 11.8 15.6Z", { hi: "#FFF6C8", mid: "#F4D46A", lo: "#C99A22", rim: "#A87A12", rimOp: 0.4 }, { lx: 0.35, ly: 0.3 });
  d.vol(ell(16, 7.4, 4.4, 0.9), { hi: "#FFFFFF", mid: "#FFF8E0", lo: "#F2E2A8" }, { rim: false });
  const r = hasard(8);
  for (let i = 0; i < 12; i++) d.aplat(ell(13 + r() * 6, 9 + r() * 10, 0.35 + r() * 0.25, 0.35 + r() * 0.25), "#FFFFFF", 0.85);
  for (const [x, y, rr] of [[22.6, 4, 0.7], [24, 1.6, 0.5], [9.6, 4.6, 0.6]]) d.aplat(ell(x, y, rr, rr), "#F2D46A", 0.8);
  d.vol(capsule(16, 20.2, 16, 27.4, 0.7), M.verre, { lx: 0.3, ly: 0.3 });
  d.vol(ell(16, 28, 5.6, 1.8), M.verre, { lx: 0.3, ly: 0.3 });
  d.filet("M12.8 4L13.2 15", "#FFFFFF", 0.8, 0.85, 0.25);
});

/* ── Smoothie : grand verre rose épais, paille, framboise et myrtille ── */
I.smoothie = dessiner("smoothie", (d) => {
  const rose = { hi: "#FFD2E0", mid: "#F06A96", lo: "#B02A5E", rim: "#8E1A48", rimOp: 0.45 };
  d.vol(capsule(19.6, 1.6, 15.6, 14, 0.9), { hi: "#FFFFFF", mid: "#F2EEF8", lo: "#C8BED8" }, { rim: false, lx: 0.3, ly: 0.3 });
  d.trait("M19.2 2.8L18.2 5.8", "#8B5CF6", 1.6, 0.9);
  const verre = "M7.6 7.6H24.4L22.6 28.4Q16 30.4 9.4 28.4Z";
  d.vol(verre, M.verre, { lx: 0.3, ly: 0.2, rimOp: 0.4 });
  const jus = "M8.1 11H23.9L22.6 28.4Q16 30.4 9.4 28.4Z";
  d.vol(jus, rose, { lx: 0.35, ly: 0.25 });
  d.vol(ell(16, 11, 7.9, 1.4), { hi: "#FFE6EE", mid: "#F8A6C0", lo: "#E07098" }, { rim: false });
  d.filet("M10 13L11.2 26.4", "#FFFFFF", 0.9, 0.7, 0.3);
  const r = hasard(2);
  dans(d, jus, () => { for (let i = 0; i < 12; i++) d.aplat(ell(9 + r() * 14, 13 + r() * 14, 0.3, 0.3), "#7A1238", 0.5); });
  sphere(d, 11.6, 8.4, 2.4, { hi: "#FF9AB0", mid: "#E0284E", lo: "#8E0A2A" });
  sphere(d, 21.4, 8.6, 1.8, { hi: "#9A8AE0", mid: "#4A3A9C", lo: "#22184E" });
});

/* ── Tarama : crème rose pâle dans un petit bol, un bout de pain grillé ── */
I.tarama = dessiner("tarama", (d) => {
  d.vol(arrondi([[17.6, 9], [28.6, 6.4], [30, 13], [19, 15.6]], 1.4), { hi: "#FFE0A6", mid: "#E2A050", lo: "#A8641E", rim: "#86480E", rimOp: 0.45 }, { lx: 0.35, ly: 0.3 });
  d.vol(arrondi([[18.4, 9.6], [28, 7.2], [28.6, 9.6], [19, 12]], 1), { hi: "#FFF6DC", mid: "#F6E2B6", lo: "#D9BC80" }, { rim: false });
  d.vol(ell(15, 19.4, 11.6, 3.6), { hi: "#D2CADE", mid: "#B4A9C4", lo: "#8C819E" }, { rim: false });
  d.vol("M3.4 19.4C3.4 25.4 8.6 29.4 15 29.4C21.4 29.4 26.6 25.4 26.6 19.4C23 22 7 22 3.4 19.4Z", M.ceramique, { ly: 0.1 });
  const creme = "M5 19.6C5.6 15.6 9.4 13.4 13.4 13.6C13 11.6 14.6 10.4 16 11.2C17 11.8 16.8 13 16.2 13.6C20.6 14 24.4 16.4 25 19.6C21 22 9 22 5 19.6Z";
  d.vol(creme, { hi: "#FFF2F2", mid: "#F8C2C6", lo: "#D8888E", rim: "#BC6C74", rimOp: 0.45 }, { lx: 0.32, ly: 0.25 });
  d.trait("M8.4 18Q15 15.4 21.6 18.2", "#E6A0A6", 0.5, 0.7);
  reflet(d, creme, 10.6, 15.6, 1.8, 0.9, -20, 0.7);
});

export default I;
