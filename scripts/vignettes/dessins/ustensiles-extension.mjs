// Extension de la banque (2026-11-30) : les ustensiles et appareils qui manquaient.
import { M, dessiner, ell, capsule, arrondi, lisse, hasard, mix, boite } from "../kit.mjs";
import { assombrir, dans } from "../modeles.mjs";

const U = {};
const plastique = (c) => ({ hi: mix(c, "#FFFFFF", 0.55), mid: c, lo: mix(c, "#000000", 0.35), rim: mix(c, "#000000", 0.5), rimOp: 0.5 });
const violet = plastique("#8B5CF6");
const corail = plastique("#F0645A");
const vertA = plastique("#2BB58A");
const lame = { hi: "#FFFFFF", mid: "#DCD8E6", lo: "#9C96AC", rim: "#7A7490", rimOp: 0.5 };

/* ── Ciseaux de cuisine : lames d'acier croisées, anneaux de plastique ── */
U.ciseaux = dessiner("ciseaux", (d) => {
  d.vol("M14.6 15.6L27.4 2.6L28.8 4.2L17.4 17.6Z", lame, { lx: 0.3, ly: 0.3 });
  d.vol("M17.4 15.6L4.6 2.6L3.2 4.2L14.6 17.6Z", assombrir(lame, 0.08), { lx: 0.3, ly: 0.3 });
  d.trait("M16.4 15.2L27.6 3.6", "#FFFFFF", 0.5, 0.8);
  for (const [cx, cy, deg] of [[9.6, 23.6, 35], [22.4, 23.6, -35]]) {
    const anneau = `${ell(cx, cy, 6, 4.4, deg)}${ell(cx, cy, 3.6, 2.2, deg)}`;
    d.path(anneau, d.rad([[0, violet.hi], [0.5, violet.mid], [1, violet.lo]], { cx: 0.3, cy: 0.25, r: 1 }), ' fill-rule="evenodd"');
    d.trait(ell(cx, cy, 4.8, 3.3, deg), "#FFFFFF", 0.4, 0.4);
  }
  d.vol(capsule(13.4, 18.4, 15.4, 16.6, 1.6), violet, { rim: false });
  d.vol(capsule(18.6, 18.4, 16.6, 16.6, 1.6), violet, { rim: false });
  d.vol(ell(16, 16.6, 1.5, 1.5), M.acier, { rim: false });
  d.aplat(ell(15.6, 16.2, 0.5, 0.4), "#FFFFFF", 0.9);
});

/* ── Mandoline : la planche inclinée, la lame, des tranches de concombre qui tombent ── */
U.mandoline = dessiner("mandoline", (d) => {
  for (const [x1, x2] of [[6, 4], [12, 11.4]]) d.vol(capsule(x1, 22, x2, 28.4, 0.8), plastique("#2E2A3E"), { rim: false });
  d.vol("M2.6 21.6L20.4 3.2L28.6 9.6L10.6 28Z", plastique("#6E6A86"), { rim: false });
  const plan = "M2 20.4L19.8 2.2L28.2 8.4L10.2 26.8Z";
  d.vol(plan, { hi: "#F6F4FA", mid: "#D8D4E4", lo: "#A8A2BC", rim: "#8C86A2", rimOp: 0.5 }, { lx: 0.3, ly: 0.25 });
  d.vol("M9.6 15.4L15.6 9.4L20.4 12.8L14.4 18.8Z", { hi: "#3E3A52", mid: "#2A2638", lo: "#141220" }, { rim: false });
  d.trait("M9.8 15.3L15.8 9.4", "#FFFFFF", 0.7, 0.95);
  for (let k = 1; k < 4; k++) d.trait(`M${4 + k * 4.4} ${18.4 - k * 4.6}L${11 + k * 4.4} ${23.8 - k * 4.6}`, "#B8B2CA", 0.35, 0.7);
  d.vol(capsule(19.8, 2.2, 28.2, 8.4, 1.4), plastique("#2E2A3E"), { rim: false });
  for (const [x, y, t] of [[22.6, 25.4, 0.15], [26.4, 21.6, 0.08], [25, 28.2, 0]]) {
    d.vol(ell(x, y + 0.5, 3, 1.6, 20), M.vertFonce, { rim: false });
    d.vol(ell(x, y, 3, 1.6, 20), assombrir({ hi: "#F6FFE0", mid: "#D2EBA6", lo: "#9CC46A" }, t), { rim: false, lx: 0.4, ly: 0.35 });
    for (const k of [-1, 0, 1]) d.aplat(ell(x + k * 1.1, y + k * 0.35, 0.32, 0.22), "#F6F8E2", 0.95);
  }
});

/* ── Zesteur : une râpe fine, longue, manche violet, et des zestes de citron ── */
U.zesteur = dessiner("zesteur", (d) => {
  const f = capsule(4.4, 27.4, 20.6, 8.4, 2.6, 2.2);
  d.vol(f, lame, { lx: 0.3, ly: 0.3 });
  dans(d, f, () => { const r = hasard(4); for (let i = 0; i < 40; i++) { const t = r(), u = r() - 0.5; const x = 4.4 + 16.2 * t + u * 3, y = 27.4 - 19 * t + u * 2.6; d.trait(`M${x} ${y}l0.9 -0.4`, "#6E6880", 0.4, 0.8); } });
  d.vol(capsule(20.6, 8.4, 27.4, 1.6, 2.4, 2.2), violet, { lx: 0.3, ly: 0.3 });
  d.trait("M21.6 6.4L26 2.6", "#FFFFFF", 0.5, 0.6);
  for (const [x, y, deg] of [[22, 22, 30], [25.4, 25.6, -20], [19.6, 27.4, 60], [27.4, 19.6, 10]]) d.trait(`M${x - 1.6} ${y}q1.4 -1.4 3.2 0`, "#F2C21E", 1, 1, ` transform="rotate(${deg} ${x} ${y})"`);
});

/* ── Presse-ail : deux bras d'acier, la petite cuve percée, une gousse ── */
U["presse-ail"] = dessiner("presseail", (d) => {
  d.vol(capsule(6, 28.6, 19.4, 9.6, 2.2, 2.6), assombrir(lame, 0.12), { lx: 0.3, ly: 0.3 });
  d.vol(capsule(9.4, 29.4, 22.6, 11.4, 2.2, 2.6), lame, { lx: 0.3, ly: 0.3 });
  d.trait("M8.6 27.4L21 10.4", "#FFFFFF", 0.6, 0.8);
  const cuve = arrondi([[17.4, 3.6], [27.6, 7.6], [25.6, 13.6], [15.4, 9.6]], 1.6);
  d.vol(cuve, M.acierSombre, { lx: 0.3, ly: 0.3 });
  for (let i = 0; i < 6; i++) d.aplat(ell(18.6 + i * 1.4, 6.6 + i * 0.6, 0.4, 0.4), "#3A3448", 0.9);
  d.vol(ell(9.4, 9.6, 3.6, 4.4, -20), { hi: "#FFFFFF", mid: "#F6F2EC", lo: "#D2C8B8", rim: "#B4A890", rimOp: 0.45 }, { lx: 0.32, ly: 0.28 });
  d.trait("M9.4 5.6Q7.4 9.4 9.6 13.8", "#E2D6C2", 0.5, 0.8);
  d.vol(capsule(10.6, 5.4, 11.4, 3.6, 0.5), { hi: "#E8DCC6", mid: "#C8B898", lo: "#9A8A6A" }, { rim: false });
});

/* ── Robot pâtissier : socle et tête basculante, bol d'acier, fouet dedans ── */
U["robot-patissier"] = dessiner("robot", (d) => {
  const r = plastique("#E2485A");
  d.vol(arrondi([[5, 26.6], [27, 26.6], [27, 30], [5, 30]], 1.6), r, { lx: 0.3, ly: 0.3 });
  d.vol("M21 27L21 12C21 9.6 22.4 8.4 24.4 8.4C26.4 8.4 27.4 9.6 27.4 12V27Z", r, { lx: 0.3, ly: 0.3 });
  d.vol("M6 8.4C6 5 9 3 13 3H24.4C27 3 28.6 4.6 28.6 7C28.6 9.4 27 11 24.4 11H13C10.6 11 9.4 12 8.6 12.4C7 12.4 6 10.6 6 8.4Z", r, { lx: 0.3, ly: 0.25 });
  d.reflet("M6 8.4C6 5 9 3 13 3H24.4C27 3 28.6 4.6 28.6 7C28.6 9.4 27 11 24.4 11H13C10.6 11 9.4 12 8.6 12.4C7 12.4 6 10.6 6 8.4Z", capsule(9, 5.4, 22, 4.6, 0.8), 0.7, 0.35);
  d.vol(capsule(12.6, 12, 12.6, 17, 0.6), lame, { rim: false });
  const bol = "M4.6 16.6H21L19.6 24.4Q19 26.6 16.6 26.6H9Q6.6 26.6 6 24.4Z";
  d.vol(bol, lame, { lx: 0.3, ly: 0.2 });
  for (const k of [-2, 0, 2]) d.trait(`M12.6 16.6Q${12.6 + k * 2} 21 12.6 23.4Q${12.6 - k * 2} 21 12.6 16.6`, "#8C8399", 0.45, 0.8);
  d.vol(ell(12.8, 16.6, 8.2, 1.4), { hi: "#FFFFFF", mid: "#E6E2EE", lo: "#B6B0C4" }, { rim: false });
  d.filet("M6.6 18.4L7.6 24", "#FFFFFF", 0.8, 0.8, 0.25);
  d.vol(ell(25, 18.6, 1.1, 1.1), M.acier, { rim: false });
});

/* ── Minuteur : un minuteur rond de cuisine, cadran gradué, aiguille ── */
U.minuteur = dessiner("minuteur", (d) => {
  d.vol(arrondi([[14, 2.6], [18, 2.6], [18, 6.4], [14, 6.4]], 1), plastique("#2E2A3E"), { rim: false });
  const corps = ell(16, 17.4, 12.6, 12.4);
  d.vol(corps, corail, { lx: 0.3, ly: 0.25 });
  const cadran = ell(16, 17.6, 9.6, 9.4);
  d.vol(cadran, { hi: "#FFFFFF", mid: "#F8F6FB", lo: "#D8D2E2" }, { rim: false, lx: 0.4, ly: 0.35 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; d.trait(`M${16 + Math.cos(a) * 7.4} ${17.6 + Math.sin(a) * 7.2}L${16 + Math.cos(a) * 8.6} ${17.6 + Math.sin(a) * 8.4}`, "#4A4458", i % 3 ? 0.45 : 0.8, 0.9); }
  d.path(`M16 17.6L16 10.4A7.2 7.2 0 0 1 22.4 14.4Z`, "#F0645A", ' fill-opacity="0.35"');
  d.trait("M16 17.6L21.6 13.6", "#2E2A3E", 1, 1);
  d.vol(ell(16, 17.6, 1.3, 1.3), plastique("#2E2A3E"), { rim: false });
  d.reflet(corps, ell(10.6, 9.6, 3, 1.4, -30), 0.6, 0.5);
});

/* ── Tamis : cercle de bois, toile fine, un peu de farine dessous ── */
U.tamis = dessiner("tamis", (d) => {
  d.vol(ell(16, 26.4, 11, 2.6), { hi: "#FFFFFF", mid: "#F6F2EA", lo: "#DCD2C0" }, { rim: false });
  const r = hasard(4);
  for (let i = 0; i < 26; i++) d.aplat(ell(8 + r() * 16, 20 + r() * 5, 0.3, 0.3), "#FFFFFF", 0.95);
  d.vol(ell(16, 13.6, 13, 6), M.boisFonce, { rim: false });
  d.vol("M3 11.6V14C3 17.6 8.8 20.4 16 20.4C23.2 20.4 29 17.6 29 14V11.6Z", M.bois, { lx: 0.3, ly: 0.2 });
  const toile = ell(16, 11.6, 11.8, 5.2);
  d.vol(toile, { hi: "#FFFFFF", mid: "#E2DEEA", lo: "#B0A8C2" }, { rim: false, lx: 0.5, ly: 0.6 });
  dans(d, toile, () => { for (let k = -12; k <= 12; k += 1.2) { d.trait(`M${16 + k} 5V18`, "#8C8399", 0.18, 0.7); d.trait(`M3 ${11.6 + k * 0.45}H29`, "#8C8399", 0.18, 0.7); } d.aplat(ell(16, 12, 6, 2.6), "#FFFFFF", 0.7); });
  d.vol(ell(16, 9.6, 13, 6, 0), M.bois, { rim: false, extra: "" });
  d.vol(ell(16, 9.6, 11.6, 5), { hi: "#FFFFFF", mid: "#E2DEEA", lo: "#B0A8C2" }, { rim: false, lx: 0.5, ly: 0.6 });
  dans(d, ell(16, 9.6, 11.6, 5), () => { for (let k = -12; k <= 12; k += 1.2) { d.trait(`M${16 + k} 4V16`, "#8C8399", 0.18, 0.75); d.trait(`M3 ${9.6 + k * 0.42}H29`, "#8C8399", 0.18, 0.75); } d.aplat(ell(16, 10.4, 6.4, 2.6), "#FFFFFF", 0.85); });
  d.trait(ell(16, 9.6, 12.3, 5.5), "#F6C98E", 0.7, 0.9);
});

/* ── Essoreuse à salade : bol transparent, couvercle à manivelle, salade dedans ── */
U.essoreuse = dessiner("essoreuse", (d) => {
  const bol = "M3.4 13.4H28.6L26.6 26.4Q26 29.6 22 29.6H10Q6 29.6 5.4 26.4Z";
  d.vol(bol, M.verre, { lx: 0.3, ly: 0.2, rimOp: 0.45 });
  dans(d, bol, () => { for (const [x, y, rr] of [[10, 22, 5], [17, 20.6, 5.6], [23, 22.6, 4.6]]) d.vol(ell(x, y, rr, rr * 0.8), M.vertClair, { lx: 0.35, ly: 0.3, rimOp: 0.3 }); });
  d.filet("M6 15.6L7.4 26.4", "#FFFFFF", 0.9, 0.9, 0.3);
  d.vol(ell(16, 13.4, 13, 3.4), vertA, { lx: 0.35, ly: 0.3 });
  d.vol(ell(16, 12.6, 11.4, 2.6), plastique("#5ED2AE"), { rim: false, lx: 0.4, ly: 0.35 });
  d.vol(capsule(16, 12, 21.6, 7.6, 1.1), vertA, { rim: false });
  d.vol(capsule(21.6, 7.6, 21.6, 3.4, 1.4), plastique("#2E2A3E"), { lx: 0.3, ly: 0.3 });
  d.vol(ell(16, 12.2, 2, 1), plastique("#1F9C74"), { rim: false });
});

/* ── Papier aluminium : le rouleau et sa feuille froissée qui brille ── */
U["papier-alu"] = dessiner("papieralu", (d) => {
  const b = boite(6, 22, 20, 6, 6, 1);
  d.vol(b.gauche, plastique("#3E5AA8"), { rim: false });
  d.vol(b.droite, plastique("#4E6CC4"), { rim: false });
  d.vol(b.dessus, plastique("#7A92DA"), { rim: false });
  const feuilleA = "M7.6 15.6L22.4 7.6L27.4 9L28.6 16.4L24 22.6L14.4 27.4L6.6 25.4Z";
  d.vol(feuilleA, { hi: "#FFFFFF", mid: "#D9D6E2", lo: "#9A96A8", rim: "#7C7890", rimOp: 0.5 }, { lx: 0.3, ly: 0.25 });
  const r = hasard(12);
  dans(d, feuilleA, () => { for (let i = 0; i < 14; i++) { const x = 6 + r() * 22, y = 8 + r() * 19; d.path(`M${x} ${y}l${2 + r() * 2} ${-1 + r() * 2}l${-1 + r()} ${2 + r() * 2}Z`, r() > 0.5 ? "#FFFFFF" : "#8E8AA0", ` fill-opacity="${0.45 + r() * 0.3}"`); } });
  d.trait("M7.6 15.6L22.4 7.6", "#FFFFFF", 0.6, 0.9);
});

/* ── Film alimentaire : le rouleau transparent qui se déroule ── */
U["film-alimentaire"] = dessiner("film", (d) => {
  const cyl = capsule(5, 20, 27, 8, 4.6);
  d.vol(cyl, { hi: "#FFFFFF", mid: "#E6F4FC", lo: "#B6D6EC", rim: "#8EBADA", rimOp: 0.45 }, { lx: 0.3, ly: 0.25 });
  dans(d, cyl, () => { for (const k of [-2.6, -0.8, 1, 2.8]) d.trait(`M${5 + k * 0.5} ${20 + k}L${27 + k * 0.5} ${8 + k}`, "#FFFFFF", 0.5, 0.5); });
  d.vol(ell(5, 20, 2.2, 4.6, -29), { hi: "#F6E2C6", mid: "#D8B888", lo: "#A88450" }, { rim: false });
  d.vol(ell(5, 20, 1.2, 2.6, -29), { hi: "#8A6A3A", mid: "#5E4420", lo: "#3A2A10" }, { rim: false });
  d.path("M9.6 23.6L31 11.4L30 18L12.6 30Z", "#E6F4FC", ' fill-opacity="0.6"');
  d.trait("M9.6 23.6L31 11.4", "#FFFFFF", 0.6, 0.8);
  d.trait("M12.6 30L30 18", "#9CC6E2", 0.5, 0.7);
  d.filet("M14 26L26 18.6", "#FFFFFF", 0.9, 0.6, 0.35);
});

/* ── Tapis de cuisson : la feuille de silicone enroulée à moitié, quadrillage ── */
U["tapis-cuisson"] = dessiner("tapiscuisson", (d) => {
  const tapis = "M2.6 13L19.6 6.6L29.4 15.6L12.4 22Z";
  d.vol("M2.6 14L19.6 7.6L29.4 16.6L12.4 23Z", plastique("#A8401E"), { rim: false });
  d.vol(tapis, plastique("#F27A4A"), { lx: 0.3, ly: 0.3 });
  d.vol("M5 13.4L19.4 8L27 15.4L12.6 20.8Z", { hi: "#F6EFE8", mid: "#E2D6C8", lo: "#BFAE98" }, { rim: false, lx: 0.4, ly: 0.35 });
  for (let k = 1; k < 5; k++) { d.trait(`M${5 + k * 1.52} ${13.4 + k * 1.48}L${19.4 + k * 1.52} ${8 + k * 1.48}`, "#C9B8A2", 0.35, 0.8); d.trait(`M${5 + k * 2.88} ${13.4 - k * 1.08}L${12.6 + k * 2.88} ${20.8 - k * 1.08}`, "#C9B8A2", 0.35, 0.8); }
  const rouleau = capsule(12.4, 23.6, 29.4, 17.2, 3.6);
  d.vol(rouleau, plastique("#F27A4A"), { lx: 0.3, ly: 0.25 });
  d.vol(ell(12.4, 23.6, 2, 3.6, 69), plastique("#C2502A"), { rim: false });
  d.trait(ell(12.4, 23.6, 1.1, 2.2, 69), "#FBD2BE", 0.5, 0.9);
  d.filet("M14 20.8L28.4 15.4", "#FFFFFF", 0.7, 0.6, 0.3);
});

/* ── Autocuiseur : la cocotte-minute, couvercle verrouillé, soupape, deux poignées ── */
U.autocuiseur = dessiner("autocuiseur", (d) => {
  d.vol(capsule(1.4, 17, 7, 17, 1.6), plastique("#2E2A3E"), { rim: false });
  d.vol(capsule(25, 15, 31, 12.4, 1.6), plastique("#2E2A3E"), { rim: false });
  const cuve = "M5 15.6H27L26.2 26.6Q26 29.6 22.6 29.6H9.4Q6 29.6 5.8 26.6Z";
  d.vol(cuve, lame, { lx: 0.3, ly: 0.2 });
  d.filet("M7.4 18L8.2 26.6", "#FFFFFF", 0.9, 0.9, 0.3);
  d.vol(ell(16, 15.4, 12.4, 3.6), M.acierSombre, { rim: false });
  d.vol("M4 15C4 10.6 9.4 8 16 8C22.6 8 28 10.6 28 15C24 17.4 8 17.4 4 15Z", lame, { lx: 0.35, ly: 0.25 });
  d.trait("M5.4 14.6C9 16.6 23 16.6 26.6 14.6", "#8C8399", 0.5, 0.8);
  d.vol(arrondi([[13.6, 4.4], [18.4, 4.4], [18.6, 9], [13.4, 9]], 1.2), plastique("#2E2A3E"), { lx: 0.3, ly: 0.3 });
  d.vol(ell(16, 4.4, 1.6, 1), corail, { rim: false });
  for (const [x, y] of [[13, 2.4], [17.6, 1.4], [20.6, 3]]) d.halo(ell(x, y, 1.4, 0.8), "#FFFFFF", 0.0, 0.1);
});

/* ── Crêpière : la plaque ronde antiadhésive, une crêpe dorée, le râteau de bois ── */
U.crepiere = dessiner("crepiere", (d) => {
  d.vol(ell(16, 22.6, 14, 6), plastique("#2E2A3E"), { rim: false });
  d.vol("M2 19.6V21.6C2 25 8.2 28 16 28C23.8 28 30 25 30 21.6V19.6Z", plastique("#3E3A52"), { lx: 0.3, ly: 0.2 });
  const plaque = ell(16, 19.6, 14, 6.4);
  d.vol(plaque, M.fonte, { lx: 0.35, ly: 0.35 });
  const crepe = ell(15.6, 19.4, 10.6, 4.6);
  d.vol(crepe, { hi: "#FFF2C6", mid: "#F2C878", lo: "#C98E3A", rim: "#A8701E", rimOp: 0.4 }, { lx: 0.4, ly: 0.35 });
  const r = hasard(6);
  dans(d, crepe, () => { for (let i = 0; i < 26; i++) d.aplat(ell(6 + r() * 19, 15.6 + r() * 7.6, 0.6 + r() * 0.7, 0.35), "#B87A2A", 0.45); });
  d.vol(capsule(19.6, 8.6, 29.6, 3.4, 0.7), M.bois, { rim: false });
  d.vol(capsule(16.6, 13.6, 22.6, 6.6, 0.9), M.bois, { lx: 0.3, ly: 0.3 });
  d.vol(ell(20.6, 8.6, 1, 1), M.boisFonce, { rim: false });
});

/* ── Barbecue : la cuve ronde sur ses pieds, la grille, des braises rouges ── */
U.barbecue = dessiner("barbecue", (d) => {
  const pied = plastique("#2E2A3E");
  for (const [x1, x2] of [[9, 5.6], [23, 26.4], [16, 16]]) d.vol(capsule(x1, 19, x2, 29.6, 0.7), pied, { rim: false });
  const cuve = "M3 13.6H29C29 20.4 23.2 25 16 25C8.8 25 3 20.4 3 13.6Z";
  d.vol(cuve, plastique("#2E2A3E"), { lx: 0.3, ly: 0.25 });
  d.reflet(cuve, capsule(6, 16, 10, 21, 0.9), 0.5, 0.4);
  d.vol(ell(16, 13.6, 13, 3.6), { hi: "#5E2A1A", mid: "#2A120A", lo: "#120604" }, { rim: false });
  const r = hasard(3);
  dans(d, ell(16, 13.6, 12.4, 3.2), () => { for (let i = 0; i < 18; i++) d.vol(ell(5 + r() * 22, 12 + r() * 4, 1.2, 0.7, r() * 180), { hi: "#FFD27A", mid: "#F25A1E", lo: "#8A1A08" }, { rim: false }); });
  for (let k = -5; k <= 5; k++) d.trait(`M${16 + k * 2.2} ${11.2 - Math.abs(k) * 0.05}L${16 + k * 2.2} ${16}`, "#C9C3D6", 0.45, 0.9);
  d.trait(ell(16, 13.6, 12.6, 3.3), "#C9C3D6", 0.6);
  for (const [x, a] of [[11, 0], [16.4, 1], [21.6, 0]]) d.trait(`M${x} 9.4c-1.4 -1.6 1.4 -3 0 -4.8`, "#D2CADE", 0.7, 0.45 + a * 0.15);
});

/* ── Friteuse à air : le grand appareil noir, le tiroir, l'écran ── */
U["friteuse-air"] = dessiner("friteuseair", (d) => {
  const n = plastique("#2E2A3E");
  const corps = "M7 4.6C7 3.4 8 2.6 9.4 2.6H22.6C24 2.6 25 3.4 25 4.6L27 26.6C27 28.4 25.6 29.6 23.6 29.6H8.4C6.4 29.6 5 28.4 5 26.6Z";
  d.vol(corps, n, { lx: 0.3, ly: 0.25 });
  d.reflet(corps, capsule(8.6, 5, 7.4, 26, 0.9), 0.55, 0.4);
  d.vol(arrondi([[10.4, 5.4], [21.6, 5.4], [21.6, 11], [10.4, 11]], 1.6), plastique("#141220"), { rim: false });
  d.aplat(arrondi([[12, 6.8], [17, 6.8], [17, 9.6], [12, 9.6]], 0.8), "#2BD4A0", 0.85);
  d.vol(ell(19.6, 8.2, 1.2, 1.2), corail, { rim: false });
  d.vol(arrondi([[6.6, 15.4], [25.4, 15.4], [26.4, 27], [5.6, 27]], 1.6), plastique("#3E3A52"), { lx: 0.3, ly: 0.25 });
  d.vol(capsule(12.4, 20.6, 19.6, 20.6, 1.6), plastique("#141220"), { rim: false });
  d.trait("M7 15.6H25", "#6A6680", 0.5, 0.9);
});

/* ── Cuiseur à riz : la cuve ronde blanche, couvercle bombé, voyant ── */
U["cuiseur-riz"] = dessiner("cuiseurriz", (d) => {
  const c = { hi: "#FFFFFF", mid: "#F2EEF7", lo: "#C9C0D8", rim: "#A69ABE", rimOp: 0.5 };
  const corps = "M4 15H28V25C28 28 24 29.8 16 29.8C8 29.8 4 28 4 25Z";
  d.vol(corps, c, { lx: 0.3, ly: 0.2 });
  d.vol(arrondi([[11.6, 20], [20.4, 20], [20.4, 25.4], [11.6, 25.4]], 1.4), plastique("#3E3A52"), { rim: false });
  d.aplat(ell(14, 22.6, 0.9, 0.9), "#F5B120", 1);
  d.aplat(ell(18, 22.6, 0.9, 0.9), "#2BD4A0", 0.9);
  d.vol(ell(16, 15, 12, 3), assombrir(c, 0.15), { rim: false });
  const couvercle = "M4.4 14.6C4.4 9.6 9.6 6.4 16 6.4C22.4 6.4 27.6 9.6 27.6 14.6C23.6 16.6 8.4 16.6 4.4 14.6Z";
  d.vol(couvercle, c, { lx: 0.35, ly: 0.25 });
  d.vol(capsule(12, 6.8, 20, 6.8, 1.6), plastique("#3E3A52"), { lx: 0.3, ly: 0.3 });
  d.vol(ell(23.6, 10.6, 1.2, 0.8), plastique("#8C8399"), { rim: false });
  d.reflet(couvercle, ell(10, 10, 3.4, 1.4, -15), 0.7, 0.5);
});

/* ── Panier vapeur : deux étages de bambou tressé, le couvercle ── */
U["panier-vapeur"] = dessiner("paniervapeur", (d) => {
  d.brut('<g transform="translate(1.6 1.4) scale(0.9)">');
  const bambou = { hi: "#FFF0C8", mid: "#E2C080", lo: "#A88444", rim: "#86662C", rimOp: 0.5 };
  for (const [y, h, t] of [[22.6, 6.4, 0.1], [15.6, 6.4, 0]]) {
    const cot = `M3 ${y}V${y + h}C3 ${y + h + 3.6} 8.8 ${y + h + 5.6} 16 ${y + h + 5.6}C23.2 ${y + h + 5.6} 29 ${y + h + 3.6} 29 ${y + h}V${y}Z`;
    d.vol(cot, assombrir(bambou, t), { lx: 0.3, ly: 0.2 });
    dans(d, cot, () => { for (let k = 0; k < 3; k++) d.trait(`M3 ${y + 1.8 + k * 2}C9 ${y + 5 + k * 2} 23 ${y + 5 + k * 2} 29 ${y + 1.8 + k * 2}`, "#A08040", 0.4, 0.6); });
  }
  d.vol(ell(16, 15.6, 13, 4.4), bambou, { rim: false });
  const dome = "M3 15.4C3 9 8.8 4.6 16 4.6C23.2 4.6 29 9 29 15.4C25 18 7 18 3 15.4Z";
  d.vol(dome, bambou, { lx: 0.35, ly: 0.25 });
  dans(d, dome, () => { for (let k = -6; k <= 6; k++) d.trait(`M${16 + k * 2.2} 4L${16 + k * 2.6} 18`, "#B89A5A", 0.35, 0.6); for (let k = 0; k < 4; k++) d.trait(`M2 ${8 + k * 2.6}Q16 ${5 + k * 2.6} 30 ${8 + k * 2.6}`, "#B89A5A", 0.35, 0.6); });
  d.vol(ell(16, 5, 2, 1), M.boisFonce, { rim: false });
  for (const x of [9, 16, 23]) d.trait(`M${x} 3.4c-1 -1.2 1 -2 0 -3`, "#C8BED8", 0.7, 0.6);
  d.brut("</g>");
});

/* ── Caquelon à fondue : le poêlon, le réchaud, les piques ── */
U.caquelon = dessiner("caquelon", (d) => {
  const r = plastique("#C8323E");
  d.vol(arrondi([[7, 26.4], [25, 26.4], [25.6, 29.6], [6.4, 29.6]], 1.2), M.acierSombre, { rim: false });
  for (const x of [9, 23]) d.vol(capsule(x, 21, x - (x < 16 ? 1.2 : -1.2), 27, 0.7), M.acierSombre, { rim: false });
  d.halo(ell(16, 25.6, 3, 1.2), "#F5B120", 0.7, 0.6);
  const pot = "M5 14.4H27C27 21 22 24.6 16 24.6C10 24.6 5 21 5 14.4Z";
  d.vol(pot, r, { lx: 0.3, ly: 0.25 });
  d.reflet(pot, capsule(8, 16, 11, 21, 0.8), 0.55, 0.4);
  d.vol(ell(16, 14.4, 11, 2.8), { hi: "#FFF4B0", mid: "#F2D05A", lo: "#C99A22" }, { rim: false, lx: 0.4, ly: 0.4 });
  d.vol(capsule(26, 15.6, 31, 13, 1.2), M.boisFonce, { rim: false });
  for (const [x1, y1, x2, y2, c] of [[12, 13.6, 7, 2, "#8B5CF6"], [18, 13.6, 22, 2.4, "#2BD4A0"]]) { d.trait(`M${x1} ${y1}L${x2} ${y2}`, "#C9C3D6", 0.6); d.vol(capsule(x2, y2, x2 + (x2 - x1) * 0.12, y2 + (y2 - y1) * 0.12 - 0.4, 0.8), plastique(c), { rim: false }); }
  d.vol(ell(12.4, 14.4, 1.6, 1.2), { hi: "#FFE6A6", mid: "#E2A84A", lo: "#A8701E" }, { rim: false });
});

/* ── Bouilloire : électrique, poignée, bec, voyant ── */
U.bouilloire = dessiner("bouilloire", (d) => {
  const c = plastique("#8B5CF6");
  d.vol(arrondi([[5.6, 27], [24.4, 27], [24.4, 30], [5.6, 30]], 1.4), plastique("#2E2A3E"), { rim: false });
  d.vol("M21.6 9.4C27.6 9.4 29 13 29 17C29 21 27 24 23 24.6L23 21.6C25.4 21 26 19 26 17C26 14.4 25 12.4 21.6 12.4Z", plastique("#2E2A3E"), { lx: 0.3, ly: 0.3 });
  const corps = "M8.4 6.4H21.6L23.6 25.6Q23.6 27.2 21.6 27.2H8.4Q6.4 27.2 6.4 25.6Z";
  d.vol(corps, c, { lx: 0.3, ly: 0.25 });
  d.vol("M8.4 7.4L2.4 10.4L3.4 12.6L8 11.4Z", c, { lx: 0.3, ly: 0.3 });
  d.vol(arrondi([[8.2, 4.4], [21.8, 4.4], [21.8, 7.4], [8.2, 7.4]], 1.4), plastique("#2E2A3E"), { lx: 0.3, ly: 0.3 });
  d.vol(capsule(13, 4.2, 17, 4.2, 1), plastique("#2E2A3E"), { rim: false });
  d.vol(arrondi([[17.6, 12], [20.4, 12], [21.4, 23], [18.6, 23]], 1.2), M.verre, { rim: false });
  d.aplat(arrondi([[18, 17], [20.6, 17], [21.2, 22.6], [18.6, 22.6]], 1), "#7AC4F2", 0.8);
  d.reflet(corps, capsule(9.6, 9, 9.4, 24.4, 0.9), 0.7, 0.4);
});

/* ── Moulin à poivre : silhouette tournée en bois, tête bombée, grains ── */
U["moulin-poivre"] = dessiner("moulinpoivre", (d) => {
  const corps = "M12 5.4C12 3.8 13.6 2.6 16 2.6C18.4 2.6 20 3.8 20 5.4C20 7 18.6 8.2 18.6 10C18.6 13 21 15.6 21 20C21 23.6 20 26 20 27.4C20 29 18.4 29.8 16 29.8C13.6 29.8 12 29 12 27.4C12 26 11 23.6 11 20C11 15.6 13.4 13 13.4 10C13.4 8.2 12 7 12 5.4Z";
  d.vol(corps, M.boisFonce, { lx: 0.3, ly: 0.25 });
  dans(d, corps, () => { d.aplat("M10 8.6H22V10.2H10Z", "#2A1206", 0.5); d.aplat("M10 26H22V27H10Z", "#2A1206", 0.4); for (const k of [-3, -1, 1, 3]) d.trait(`M${16 + k} 11Q${16 + k * 1.3} 19 ${16 + k} 27`, "#C48A5C", 0.35, 0.4); });
  d.reflet(corps, capsule(13.2, 12, 12.8, 25, 0.8), 0.6, 0.4);
  d.vol(ell(16, 2.4, 1.2, 1.2), M.boisFonce, { rim: false });
  const r = hasard(3);
  for (const [x, y] of [[24.6, 27.4], [26.6, 28.6], [23, 29.4], [27.6, 26.4], [6.4, 28.6], [8.4, 29.6]]) { d.vol(ell(x, y, 0.9, 0.9), M.noir, { rim: false, lx: 0.3, ly: 0.3 }); d.aplat(ell(x - 0.3, y - 0.3, 0.3, 0.2), "#FFFFFF", 0.6 + r() * 0.2); }
});

/* ── Ficelle de cuisine : une pelote de coton écru, un bout qui pend ── */
U.ficelle = dessiner("ficelle", (d) => {
  const coton = { hi: "#FFFFFF", mid: "#F2E8D6", lo: "#C8B490", rim: "#A8946C", rimOp: 0.45 };
  d.trait("M20 23.6C24 26 27 25 29.4 22.4C31 20.6 30 18 28 18.6", "#D8C6A4", 0.8);
  const pelote = ell(14.6, 16.4, 11.4, 11);
  d.vol(pelote, coton, { lx: 0.3, ly: 0.25 });
  dans(d, pelote, () => {
    for (let k = -11; k <= 11; k += 1.3) d.trait(`M${3 + k * 0.2} ${16.4 + k}Q14.6 ${12 + k} ${26 + k * 0.2} ${16.4 + k - 3}`, "#C8B490", 0.45, 0.7);
    for (let k = -11; k <= 11; k += 1.6) d.trait(`M${14.6 + k} 5Q${18 + k} 16 ${14.6 + k - 2} 28`, "#D8C6A4", 0.4, 0.55);
  });
  d.reflet(pelote, ell(10, 10.6, 3.4, 2, -30), 0.6, 0.6);
});

/* ── Gourde : la bouteille isotherme, bouchon à anse ── */
U.gourde = dessiner("gourde", (d) => {
  const c = plastique("#2BB58A");
  const corps = "M10.4 9.6C10.4 8 11.6 7 13 7H19C20.4 7 21.6 8 21.6 9.6L22.6 13V27C22.6 28.8 21.2 29.8 19.4 29.8H12.6C10.8 29.8 9.4 28.8 9.4 27V13Z";
  d.vol(corps, c, { lx: 0.3, ly: 0.25 });
  d.vol(arrondi([[9.6, 15.4], [22.4, 15.4], [22.4, 22.4], [9.6, 22.4]], 0.6), { hi: "#FFFFFF", mid: "#F2EEF8", lo: "#C8BED8" }, { rim: false, ly: 0.2 });
  d.trait("M12 18.9H20", "#8B5CF6", 1.4, 0.9);
  d.reflet(corps, capsule(11.6, 10, 11.2, 27.6, 0.8), 0.7, 0.4);
  d.vol(arrondi([[11.4, 3.4], [20.6, 3.4], [20.6, 7.6], [11.4, 7.6]], 1.4), plastique("#2E2A3E"), { lx: 0.3, ly: 0.3 });
  d.trait("M13 3.8C13 0.8 19 0.8 19 3.8", "#2E2A3E", 1.4);
});

/* ── Manique : le gant de cuisine matelassé ── */
U.manique = dessiner("manique", (d) => {
  const t = plastique("#F0645A");
  const gant = "M8.6 29.4L8 17C7.6 10 9.4 4.6 15 3.6C19.6 2.8 22.4 6 22.6 11L23.4 15.6C24.6 12.4 27.6 12 29 13.6C30.4 15.4 29.2 18 27.4 21L23.6 27.6L22.6 29.4Z";
  d.vol(gant, t, { lx: 0.3, ly: 0.25 });
  dans(d, gant, () => { for (let k = -6; k <= 8; k += 2.4) { d.trait(`M${6 + k} 30L${20 + k} 2`, "#C8423C", 0.45, 0.6); d.trait(`M${6 + k} 2L${24 + k} 30`, "#C8423C", 0.45, 0.6); } });
  d.vol(arrondi([[7.6, 24.4], [23.6, 24.4], [23.4, 30], [7.8, 30]], 1.2), { hi: "#FFFFFF", mid: "#F2EEF8", lo: "#C8BED8" }, { lx: 0.3, ly: 0.2 });
  d.trait("M15.6 3.6C17 2 18.4 1.4 19.4 2.6", "#F2EEF8", 0.9);
  d.reflet(gant, ell(11.6, 9.6, 2, 3.4, 10), 0.5, 0.6);
});

/* ── Tire-bouchon : la spirale d'acier, la poignée en bois ── */
U["tire-bouchon"] = dessiner("tirebouchon", (d) => {
  d.vol(capsule(4.6, 7, 27.4, 7, 2.6), M.bois, { lx: 0.3, ly: 0.25 });
  d.vol(ell(4.6, 7, 1.4, 2.6), M.boisFonce, { rim: false });
  d.vol(ell(27.4, 7, 1.4, 2.6), M.boisFonce, { rim: false });
  d.filet("M7 5.6H25", "#FFFFFF", 0.7, 0.6, 0.3);
  d.vol(capsule(16, 8.6, 16, 12, 1.1), lame, { rim: false });
  const pts = [];
  for (let i = 0; i <= 60; i++) { const t = i / 60; pts.push([16 + Math.sin(t * Math.PI * 9) * 2.8 * (1 - t * 0.3), 12 + t * 17]); }
  d.trait(lisse(pts, false), "#6E6880", 1.5);
  d.trait(lisse(pts, false), "#E6E2EE", 0.8);
  d.trait(lisse(pts.slice(0, 50).map(([x, y]) => [x - 0.3, y - 0.2]), false), "#FFFFFF", 0.3, 0.8);
});

/* ── Shaker : le shaker de sport, couvercle à bec, la grille, protéines dedans ── */
U.shaker = dessiner("shaker", (d) => {
  const corps = "M8 11H24L22.6 27.6Q22.4 29.8 20.4 29.8H11.6Q9.6 29.8 9.4 27.6Z";
  d.vol(corps, M.verre, { lx: 0.3, ly: 0.2, rimOp: 0.4 });
  d.vol("M8.5 17H23.5L22.6 27.6Q22.4 29.8 20.4 29.8H11.6Q9.6 29.8 9.4 27.6Z", { hi: "#F6E2CC", mid: "#C89A72", lo: "#8A5E3A", rim: "#6A4426", rimOp: 0.4 }, { lx: 0.35, ly: 0.3 });
  for (let y = 19; y < 29; y += 2.4) d.trait(`M10 ${y}H22`, "#FFFFFF", 0.3, 0.25);
  d.filet("M10 13L11 27", "#FFFFFF", 0.9, 0.8, 0.3);
  d.vol(arrondi([[7, 7.4], [25, 7.4], [24.6, 11.6], [7.4, 11.6]], 1.4), violet, { lx: 0.3, ly: 0.3 });
  d.vol(arrondi([[12, 3.4], [17, 3.4], [17.6, 7.6], [11.4, 7.6]], 1), violet, { lx: 0.3, ly: 0.3 });
  d.trait("M18.6 5C21 1.6 25 2.4 24 6", "#6A3CD6", 1.2);
  d.trait("M9 9.4H23", "#C4B0FF", 0.5, 0.8);
});

export default U;
