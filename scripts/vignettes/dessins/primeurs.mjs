// Extension de la banque (2026-11-30) : fruits, légumes, champignons, graines.
// Dessinés à l'avance pour que les prochains lots de recettes trouvent leur vignette.
import { M, dessiner, feuille, nervure, ell, capsule, arrondi, lisse, hasard, mix, boite } from "../kit.mjs";
import { assombrir, bosses, dans, sphere } from "../modeles.mjs";
import { lireFluent, recolorer, hslVersHex as H } from "../fluent.mjs";

const I = {};
const reflet = (d, f, cx, cy, rx, ry, deg = -30, op = 0.55) => d.reflet(f, ell(cx, cy, rx, ry, deg), op, 0.45);

/* ── Artichaut : bractées en écailles, pointes violines, tige coupée ── */
I.artichaut = dessiner("artichaut", (d) => {
  d.brut('<g transform="translate(3.4 3.2) scale(0.79)">');
  const b = { hi: "#DDEBBE", mid: "#8DAE66", lo: "#4D6C38", rim: "#3A5428", rimOp: 0.5 };
  d.vol(capsule(16, 30, 16, 23, 2, 2.4), { hi: "#D9E6B4", mid: "#9DB878", lo: "#61804A" }, { lx: 0.3, ly: 0.3 });
  d.vol(ell(16, 30.1, 2, 0.7), { hi: "#F4F8E0", mid: "#DCE8B8", lo: "#B6CC8A" }, { rim: false });
  const rangs = [[16.2, 9, 7.6, [[0, 0]]], [15.2, 12, 8.6, [[-4, -16], [4, 16]]], [19.6, 15, 9.6, [[-7.4, -30], [0, 0], [7.4, 30]]], [23.8, 16, 9.4, [[-9, -48], [-3.2, -14], [3.2, 14], [9, 48]]]];
  for (const [y, W, L, pos] of rangs) for (const [dx, deg] of pos) {
    const o = { x: 16 + dx, y, L, W, deg, ventre: 0.4, rond: 0.75, pointe: 0.3 };
    const f = feuille(o);
    d.vol(f, b, { lx: 0.35, ly: 0.3 });
    dans(d, f, () => d.aplat(ell(16 + dx + Math.sin((deg * Math.PI) / 180) * L * 0.85, y - Math.cos((deg * Math.PI) / 180) * L * 0.85, W * 0.35, L * 0.22, deg), "#8E4B86", 0.6));
    d.trait(nervure({ ...o, de: 0.1, a: 0.6 }), "#EEF5D8", 0.4, 0.6);
  }
  d.brut("</g>");
});

/* ── Chou kale : deux feuilles frisées vert sombre, côtes claires ── */
I.kale = dessiner("kale", (d) => {
  for (const [x, deg, t] of [[18, 22, 0.15], [13, -16, 0]]) {
    const o = { x, y: 30, L: 27, W: 15, deg, ventre: 0.55, rond: 0.7, dents: 11, prof: 0.42, pointe: 0.06, plie: deg > 0 ? -0.6 : 0.6 };
    d.vol(feuille(o), t ? assombrir(M.vertFonce, t) : M.vertFonce, { lx: 0.35, ly: 0.25 });
    const f = feuille(o);
    dans(d, f, () => { for (const k of [0.25, 0.45, 0.65]) for (const s of [-1, 1]) { const a = (deg * Math.PI) / 180, py = 30 - Math.cos(a) * 27 * k, px = x + Math.sin(a) * 27 * k; d.trait(`M${px} ${py}q${s * 3} -1 ${s * 5.5} -3.4`, "#9ACB86", 0.45, 0.7); } });
    d.trait(nervure({ ...o, de: 0, a: 0.9 }), "#C9E6A6", 0.9, 0.9);
  }
});

/* ── Blettes : larges feuilles brillantes, une côte blanche et une rouge ── */
I.blette = dessiner("blette", (d) => {
  for (const [x, deg, cote, t] of [[19, 20, { hi: "#FFC2C6", mid: "#E0445E", lo: "#9A1E3E" }, 0.15], [13, -12, { hi: "#FFFFFF", mid: "#F2F1E2", lo: "#CFCDB0" }, 0]]) {
    const o = { x, y: 21, L: 19, W: 13, deg, ventre: 0.5, rond: 0.8, pointe: 0.12 };
    const f = feuille(o);
    d.vol(f, t ? assombrir(M.vertFonce, t) : M.vertFonce, { lx: 0.35, ly: 0.25 });
    dans(d, f, () => { for (const k of [0.3, 0.5, 0.7]) for (const s of [-1, 1]) { const a = (deg * Math.PI) / 180, py = 21 - Math.cos(a) * 19 * k, px = x + Math.sin(a) * 19 * k; d.trait(`M${px} ${py}q${s * 2.6} -0.6 ${s * 5} -3.2`, mix(cote.mid, "#3F7A3A", 0.4), 0.45, 0.7); } });
    reflet(d, f, x - 2.4, 9, 2, 3.4, deg);
    const a = (deg * Math.PI) / 180;
    d.vol(capsule(x - Math.sin(a) * 9, 30.4 + Math.cos(a) * 0, x + Math.sin(a) * 10, 21 - Math.cos(a) * 10, 1.6, 0.7), cote, { lx: 0.3, ly: 0.3 });
  }
});

/* ── Gombos : trois cosses effilées et côtelées, chapeau vert sombre ── */
I.gombo = dessiner("gombo", (d) => {
  for (const [x1, y1, x2, y2, t] of [[11, 6.4, 6.4, 28.4, 0.18], [21.6, 6, 26.4, 27.6, 0.18], [15.6, 5.4, 16.6, 29.6, 0]]) {
    const m = t ? assombrir(M.vertVif, t) : M.vertVif;
    const f = capsule(x1, y1, x2, y2, 2.9, 0.5);
    d.vol(f, m, { lx: 0.3, ly: 0.3 });
    dans(d, f, () => { for (const k of [-1.6, -0.5, 0.6, 1.7]) d.trait(`M${x1 + k} ${y1 + 2}L${x2 + k * 0.15} ${y2}`, mix(m.lo, "#000000", 0.1), 0.45, 0.6); });
    d.filet(`M${x1 - 1.4} ${y1 + 3}L${x2 - 0.4} ${y2 - 4}`, "#FFFFFF", 0.6, 0.6, 0.25);
    d.vol(ell(x1, y1 - 0.2, 2.9, 1.5, (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 90), M.vertFonce, { rim: false });
    d.vol(capsule(x1, y1 - 0.6, x1 + (x1 - x2) * 0.1, y1 - 2.8, 0.5), M.vertFonce, { rim: false });
  }
});

/* ── Fèves : une cosse ouverte, duvet blanc, trois fèves vert tendre ── */
I.feves = dessiner("feves", (d) => {
  const cosse = { hi: "#E9F7B8", mid: "#9ACD5A", lo: "#5A9230", rim: "#447424", rimOp: 0.5 };
  d.vol("M2.6 23.4C6 26.8 15 29 22.6 23.4C26.4 20.4 29 14.6 29.6 8.6C27 11.6 24.4 13.2 21 14.2C14 16.2 7.6 18.4 2.6 23.4Z", cosse, { lx: 0.35, ly: 0.3 });
  d.vol("M5.2 22.6C9 19.6 14.4 18 20.6 16.2C23.6 15.4 26 14 28 12C27 16.6 24.8 20 21.6 22.2C16 26 9 25.6 5.2 22.6Z", { hi: "#FFFFFF", mid: "#F6F8E8", lo: "#D9E2BE" }, { rim: false, lx: 0.5, ly: 0.4 });
  for (const [x, y, deg] of [[10.4, 21.6, -14], [16.4, 19.8, -20], [22.4, 17.2, -30]]) {
    const f = ell(x, y, 3.2, 2.5, deg);
    d.vol(f, { hi: "#E7F6C4", mid: "#A8D46E", lo: "#6A9A3C", rim: "#527E2C", rimOp: 0.45 }, { lx: 0.35, ly: 0.3 });
    d.trait(`M${x + 1.6} ${y - 1.6}q0.8 0.8 0.4 1.6`, "#4E7A2A", 0.5, 0.7);
    d.aplat(ell(x - 1, y - 0.9, 0.9, 0.5, deg), "#FFFFFF", 0.6);
  }
  d.trait("M3.4 23.2C7 20.4 13 18.4 20.8 16.4C24 15.6 26.6 14 28.8 11.2", "#477A24", 0.5, 0.6);
});

/* ── Tempeh : un pain de soja fermenté, coupé, les fèves se voient ── */
I.tempeh = dessiner("tempeh", (d) => {
  const blanc = { hi: "#FFFFFF", mid: "#F6EEDC", lo: "#D9C7A2" };
  const b = boite(14, 28, 15, 9, 7.4, 1.2);
  d.vol(b.gauche, { hi: "#F2E2BE", mid: "#E2CB98", lo: "#BFA16A" }, { rim: false, lx: 0.2 });
  d.vol(b.droite, { hi: "#EAD7AA", mid: "#D6B97C", lo: "#AE8C52" }, { rim: false, lx: 0.2 });
  d.vol(b.dessus, blanc, { rim: false, lx: 0.35, ly: 0.35 });
  const r = hasard(8);
  for (const face of [b.gauche, b.droite]) dans(d, face, () => { for (let i = 0; i < 26; i++) { const x = 1 + r() * 30, y = 13 + r() * 16; d.vol(ell(x, y, 1.15, 0.8, r() * 180), { hi: "#F6DCA6", mid: "#C99A52", lo: "#8E6428" }, { rim: false }); } });
  dans(d, b.dessus, () => { for (let i = 0; i < 10; i++) d.aplat(ell(4 + r() * 26, 10 + r() * 10, 1.2, 0.6, r() * 180), "#E6D2A6", 0.6); });
});

/* ── Figue : une entière violette, une ouverte, chair rose et graines ── */
I.figue = dessiner("figue", (d) => {
  const peau = { hi: "#B98BC0", mid: "#6B2E68", lo: "#3A1238", rim: "#2A0C28", rimOp: 0.55 };
  const entiere = "M12 4.6C13.6 4.6 13.8 7 14.4 8.2C18.6 11 20 15.4 19 19.2C18 23.4 14.6 25.2 11.4 25.2C7.6 25.2 4 22.6 4 18.4C4 14.2 6.6 10.8 9.6 8.4C10.2 7 10.4 4.6 12 4.6Z";
  d.vol(entiere, peau, { lx: 0.32, ly: 0.3 });
  reflet(d, entiere, 8.4, 13, 1.6, 3, -20);
  d.vol(capsule(12, 4.8, 12.6, 2.2, 0.55), M.oliveFonce, { rim: false });
  const moitie = "M22 12.6C26.8 12.6 29.6 17.4 29.6 22C29.6 26.8 26.2 29.8 22 29.8C17.8 29.8 14.4 26.8 14.4 22C14.4 17.4 17.2 12.6 22 12.6Z";
  d.vol(moitie, peau, { lx: 0.35, ly: 0.3 });
  const chair = ell(22, 22.4, 6.4, 6.6);
  d.vol(chair, { hi: "#FFF4E6", mid: "#F6D9C4", lo: "#D9A890" }, { rim: false, lx: 0.4, ly: 0.35 });
  d.vol(ell(22, 23, 4.6, 5), { hi: "#FF9A8E", mid: "#D63B53", lo: "#8E1636" }, { rim: false, lx: 0.45, ly: 0.4 });
  const r = hasard(4);
  for (let i = 0; i < 22; i++) { const a = r() * Math.PI * 2, k = Math.sqrt(r()) * 0.9; d.aplat(ell(22 + Math.cos(a) * 4 * k, 23 + Math.sin(a) * 4.4 * k, 0.32, 0.45, (a * 180) / Math.PI), "#FFE6A8", 0.95); }
});

/* ── Figues sèches : trois figues aplaties, rondes, dorées, une petite queue ── */
I["figue-seche"] = dessiner("figueseche", (d) => {
  const m = { hi: "#FBE2B0", mid: "#D49A52", lo: "#8A5420", rim: "#6A3C12", rimOp: 0.5 };
  const r = hasard(15);
  for (const [cx, cy, rr, deg, t] of [[21.4, 10.6, 6.6, 20, 0.18], [10.4, 12.6, 6.8, -15, 0.1], [16.4, 22.2, 7.6, 5, 0]]) {
    const f = bosses(cx, cy, rr, rr * 0.86, [[0.04, 5, r() * 6]], deg);
    d.vol(f, t ? assombrir(m, t) : m, { lx: 0.32, ly: 0.28 });
    dans(d, f, () => {
      for (let i = 0; i < 4; i++) { const a = r() * Math.PI * 2; d.trait(`M${cx} ${cy}q${Math.cos(a) * rr * 0.5} ${Math.sin(a) * rr * 0.3} ${Math.cos(a) * rr} ${Math.sin(a) * rr * 0.8}`, "#8A5420", 0.45, 0.4); }
      for (let i = 0; i < 18; i++) d.aplat(ell(cx + (r() - 0.5) * rr * 1.6, cy + (r() - 0.5) * rr * 1.4, 0.3, 0.3), "#FFF1D2", 0.6);
    });
    d.vol(ell(cx, cy + 0.4, rr * 0.22, rr * 0.16), { hi: "#B07A3E", mid: "#7A4818", lo: "#4E2A0A" }, { rim: false, lx: 0.6, ly: 0.6 });
    d.aplat(ell(cx - rr * 0.4, cy - rr * 0.4, rr * 0.26, rr * 0.15, -30), "#FFFFFF", 0.5);
    d.vol(capsule(cx + rr * 0.6, cy - rr * 0.6, cx + rr * 0.95, cy - rr * 0.95, 0.6, 0.4), M.boisFonce, { rim: false });
  }
});

/* ── Kaki : rond aplati orange vif, calice de quatre sépales ── */
I.kaki = dessiner("kaki", (d) => {
  const m = { hi: "#FFD08A", mid: "#FA7C1E", lo: "#C0420C", rim: "#9E3008", rimOp: 0.5 };
  const f = bosses(16, 18.4, 12.6, 10.6, [[0.03, 4, 0.8]]);
  d.vol(f, m, { lx: 0.32, ly: 0.3 });
  dans(d, f, () => { for (const k of [-6, 0, 6]) d.trait(`M${16 + k} 9.4Q${16 + k * 1.6} 18 ${16 + k} 28.6`, "#D85A14", 0.5, 0.35); });
  reflet(d, f, 10.6, 14.4, 3.2, 2, -25, 0.6);
  const s = { hi: "#B9D27A", mid: "#5F7E30", lo: "#36501A", rim: "#2A3E12", rimOp: 0.5 };
  for (const deg of [-62, -18, 22, 66]) d.vol(feuille({ x: 16, y: 9.6, L: 7, W: 4.6, deg: deg + 180 + (deg < 0 ? -40 : 40), ventre: 0.45, rond: 0.8, pointe: 0.25 }), s, { lx: 0.35, ly: 0.3 });
  d.vol(capsule(16, 9.4, 16.8, 5.4, 0.8), M.boisFonce, { rim: false });
});

/* ── Litchis : coques rouges bosselées, un pelé blanc nacré ── */
I.litchi = dessiner("litchi", (d) => {
  const rouge = { hi: "#FF9E9A", mid: "#D3304A", lo: "#86122E", rim: "#6A0A24", rimOp: 0.5 };
  const r = hasard(9);
  for (const [cx, cy, rr, t] of [[20.6, 11.6, 7.2, 0.15], [9.6, 16.4, 6.8, 0]]) {
    const f = ell(cx, cy, rr, rr * 0.96);
    d.vol(f, t ? assombrir(rouge, t) : rouge, { lx: 0.32, ly: 0.3 });
    dans(d, f, () => { for (let i = 0; i < 26; i++) { const x = cx - rr + r() * rr * 2, y = cy - rr + r() * rr * 2; d.aplat(ell(x, y, 0.75, 0.6), "#FFB3A8", 0.45); d.aplat(ell(x + 0.3, y + 0.4, 0.6, 0.45), "#6A0A24", 0.45); } });
    d.vol(capsule(cx, cy - rr + 0.4, cx + 1, cy - rr - 2.4, 0.5), M.boisFonce, { rim: false });
  }
  // le litchi pelé, posé dans sa coque ouverte
  const p = ell(21, 22.4, 6, 5.6);
  d.vol(p, { hi: "#FFFFFF", mid: "#F4F0E8", lo: "#CFC7B8", rim: "#B1A894", rimOp: 0.45 }, { lx: 0.32, ly: 0.28 });
  d.path(p, d.rad([[0, "#FFFFFF", 0], [1, "#E8E2F0", 0.6]], { cx: 0.5, cy: 0.5, r: 0.6 }));
  d.aplat(ell(18.8, 19.8, 1.8, 1, -30), "#FFFFFF", 0.95);
  const coque = bosses(21, 26.8, 7, 3.6, [[0.04, 14, 0]]);
  const demi = `M13.8 24.4C13.8 28.6 17 30.6 21 30.6C25 30.6 28.2 28.6 28.2 24.4C25 26.6 17 26.6 13.8 24.4Z`;
  d.vol(demi, rouge, { lx: 0.3, ly: 0.2 });
  dans(d, demi, () => { for (let i = 0; i < 14; i++) d.aplat(ell(14.6 + r() * 13, 25.6 + r() * 4.6, 0.7, 0.55), "#FFB3A8", 0.45); });
  d.trait("M13.8 24.4C17 26.6 25 26.6 28.2 24.4", "#FFE2DA", 0.5, 0.8);
  void coque;
});

/* ── Papaye : une moitié, chair orange, graines noires dans le creux ── */
I.papaye = dessiner("papaye", (d) => {
  const peau = "M16 3C22.6 3 27 9 27.6 15.6C28.4 23.4 23.8 29.4 16 29.4C8.2 29.4 3.6 23.4 4.4 15.6C5 9 9.4 3 16 3Z";
  d.vol(peau, { hi: "#E8F2A0", mid: "#9DBF3E", lo: "#5E8420", rim: "#46661A", rimOp: 0.5 }, { lx: 0.3, ly: 0.3 });
  const chair = "M16 4.6C21.6 4.6 25.4 9.8 25.9 15.8C26.6 22.6 22.6 27.8 16 27.8C9.4 27.8 5.4 22.6 6.1 15.8C6.6 9.8 10.4 4.6 16 4.6Z";
  d.vol(chair, { hi: "#FFD39A", mid: "#FF8A3C", lo: "#D9561E", rim: "#B8401A", rimOp: 0.4 }, { lx: 0.38, ly: 0.32 });
  const creux = "M16 9.6C18.6 9.6 20.4 13 20.4 17C20.4 21.4 18.6 24 16 24C13.4 24 11.6 21.4 11.6 17C11.6 13 13.4 9.6 16 9.6Z";
  d.vol(creux, { hi: "#FFB06A", mid: "#E86A26", lo: "#A8401A" }, { rim: false, lx: 0.6, ly: 0.6 });
  const r = hasard(5);
  dans(d, creux, () => { for (let i = 0; i < 22; i++) { const x = 12.4 + r() * 7.2, y = 10.6 + r() * 12.6; d.vol(ell(x, y, 1, 1), M.noir, { rim: false, lx: 0.3, ly: 0.3 }); d.aplat(ell(x - 0.3, y - 0.35, 0.3, 0.2), "#FFFFFF", 0.7); } });
  d.trait("M9.4 8.6C8 11 7.4 13.6 7.4 16", "#FFE6C2", 0.6, 0.8);
});

/* ── Physalis : une baie orange dans sa lanterne de papier ouverte ── */
I.physalis = dessiner("physalis", (d) => {
  const papier = { hi: "#FFF4D8", mid: "#E9CF96", lo: "#B9965A", rim: "#9C7A42", rimOp: 0.45 };
  for (const [deg, L, t] of [[-130, 14, 0.18], [130, 14, 0.18], [-60, 13, 0.08], [60, 13, 0.08], [180, 12.4, 0.12]]) {
    const o = { x: 16, y: 13.4, L, W: 9.4, deg, ventre: 0.5, rond: 0.7, pointe: 0.2 };
    d.vol(feuille(o), assombrir(papier, t), { lx: 0.35, ly: 0.3 });
    d.trait(nervure({ ...o, a: 0.85 }), "#C9A66A", 0.45, 0.7);
    for (const k of [-1, 1]) d.trait(nervure({ ...o, deg: deg + k * 14, L: L * 0.85, a: 0.8 }), "#D6B880", 0.35, 0.55);
  }
  d.vol(capsule(16, 13, 15.2, 4.2, 0.7), M.boisFonce, { rim: false });
  sphere(d, 16.4, 18.8, 6.4, { hi: "#FFE38A", mid: "#FBA21E", lo: "#D2650E", rim: "#A84A08", rimOp: 0.5 }, { brillance: 0.7 });
});

/* ── Groseilles : une grappe de baies rouges translucides sur leur rafle ── */
I.groseille = dessiner("groseille", (d) => {
  const baie = { hi: "#FFC2BC", mid: "#E8263C", lo: "#9A0A24", rim: "#7A061C", rimOp: 0.45 };
  d.trait("M8 2.6C11 4 13 7 14.6 11C16.4 15.6 18 20 21.6 25", "#6E7A3A", 0.8);
  d.vol(feuille({ x: 9, y: 4, L: 9, W: 8, deg: -70, ventre: 0.5, rond: 0.7, dents: 5, prof: 0.3 }), M.vert, { lx: 0.35, ly: 0.25 });
  const pos = [[12.2, 8.4, 2.6], [17, 9.6, 2.6], [10.6, 13.2, 2.8], [15.6, 14.4, 2.9], [20.6, 15, 2.8], [13.6, 19.2, 3], [18.8, 20.2, 3], [23.4, 21, 2.7], [16.6, 24.8, 3], [21.6, 26.4, 2.9]];
  for (const [x, y, rr] of pos) {
    const f = ell(x, y, rr, rr);
    d.vol(f, baie, { lx: 0.35, ly: 0.35 });
    d.path(f, d.rad([[0.4, "#FF6A6A", 0], [1, "#FF8A80", 0.35]], { cx: 0.6, cy: 0.65, r: 0.6 }));
    d.aplat(ell(x - rr * 0.35, y - rr * 0.4, rr * 0.28, rr * 0.18, -30), "#FFFFFF", 0.85);
    d.aplat(ell(x + rr * 0.15, y + rr * 0.1, rr * 0.12, rr * 0.12), "#7A061C", 0.5);
  }
});

/* ── Cassis : baies noires bleutées en grappe, une feuille dentée ── */
I.cassis = dessiner("cassis", (d) => {
  const baie = { hi: "#8A7AA6", mid: "#2E1F44", lo: "#120A1E", rim: "#0A0612", rimOp: 0.6 };
  const o = { x: 22, y: 14, L: 13, W: 13, deg: 40, ventre: 0.45, rond: 0.6, dents: 5, prof: 0.28, pointe: 0.18 };
  d.vol(feuille(o), M.vert, { lx: 0.35, ly: 0.25 });
  for (const dg of [0, -38, 38]) d.trait(nervure({ ...o, deg: o.deg + dg, a: 0.7 }), "#D2F0AA", 0.45, 0.7);
  d.trait("M5 4C9 6 12 9 13.4 13C14.6 16.6 15.6 21 17 26", "#5E6A30", 0.75);
  for (const [x, y, rr] of [[11.6, 11.4, 3.4], [7.6, 16.6, 3.6], [14.6, 17.6, 3.8], [10.4, 22.6, 3.9], [17.6, 24, 3.8], [12.6, 28, 2.8]]) {
    const f = ell(x, y, rr, rr);
    d.vol(f, baie, { lx: 0.32, ly: 0.32 });
    d.aplat(ell(x - rr * 0.35, y - rr * 0.38, rr * 0.3, rr * 0.18, -30), "#D8CCF2", 0.7);
    d.aplat(ell(x + rr * 0.1, y + rr * 0.55, rr * 0.18, rr * 0.12), "#6A5A3A", 0.8);
  }
});

/* ── Mûre : une baie faite de petites drupes noires, une feuille ── */
I.mure = dessiner("mure", (d) => {
  const o = { x: 9, y: 26, L: 14, W: 10, deg: -40, ventre: 0.45, rond: 0.7, dents: 6, prof: 0.25, pointe: 0.15 };
  d.vol(feuille(o), M.vert, { lx: 0.35, ly: 0.25 });
  d.trait(nervure({ ...o, a: 0.8 }), "#D2F0AA", 0.45, 0.7);
  const drupe = { hi: "#B590C6", mid: "#3E1A4E", lo: "#14061C", rim: "#0A0210", rimOp: 0.5 };
  const pts = [];
  for (let j = 0; j < 6; j++) { const y = 10.4 + j * 3, w = 5.6 * Math.pow(Math.sin(Math.PI * (j + 0.5) / 6), 0.6); const n = Math.max(2, Math.round(w / 1.55)); for (let i = 0; i < n; i++) pts.push([18.6 - w + (i + 0.5) * ((2 * w) / n), y]); }
  for (const [x, y] of pts) { d.vol(ell(x, y, 2, 1.85), drupe, { lx: 0.32, ly: 0.32 }); d.aplat(ell(x - 0.7, y - 0.7, 0.55, 0.38, -30), "#FFFFFF", 0.65); }
  for (const deg of [-50, 0, 50]) d.vol(feuille({ x: 18.6, y: 8.6, L: 3.6, W: 2, deg: deg + 180 + (deg ? (deg > 0 ? 60 : -60) : 0), pointe: 0.4 }), M.vertFonce, { rim: false });
  d.vol(capsule(18.6, 8.4, 19.8, 4, 0.6), M.oliveFonce, { rim: false });
});

/* ── Mirabelles : petites prunes jaune doré tachées de rouge ── */
I.mirabelle = dessiner("mirabelle", (d) => {
  const m = { hi: "#FFF6A8", mid: "#F5C424", lo: "#C98A0E", rim: "#A86E08", rimOp: 0.5 };
  const r = hasard(12);
  for (const [cx, cy, rr, t] of [[21, 11, 6, 0.15], [10.4, 13.4, 6.2, 0.08], [16.4, 22.2, 6.8, 0]]) {
    const f = ell(cx, cy, rr, rr * 0.95);
    d.vol(f, t ? assombrir(m, t) : m, { lx: 0.32, ly: 0.3 });
    dans(d, f, () => { d.halo(ell(cx + rr * 0.45, cy + rr * 0.35, rr * 0.6, rr * 0.5), "#E8601E", 0.45, rr * 0.25); for (let i = 0; i < 10; i++) d.aplat(ell(cx + (r() - 0.1) * rr, cy + (r() - 0.1) * rr, 0.25, 0.25), "#D04A18", 0.4); });
    d.trait(`M${cx + rr * 0.1} ${cy - rr}Q${cx + rr * 0.55} ${cy} ${cx + rr * 0.1} ${cy + rr * 0.95}`, "#D99A10", 0.45, 0.5);
    d.aplat(ell(cx - rr * 0.38, cy - rr * 0.38, rr * 0.28, rr * 0.17, -30), "#FFFFFF", 0.65);
    d.vol(capsule(cx + rr * 0.1, cy - rr + 0.4, cx + rr * 0.3, cy - rr - 2.2, 0.45), M.boisFonce, { rim: false });
  }
});

/* ── Coing : la poire de Fluent, en jaune duveteux ── */
I.coing = recolorer(lireFluent("pear"), (hex, [h, s, l]) => (h > 60 && h < 160 && s > 0.3 ? H(52 + (h - 90) * 0.2, Math.min(1, s * 0.95), Math.min(0.9, l * 1.05)) : null));

/* ── Baies de goji : petites baies oblongues rouge orangé ── */
I["baies-goji"] = dessiner("goji", (d) => {
  const m = { hi: "#FFB08A", mid: "#EE4A26", lo: "#A41E12", rim: "#82140C", rimOp: 0.5 };
  const r = hasard(21);
  for (const [x, y, deg] of [[9, 9, 30], [16, 7.6, -20], [23, 10, 60], [6.6, 16, -50], [13.4, 14, 10], [20.6, 16, 40], [26, 17.6, -30], [9.4, 22.4, 70], [16, 21, -10], [22.6, 23.6, 20], [13, 27.4, -60], [19.6, 27.6, 80]]) {
    const f = bosses(x, y, 3.3, 1.7, [[0.05, 6, r() * 6]], deg);
    d.vol(f, r() > 0.5 ? m : assombrir(m, 0.12), { lx: 0.35, ly: 0.3 });
    d.trait(`M${x - Math.cos((deg * Math.PI) / 180) * 2} ${y - Math.sin((deg * Math.PI) / 180) * 2}l${Math.cos((deg * Math.PI) / 180) * 1.6} ${Math.sin((deg * Math.PI) / 180) * 1.6 + 0.4}`, "#7A0E08", 0.4, 0.5);
    d.aplat(ell(x - 0.6, y - 0.6, 1, 0.4, deg), "#FFFFFF", 0.55);
  }
});

/* ── Pignons de pin : un petit tas de grains ivoire allongés, une pomme de pin ── */
I.pignons = dessiner("pignons", (d) => {
  const grain = { hi: "#FFFDF0", mid: "#F2E0B2", lo: "#C4A468", rim: "#A4864A", rimOp: 0.45 };
  d.halo(ell(16, 25.6, 12, 2.6), "#7A5A2A", 0.25, 0.9);
  const r = hasard(2);
  const pts = [];
  for (let i = 0; i < 26; i++) { const x = 5 + r() * 22; const top = 25.6 - 15 * Math.max(0, 1 - Math.pow((x - 16) / 11.5, 2)); pts.push([x, top + 1 + r() * (25.6 - top)]); }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of pts) {
    const deg = r() * 180;
    const f = bosses(x, y, 2.7, 1.35, [[0.1, 1, 0]], deg);
    d.vol(f, grain, { lx: 0.35, ly: 0.3 });
    d.aplat(ell(x + Math.cos((deg * Math.PI) / 180) * 2.2, y + Math.sin((deg * Math.PI) / 180) * 2.2, 0.5, 0.35), "#B88A3A", 0.8);
    d.aplat(ell(x - 0.5, y - 0.4, 1.1, 0.35, deg), "#FFFFFF", 0.7);
  }
});

/* ── Graines de tournesol : rayées noir et gris, quelques amandes décortiquées ── */
I["graines-tournesol"] = dessiner("tournesol", (d) => {
  const coque = { hi: "#8E8A9A", mid: "#2E2C38", lo: "#121018", rim: "#08070C", rimOp: 0.5 };
  const amande = { hi: "#FFFDF2", mid: "#EADFC2", lo: "#BBA87E", rim: "#9A8658", rimOp: 0.45 };
  const graine = (x, y, deg, m, raye) => {
    const o = { x, y: y + 4.4, L: 8.8, W: 4.6, deg, ventre: 0.6, rond: 0.85, pointe: 0.3 };
    const f = feuille(o);
    d.vol(f, m, { lx: 0.35, ly: 0.3 });
    if (raye) dans(d, f, () => { for (const k of [-1.3, 0, 1.3]) d.trait(nervure({ ...o, x: x + k * Math.cos((deg * Math.PI) / 180), y: o.y + k * Math.sin((deg * Math.PI) / 180), de: 0.05, a: 0.95 }), "#D9D6E2", 0.45, 0.75); });
    d.aplat(ell(x - 0.9, y - 0.4, 0.5, 1.4, deg), "#FFFFFF", 0.45);
  };
  for (const [x, y, deg] of [[8, 6, -30], [16, 4.6, 10], [24, 7, 40], [6.6, 15.4, 20], [14, 14, -50], [22.6, 15.6, 70], [10, 23, 80]]) graine(x, y, deg, coque, true);
  for (const [x, y, deg] of [[17.6, 22.6, -20], [24.4, 24, 30], [13.4, 27.4, -70]]) graine(x, y, deg, amande, false);
});

/* ── Graines de lin : un petit tas de graines brunes et brillantes ── */
I["graines-lin"] = dessiner("lin", (d) => {
  const m = { hi: "#E4A56E", mid: "#9A5426", lo: "#5A2A0E", rim: "#3E1A06", rimOp: 0.5 };
  d.halo(ell(16, 25, 12.6, 3), "#5A2A0E", 0.3, 0.9);
  const r = hasard(17);
  const pts = [];
  for (let i = 0; i < 150; i++) { const x = 4 + r() * 24; const top = 25 - 15 * Math.pow(Math.max(0, 1 - Math.pow((x - 16) / 12, 2)), 0.8); const y = top + r() * (26 - top); pts.push([x, y]); }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of pts) { const deg = r() * 180; d.vol(ell(x, y, 1.15, 0.62, deg), r() > 0.4 ? m : assombrir(m, 0.2), { rim: false, lx: 0.3, ly: 0.3 }); d.aplat(ell(x - 0.3, y - 0.2, 0.4, 0.18, deg), "#FFE2C2", 0.75); }
});

/* ── Graines de pavot : une capsule gris-vert à couronne, un tas de graines bleutées ── */
I["graines-pavot"] = dessiner("pavot", (d) => {
  const capsuleM = { hi: "#E2EBD2", mid: "#9DB08C", lo: "#5E6E52", rim: "#46543C", rimOp: 0.5 };
  d.vol(capsule(19, 30, 20.6, 17, 0.8), M.oliveFonce, { rim: false });
  const c = ell(20.6, 11.6, 7.4, 6.8);
  d.vol(c, capsuleM, { lx: 0.32, ly: 0.3 });
  dans(d, c, () => { for (const k of [-4, -1.4, 1.4, 4]) d.trait(`M${20.6 + k} 5Q${20.6 + k * 1.5} 11.6 ${20.6 + k} 18.4`, "#7E8E70", 0.45, 0.6); });
  reflet(d, c, 17.6, 8.6, 1.8, 1.2);
  d.vol(ell(20.6, 5, 4.4, 1.6), { hi: "#C9D6B4", mid: "#7E8E66", lo: "#4E5A3E" }, { rim: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; d.trait(`M20.6 5L${20.6 + Math.cos(a) * 4} ${5 + Math.sin(a) * 1.4}`, "#3E4A30", 0.45, 0.8); }
  const r = hasard(6);
  d.halo(ell(10, 26.6, 8, 2), "#2A2840", 0.3, 0.8);
  for (let i = 0; i < 140; i++) { const x = 2.6 + r() * 15; const top = 26.6 - 6 * Math.max(0, 1 - Math.pow((x - 10) / 7.4, 2)); const y = top + r() * (27 - top); d.aplat(ell(x, y, 0.42, 0.38), r() > 0.5 ? "#4E5A7A" : r() > 0.3 ? "#2A2E44" : "#8C96B4", 1); }
});

/* ── Pousses de bambou : une pousse conique en gaines superposées, une tranche ── */
I["pousses-bambou"] = dessiner("bambou", (d) => {
  const gaine = { hi: "#FFF3C8", mid: "#E9CF86", lo: "#B39248", rim: "#94742E", rimOp: 0.45 };
  for (let k = 0; k < 6; k++) {
    const y = 29 - k * 4, w = 9 - k * 1.3;
    const f = `M${15 - w} ${y}C${15 - w} ${y - 3} ${15 - w * 0.4} ${y - 6.4} ${15} ${y - 7.4}C${15 + w * 0.4} ${y - 6.4} ${15 + w} ${y - 3} ${15 + w} ${y}Q15 ${y + 1.6} ${15 - w} ${y}Z`;
    d.vol(f, assombrir(gaine, 0.04 * k), { lx: 0.32, ly: 0.3 });
    dans(d, f, () => d.aplat(ell(15, y - 6.8, w * 0.5, 1.6), "#A0662C", 0.55));
  }
  const t = ell(24.6, 25.6, 5.4, 3.6, -10);
  d.vol(ell(24.6, 26.6, 5.4, 3.6, -10), { hi: "#D9BC7A", mid: "#C2A060", lo: "#9A7A40" }, { rim: false });
  d.vol(t, { hi: "#FFFDF0", mid: "#F6EDC8", lo: "#D9C896" }, { lx: 0.4, ly: 0.35 });
  dans(d, t, () => { for (const k of [0.8, 0.55, 0.3]) d.trait(ell(24.6, 25.6, 5.4 * k, 3.6 * k, -10), "#E2CC90", 0.45, 0.85); for (const y of [23.4, 25.6, 27.6]) d.trait(`M20 ${y}h9`, "#E8D8A6", 0.35, 0.7); });
});

/* ── Wasabi : une noix de pâte vert tendre, et la racine ── */
I.wasabi = dessiner("wasabi", (d) => {
  d.vol(ell(16, 24, 12.4, 4.6), { hi: "#D2CADE", mid: "#B4A9C4", lo: "#8C819E" }, { rim: false });
  d.vol(ell(16, 22.8, 12.4, 4.4), M.ceramique, { lx: 0.35, ly: 0.3 });
  const pate = "M7.4 21.6C7.6 16 10.6 12.4 14 11.2C13.6 8.6 15.6 6.4 17.6 7.6C18.8 8.4 18.4 10.2 17.4 11C21.6 12 24.6 16.2 24.6 21.6C20.6 24 11.4 24 7.4 21.6Z";
  d.vol(pate, { hi: "#F2FBC8", mid: "#B0D464", lo: "#6A9232", rim: "#527626", rimOp: 0.45 }, { lx: 0.32, ly: 0.25 });
  d.trait("M10.4 18.6Q16 15.6 21.6 18.8", "#8AB04A", 0.55, 0.7);
  d.trait("M11.6 15.2Q15.6 13 19.4 15.4", "#8AB04A", 0.5, 0.6);
  reflet(d, pate, 12.6, 14, 1.8, 1, -30, 0.7);
});

/* ── Cèpe : pied blanc ventru, chapeau brun brillant ── */
I.cepe = dessiner("cepe", (d) => {
  for (const [cx, s, t] of [[22.4, 0.72, 0.15], [13, 1, 0]]) {
    const pied = `M${cx - 4.4 * s} ${29.6}C${cx - 6.4 * s} ${24} ${cx - 5 * s} ${18} ${cx - 3.2 * s} ${15.4 + (1 - s) * 8}H${cx + 3.2 * s}C${cx + 5 * s} ${18} ${cx + 6.4 * s} ${24} ${cx + 4.4 * s} 29.6Q${cx} 31 ${cx - 4.4 * s} 29.6Z`;
    d.vol(pied, assombrir({ hi: "#FFFFFF", mid: "#F4EDDC", lo: "#CDBC98", rim: "#AE9A72", rimOp: 0.45 }, t), { lx: 0.3, ly: 0.3 });
    dans(d, pied, () => { for (let i = 0; i < 5; i++) d.trait(`M${cx - 4 * s + i * 2 * s} ${18 + (1 - s) * 8}q0.4 3 -0.2 6`, "#D9C9A6", 0.4, 0.7); });
    const top = 3.6 + (1 - s) * 9;
    const chap = `M${cx - 10.6 * s} ${top + 12.6 * s}C${cx - 11 * s} ${top + 3 * s} ${cx - 5 * s} ${top} ${cx} ${top}C${cx + 5 * s} ${top} ${cx + 11 * s} ${top + 3 * s} ${cx + 10.6 * s} ${top + 12.6 * s}C${cx + 6 * s} ${top + 14.6 * s} ${cx - 6 * s} ${top + 14.6 * s} ${cx - 10.6 * s} ${top + 12.6 * s}Z`;
    d.vol(chap, assombrir({ hi: "#E9B07A", mid: "#9C5626", lo: "#5A2C0E", rim: "#3E1C06", rimOp: 0.5 }, t), { lx: 0.32, ly: 0.25 });
    d.reflet(chap, ell(cx - 4 * s, top + 4 * s, 3.4 * s, 1.6 * s, -15), 0.5, 0.6);
    d.trait(`M${cx - 10 * s} ${top + 12.4 * s}C${cx - 5 * s} ${top + 14 * s} ${cx + 5 * s} ${top + 14 * s} ${cx + 10 * s} ${top + 12.4 * s}`, "#F2D6A0", 0.5, 0.7);
  }
});

/* ── Girolles : chapeaux en entonnoir jaune d'or, lames qui descendent sur le pied ── */
I.girolle = dessiner("girolle", (d) => {
  const m = { hi: "#FFF0A6", mid: "#F4B42E", lo: "#C47A10", rim: "#A2600A", rimOp: 0.5 };
  for (const [cx, cy, s, deg, t] of [[21.6, 11.6, 0.85, 18, 0.15], [11.6, 13.4, 1, -12, 0]]) {
    d.groupe(`transform="rotate(${deg} ${cx} ${cy})"`, () => {
      const mm = t ? assombrir(m, t) : m;
      const f = `M${cx - 9 * s} ${cy - 3 * s}C${cx - 8 * s} ${cy - 6.4 * s} ${cx + 8 * s} ${cy - 6.4 * s} ${cx + 9 * s} ${cy - 3 * s}C${cx + 7 * s} ${cy + 1 * s} ${cx + 2.6 * s} ${cy + 4 * s} ${cx + 2 * s} ${cy + 15 * s}Q${cx} ${cy + 16.4 * s} ${cx - 2 * s} ${cy + 15 * s}C${cx - 2.6 * s} ${cy + 4 * s} ${cx - 7 * s} ${cy + 1 * s} ${cx - 9 * s} ${cy - 3 * s}Z`;
      d.vol(f, mm, { lx: 0.35, ly: 0.25 });
      dans(d, f, () => { for (let i = -3; i <= 3; i++) d.trait(`M${cx + i * 2.4 * s} ${cy - 2 * s}Q${cx + i * 0.9 * s} ${cy + 4 * s} ${cx + i * 0.3 * s} ${cy + 10 * s}`, mix(mm.lo, "#7A4206", 0.3), 0.4, 0.6); });
      d.vol(ell(cx, cy - 3.6 * s, 8.6 * s, 2.6 * s), { hi: "#FFE68A", mid: "#E8A228", lo: "#B06E0E" }, { rim: false, lx: 0.5, ly: 0.65 });
      d.trait(`M${cx - 8.4 * s} ${cy - 3.4 * s}Q${cx} ${cy - 6.4 * s} ${cx + 8.4 * s} ${cy - 3.4 * s}`, "#FFF6C8", 0.5, 0.8);
    });
  }
});

/* ── Truffe : une noire bosselée, une tranche marbrée ── */
I.truffe = dessiner("truffe", (d) => {
  const m = { hi: "#6E6070", mid: "#2A2028", lo: "#0E0A0E", rim: "#060406", rimOp: 0.6 };
  const f = bosses(12.6, 13.4, 9.6, 9, [[0.05, 6, 0.4], [0.03, 11, 1]]);
  d.vol(f, m, { lx: 0.3, ly: 0.28 });
  const r = hasard(14);
  dans(d, f, () => { for (let i = 0; i < 60; i++) { const x = 3 + r() * 19, y = 4 + r() * 18; d.path(`M${x} ${y - 0.7}L${x + 0.7} ${y + 0.5}H${x - 0.7}Z`, r() > 0.5 ? "#7E707E" : "#050305", ' fill-opacity="0.6"'); } });
  d.reflet(f, ell(8.6, 8.6, 2.6, 1.6, -35), 0.4, 0.6);
  d.vol(ell(22.6, 25, 7.6, 4.6, -6), m, { rim: false });
  const t = ell(22.6, 24, 7, 4, -6);
  d.vol(t, { hi: "#8C7A70", mid: "#4E3A34", lo: "#2A1C18" }, { rim: false, lx: 0.4, ly: 0.35 });
  dans(d, t, () => { for (let i = 0; i < 9; i++) { const y = 20.6 + i * 0.8 + r() * 0.4; d.trait(`M15 ${y}C${18 + r() * 2} ${y - 1.4} ${22 + r() * 2} ${y + 1.6} 30 ${y - 0.6}`, "#E8D6C6", 0.35, 0.75); } });
});

/* ── Feuilles de nori : une pile de feuilles vert-noir, la première un peu soulevée ── */
I.nori = dessiner("nori", (d) => {
  const m = { hi: "#5E7A5C", mid: "#22322A", lo: "#0E1612", rim: "#060A08", rimOp: 0.5 };
  for (const [dy, t] of [[4, 0.2], [2, 0.1]]) d.vol(arrondi([[4, 9 + dy], [27, 6 + dy], [29, 22 + dy], [6, 26 + dy]], 1), assombrir(m, t), { rim: false, lx: 0.3, ly: 0.3 });
  const f = "M3 9.4L26.6 5.4L28.6 21.4C22 23.4 12 24.6 5.6 25.8C4.6 20 3.6 14.6 3 9.4Z";
  d.vol(f, m, { lx: 0.3, ly: 0.25 });
  const r = hasard(10);
  dans(d, f, () => { for (let i = 0; i < 40; i++) d.aplat(ell(4 + r() * 24, 6 + r() * 19, 1.4, 0.5, r() * 180), r() > 0.5 ? "#3E5A44" : "#0A100C", 0.6); });
  d.trait("M3.6 9.6L26.4 5.8", "#8EAA88", 0.5, 0.7);
  d.reflet(f, `M5 12L20 9.4L21 13L6 16Z`, 0.18, 1);
});

/* ── Matcha : poudre vert jade dans un bol, le fouet de bambou ── */
I.matcha = dessiner("matcha", (d) => {
  const vert = { hi: "#E2F2A2", mid: "#8DBA3A", lo: "#4E7E1E", rim: "#3A6214", rimOp: 0.45 };
  // fouet en bambou
  d.vol(capsule(24.6, 4.2, 22, 13, 1.4), M.bois, { lx: 0.3, ly: 0.3 });
  for (let i = 0; i < 9; i++) d.trait(`M22 13Q${16 + i * 1.5} ${14.4} ${17.4 + i * 1.2} 19`, "#E9C48C", 0.45, 0.85);
  d.vol(ell(16, 20.6, 12.4, 3.6), { hi: "#5E5470", mid: "#2F2A3E", lo: "#17131F" }, { rim: false });
  const bol = "M3.6 20.6C3.6 26.8 9 30 16 30C23 30 28.4 26.8 28.4 20.6C25 23 7 23 3.6 20.6Z";
  d.vol(bol, { hi: "#6A6280", mid: "#34304A", lo: "#191524", rim: "#0C0A12", rimOp: 0.6 }, { ly: 0.15 });
  d.vol(ell(16, 20.6, 11.4, 2.9), vert, { lx: 0.4, ly: 0.35, rim: false });
  d.trait("M5 20.9C9 23 23 23 27 20.9", "#E0EEC8", 0.45, 0.7);
  d.filet("M6 23.6C7 26 10 27.8 13.4 28.4", "#FFFFFF", 0.8, 0.5, 0.3);
  // le tas de poudre
  d.vol("M2.6 13.4C3.4 10.4 5.4 8.6 7.6 8.6C9.8 8.6 11.6 10.4 12.4 13.4C9.6 14.6 5.4 14.6 2.6 13.4Z", vert, { lx: 0.35, ly: 0.2 });
});

export default I;
