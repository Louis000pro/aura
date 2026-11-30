// Retouches du 2026-11-30 : les vignettes d’ingrédients des derniers lots qui
// n’étaient pas au niveau des autres, redessinées une par une avec le kit.
import { M, dessiner, feuille, nervure, ell, capsule, arrondi, lisse, hasard, mix } from "../kit.mjs";
import { sphere, assombrir, bolDome } from "../modeles.mjs";
import { lireFluent, recolorer, hslVersHex as H } from "../fluent.mjs";

const I = {};

/* Forme bosselée : un cercle dont le rayon ondule (tubercules, noix, biscuits). */
const bosses = (cx, cy, rx, ry, ondes, deg = 0, n = 48) => {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + ondes.reduce((s, [amp, f, ph]) => s + amp * Math.sin(f * a + ph), 0);
    const x = rx * k * Math.cos(a), y = ry * k * Math.sin(a);
    const r = (deg * Math.PI) / 180;
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return lisse(pts, true, 0.16);
};
const dans = (d, forme, fn) => { const cl = d.clip(forme); d.brut(`<g clip-path="${cl}">`); fn(); d.brut("</g>"); };

/* ── Cranberries : les myrtilles de Fluent, passées au rouge canneberge ── */
I.cranberries = recolorer(lireFluent("blueberries"), (hex, [h, s, l]) => H(349 + (h - 257) * 0.4, Math.min(1, 0.55 + s * 0.4), Math.max(0.14, l * 0.86 - 0.04)));

/* ── Chocolat blanc : la tablette de Fluent, en ivoire, papier bleu ciel ── */
I["chocolat-blanc"] = recolorer(lireFluent("chocolate_bar"), (hex, [h, s, l]) => {
  if (s > 0.6 && (h > 320 || h < 10)) return H(203, 0.62, 0.34 + l * 0.42);
  if (s < 0.36 && l > 0.6) return null;
  return H(40, 0.5 + s * 0.3, Math.min(0.97, 0.52 + l * 0.9));
});

/* ── Topinambour : deux tubercules bosselés, peau beige rosé, anneaux de croissance ── */
I.topinambour = dessiner("topinambour", (d) => {
  const peau = { hi: "#FFDCCB", mid: "#D69079", lo: "#8E4E45", rim: "#6E3632", rimOp: 0.5 };
  const r = hasard(41);
  const tubercule = (cx, cy, rx, ry, deg, ph, t) => {
    const f = bosses(cx, cy, rx, ry, [[0.2, 3, ph], [0.1, 5, ph * 2], [0.05, 7, 1]], deg);
    d.vol(f, t ? assombrir(peau, t) : peau, { lx: 0.32, ly: 0.24 });
    dans(d, f, () => {
      for (let i = 0; i < 4; i++) {
        const y = cy - ry * 0.7 + i * ry * 0.48;
        d.trait(`M${cx - rx * 1.1} ${y + 1.2}Q${cx} ${y - 1.6} ${cx + rx * 1.1} ${y + 1.6}`, "#9A5A4C", 0.5, 0.6);
      }
      for (let i = 0; i < 5; i++) { const x = cx - rx * 0.6 + r() * rx * 1.2, y = cy - ry * 0.6 + r() * ry * 1.2; d.aplat(ell(x, y, 0.55, 0.4, 20), "#8A5236", 0.8); d.aplat(ell(x - 0.2, y - 0.25, 0.3, 0.2), "#F6D8BB", 0.7); }
    });
    d.reflet(f, ell(cx - rx * 0.4, cy - ry * 0.45, rx * 0.35, ry * 0.18, deg - 25), 0.55, 0.5);
  };
  tubercule(20.6, 11.6, 8, 6.4, 18, 1.2, 0.18);
  tubercule(12.4, 20.8, 9.4, 7.4, -14, 0.4, 0);
  d.vol(ell(20.2, 26.6, 2.4, 1.8, 20), peau, { lx: 0.3, ly: 0.2 });
});

/* ── Pruneaux : trois fruits secs ridés, noirs violacés, brillants ── */
I.pruneau = dessiner("pruneau", (d) => {
  const m = { hi: "#9C7192", mid: "#4A2741", lo: "#1F0C1C", rim: "#140711", rimOp: 0.6 };
  const r = hasard(7);
  const fruit = (cx, cy, rx, ry, deg, t) => {
    const f = bosses(cx, cy, rx, ry, [[0.05, 4, 0.6], [0.03, 7, 1.4]], deg);
    d.vol(f, t ? assombrir(m, t) : m, { lx: 0.3, ly: 0.25 });
    dans(d, f, () => {
      for (let i = 0; i < 6; i++) {
        const x = cx - rx * 0.7 + r() * rx * 1.4, y = cy - ry * 0.6 + r() * ry * 1.2;
        d.trait(`M${x} ${y}q${1 + r()} ${-1 + r() * 2} ${2.4 + r()} ${r() - 0.5}`, "#A880A0", 0.45, 0.55);
        d.trait(`M${x + 0.2} ${y + 0.5}q${1 + r()} ${-1 + r() * 2} ${2.2 + r()} ${r() - 0.5}`, "#12060F", 0.4, 0.5);
      }
    });
    d.aplat(ell(cx - rx * 0.35, cy - ry * 0.42, rx * 0.3, ry * 0.15, deg - 30), "#FFFFFF", 0.55);
  };
  fruit(21, 11.6, 7.4, 5.8, 24, 0.2);
  fruit(10.6, 13.6, 7.2, 5.6, -30, 0.1);
  fruit(16.4, 22.4, 8.4, 6.4, 6, 0);
  d.vol(capsule(16, 15.9, 15, 14.4, 0.45), M.boisFonce, { rim: false });
});

/* ── Cardon : côtes larges et argentées, nervurées, feuilles grises dentées ── */
I.cardon = dessiner("cardon", (d) => {
  const cote = { hi: "#F6F7E6", mid: "#CBD5B4", lo: "#8EA185", rim: "#6D8064", rimOp: 0.45 };
  const fe = { hi: "#D6E2C8", mid: "#93AB86", lo: "#5F7A57", rim: "#4C6446", rimOp: 0.5 };
  for (const [x, deg, L] of [[11, -24, 10.4], [21.2, 22, 10.4], [16, -2, 11.4]]) {
    const o = { x, y: 11.4, L, W: 6.8, deg, ventre: 0.42, rond: 0.7, dents: 5, prof: 0.45, pointe: 0.12 };
    d.vol(feuille(o), fe, { lx: 0.35, ly: 0.25 });
    d.trait(nervure({ ...o, a: 0.8 }), "#EEF3E2", 0.45, 0.7);
  }
  for (const [x1, x2, t] of [[8, 11.6, 0.18], [24.4, 20.6, 0.18], [14.2, 17.2, 0]]) {
    const p = `M${x1 - 2.6} 29.6C${x1 - 2.8} 22 ${x2 - 2.4} 15 ${x2 - 2.2} 9.4Q${x2} 8.4 ${x2 + 2.2} 9.4C${x2 + 2.4} 15 ${x1 + 2.8} 22 ${x1 + 2.6} 29.6Q${x1} 30.8 ${x1 - 2.6} 29.6Z`;
    d.vol(p, t ? assombrir(cote, t) : cote, { lx: 0.3, ly: 0.3 });
    for (const k of [-1.2, 0, 1.2]) d.trait(`M${x1 + k * 1.2} 29C${x1 + k * 1.1} 22 ${x2 + k * 1.05} 15 ${x2 + k} 10.4`, "#9DB08F", 0.45, 0.75);
    d.filet(`M${x1 - 1.6} 28C${x1 - 1.6} 22 ${x2 - 1.4} 15 ${x2 - 1.2} 11`, "#FFFFFF", 0.6, 0.7, 0.25);
  }
});

/* ── Choux de Bruxelles : deux entiers aux feuilles qui se chevauchent, un coupé ── */
I["choux-bruxelles"] = dessiner("chouxbruxelles", (d) => {
  const m = { hi: "#C9EE8C", mid: "#6DBA42", lo: "#2F7F2A", rim: "#1F6522", rimOp: 0.5 };
  const chou = (cx, cy, rr, t) => {
    const mm = t ? assombrir(m, t) : m;
    const f = ell(cx, cy, rr, rr * 0.96);
    d.vol(f, mm, { lx: 0.32, ly: 0.26 });
    // deux feuilles extérieures qui remontent du pied et s'enroulent sur la pomme
    const P = (t) => [cx + rr * Math.cos((t * Math.PI) / 180), cy + rr * Math.sin((t * Math.PI) / 180)];
    const fe = (t0, t1, ctrl) => {
      const pts = [];
      for (let i = 0; i <= 10; i++) pts.push(P(t0 + ((t1 - t0) * i) / 10));
      const [tx, ty] = pts[pts.length - 1];
      return { d: lisse(pts, false) + `Q${ctrl[0]} ${ctrl[1]} ${pts[0][0]} ${pts[0][1]}Z`, tip: [tx, ty] };
    };
    const feuilleClaire = { ...mm, hi: mix(mm.hi, "#FFFFFF", 0.2), mid: mix(mm.mid, mm.hi, 0.15) };
    for (const [t0, t1, c, sens] of [[92, -58, [cx - rr * 0.3, cy + rr * 0.05], -1], [88, 248, [cx + rr * 0.25, cy - rr * 0.02], 1]]) {
      const l = fe(t0, t1, c);
      d.vol(l.d, feuilleClaire, { lx: sens > 0 ? 0.3 : 0.45, ly: 0.3, rimOp: 0.4 });
      d.trait(`M${l.tip[0]} ${l.tip[1]}Q${c[0]} ${c[1]} ${P(t0)[0]} ${P(t0)[1]}`, "#EAF8C8", 0.5, 0.85);
      d.trait(`M${P(t0)[0] + sens * 0.6} ${P(t0)[1] - 1}Q${(c[0] + P((t0 + t1) / 2)[0]) / 2} ${(c[1] + P((t0 + t1) / 2)[1]) / 2} ${(l.tip[0] + P(t1 - (t1 - t0) * 0.25)[0]) / 2} ${(l.tip[1] + P(t1 - (t1 - t0) * 0.25)[1]) / 2}`, mix(mm.mid, mm.hi, 0.5), 0.4, 0.7);
    }
    d.vol(ell(cx, cy + rr * 0.97, rr * 0.22, rr * 0.12), { hi: "#F6F9DC", mid: "#D8E6A6", lo: "#A8C070" }, { rim: false });
    d.reflet(f, ell(cx - rr * 0.38, cy - rr * 0.42, rr * 0.3, rr * 0.16, -35), 0.55, 0.45);
  };
  chou(21.4, 11.8, 7.2, 0.18);
  chou(11.2, 15.2, 7.8, 0);
  // le chou coupé : dedans jaune pâle en couches
  const ext = ell(20.6, 23.8, 7.2, 6.4, -8);
  d.vol(ext, m, { lx: 0.3, ly: 0.2 });
  const coupe = ell(20.8, 23.4, 6.2, 5.4, -8);
  d.vol(coupe, { hi: "#FBFFE2", mid: "#DDEFA6", lo: "#A9CC62", rim: "#7FA948", rimOp: 0.4 }, { lx: 0.4, ly: 0.35 });
  dans(d, coupe, () => {
    for (const [k, c] of [[0.8, "#8FBF4E"], [0.58, "#A8CF66"], [0.36, "#BBDB7C"]]) d.trait(ell(20.8, 24.2, 6.2 * k, 5 * k, -8), c, 0.5, 0.85);
    d.vol(`M19.6 30Q20.2 25.4 20.8 23.6Q21.4 25.4 22 30Z`, { hi: "#FFFFF0", mid: "#EEF4C8", lo: "#C8DB95" }, { rim: false });
  });
});

/* ── Asperges : une botte de trois, têtes en écailles, lien de raphia ── */
I.asperge = dessiner("asperge", (d) => {
  const tige = { hi: "#E9F6B8", mid: "#8DC255", lo: "#4C8A32", rim: "#386E26", rimOp: 0.45 };
  const tete = { hi: "#B7D27A", mid: "#5F8A3C", lo: "#344F28", rim: "#4A2F4A", rimOp: 0.5 };
  for (const [x1, x2, top, t] of [[12, 6.4, 6.4, 0.18], [20, 25.6, 6.4, 0.18], [16, 16, 3.4, 0]]) {
    const a = Math.atan2(x2 - x1, 29.4 - top);
    const m = t ? assombrir(tige, t) : tige;
    d.vol(capsule(x1, 29.2, x2, top + 3, 1.75, 1.45), m, { lx: 0.3, ly: 0.5 });
    // écailles le long de la tige
    for (const u of [0.35, 0.6]) {
      const y = 29.2 - (29.2 - top - 3) * u, x = x1 + (x2 - x1) * u;
      d.vol(feuille({ x: x - 1.4, y: y + 1.6, L: 2.6, W: 1.4, deg: (-a * 180) / Math.PI + 20, ventre: 0.45, pointe: 0.4 }), assombrir(m, 0.15), { rim: false });
    }
    // la tête
    const tx = x2, ty = top + 2.4;
    for (const [dx, dy, deg, L] of [[-1.2, 2, -18, 4.6], [1.2, 2, 18, 4.6], [0, 1, 0, 5.4]]) {
      d.vol(feuille({ x: tx + dx, y: ty + dy, L, W: 2.6, deg: deg - (a * 180) / Math.PI, ventre: 0.45, rond: 0.8, pointe: 0.35 }), t ? assombrir(tete, t * 0.6) : tete, { lx: 0.35, ly: 0.25 });
    }
    d.filet(`M${x1 - 0.8} 27.4L${x2 - 0.6} ${top + 5}`, "#FFFFFF", 0.5, 0.6, 0.25);
  }
  // lien de raphia
  d.vol("M8 22Q16 24.6 24.2 22L24.4 24.4Q16 27 7.8 24.4Z", { hi: "#FBE7B6", mid: "#E2BF79", lo: "#B08A47", rim: "#8E6A30", rimOp: 0.45 }, { lx: 0.35, ly: 0.2 });
  d.trait("M8.8 23Q16 25.4 23.4 23", "#FFF4D6", 0.4, 0.7);
});

/* ── Radis : deux racines rondes rose vif, bout blanc, fanes nervurées ── */
I.radis = dessiner("radis", (d) => {
  const rose = { hi: "#FFB4C2", mid: "#EC4268", lo: "#A81F48", rim: "#86133A", rimOp: 0.5 };
  const fane = (x, y, deg, L) => {
    const o = { x, y, L, W: L * 0.55, deg, ventre: 0.62, rond: 0.7, dents: 3, prof: 0.2, pointe: 0.12 };
    d.vol(feuille(o), M.vert, { lx: 0.35, ly: 0.2 });
    d.trait(nervure({ ...o, a: 0.8 }), "#D6F2AE", 0.45, 0.75);
  };
  const radis = (cx, cy, rr, t) => {
    fane(cx - 0.6, cy - rr + 1, -24, 10);
    fane(cx + 0.6, cy - rr + 1, 22, 10.6);
    d.trait(`M${cx} ${cy + rr - 0.4}q-0.4 3 1.6 4.6`, "#EEE2CF", 0.6);
    const f = `M${cx} ${cy - rr}C${cx + rr * 1.35} ${cy - rr} ${cx + rr * 1.1} ${cy + rr * 0.7} ${cx} ${cy + rr * 1.05}C${cx - rr * 1.1} ${cy + rr * 0.7} ${cx - rr * 1.35} ${cy - rr} ${cx} ${cy - rr}Z`;
    d.vol(f, t ? assombrir(rose, t) : rose, { lx: 0.32, ly: 0.28 });
    dans(d, f, () => d.vol(ell(cx, cy + rr * 1.05, rr * 0.75, rr * 0.5), M.blancFroid, { rim: false }));
    d.aplat(ell(cx - rr * 0.38, cy - rr * 0.35, rr * 0.28, rr * 0.17, -30), "#FFFFFF", 0.6);
  };
  radis(21.6, 15.4, 5.6, 0.15);
  radis(11.6, 19.8, 6.4, 0);
});

/* ── Rhubarbe : trois côtes rouges qui verdissent vers le haut, une grande feuille ── */
I.rhubarbe = dessiner("rhubarbe", (d) => {
  const rouge = { hi: "#FFA6B4", mid: "#D93E62", lo: "#8E1D45", rim: "#6E1236", rimOp: 0.5 };
  const fe = { hi: "#BFEA86", mid: "#5DAE3E", lo: "#2C7A2C", rim: "#1E5E22", rimOp: 0.5 };
  const o = { x: 16, y: 13, L: 12, W: 20, deg: 0, ventre: 0.55, rond: 0.55, dents: 7, prof: 0.16, pointe: 0.12 };
  d.vol(feuille(o), fe, { lx: 0.35, ly: 0.25 });
  for (const deg of [-55, 0, 55]) d.trait(nervure({ ...o, deg, a: 0.75 }), "#E2F7C4", 0.5, 0.7);
  for (const [x1, x2, t] of [[9, 12.2, 0.2], [23, 19.6, 0.2], [16, 16, 0]]) {
    const p = capsule(x1, 29.4, x2, 12.6, 1.9, 1.5);
    d.vol(p, t ? assombrir(rouge, t) : rouge, { lx: 0.3, ly: 0.5 });
    d.path(p, d.lin([[0, "#9FD266", 0.95], [0.35, "#C9AE5A", 0.35], [0.55, "#D93E62", 0]], { x1: 0, y1: 0, x2: 0, y2: 1 }));
    d.trait(`M${x1 + 0.5} 28.6L${x2 + 0.4} 13.6`, "#7C1838", 0.4, 0.55);
    d.filet(`M${x1 - 0.8} 28L${x2 - 0.6} 14`, "#FFFFFF", 0.55, 0.6, 0.25);
  }
});

/* ── Feuilles de brick : rondes et fines, en pile, celle du dessus retroussée ── */
I["feuille-brick"] = dessiner("brick", (d) => {
  const m = { hi: "#FFFDF4", mid: "#F6E6C2", lo: "#D9BD86", rim: "#C2A068", rimOp: 0.4 };
  for (const [cy, t] of [[22.4, 0.25], [21.4, 0.18], [20.4, 0.12], [19.4, 0.06]]) {
    d.vol(ell(16, cy + 0.45, 13.4, 6.3), { hi: "#F0DCAE", mid: "#DDBF84", lo: "#BE9A5C" }, { rim: false });
    d.vol(ell(16, cy, 13.4, 6.2), assombrir(m, t), { lx: 0.4, ly: 0.35 });
  }
  const dessus = "M2.6 17.2C2.6 13.4 8.6 10.8 16 10.8C21 10.8 25.4 12 27.6 13.9L23.6 19.4C21.6 21.6 19 22.8 16 22.8C8.6 22.8 2.6 20.4 2.6 17.2Z";
  d.vol(dessus, m, { lx: 0.38, ly: 0.3 });
  const r = hasard(5);
  dans(d, dessus, () => { for (let i = 0; i < 22; i++) d.aplat(ell(5 + r() * 21, 12 + r() * 10, 0.7, 0.45, r() * 180), "#E9CF97", 0.45); });
  // le bord retroussé
  d.vol("M27.6 13.9C29.4 15.4 29.8 17.6 28.6 19.4C27.4 21 25.2 21.4 23.6 19.4C25.2 18.2 26.6 16.2 27.6 13.9Z", { hi: "#FFF6DC", mid: "#EBD199", lo: "#C49B5C" }, { lx: 0.6, ly: 0.3, rim: false });
  d.trait("M23.6 19.4C25.2 18.2 26.6 16.2 27.6 13.9", "#FFFFFF", 0.5, 0.8);
  d.trait("M4.4 15.2C6.4 12.8 11 11.6 16 11.6", "#FFFFFF", 0.5, 0.7);
});

/* ── Pâte à pizza : un pâton lisse et fariné sur une planche ronde ── */
I["pate-pizza"] = dessiner("patepizza", (d) => {
  d.vol(ell(16, 23.6, 14.2, 6.2), M.boisFonce, { rim: false });
  d.vol(ell(16, 22.4, 14.2, 6), M.bois, { lx: 0.35, ly: 0.3 });
  d.trait("M5 20.6C8 18.2 12 17.2 16 17.2", "#FFE1B5", 0.5, 0.6);
  const r = hasard(13);
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, k = 0.55 + r() * 0.4; d.aplat(ell(16 + Math.cos(a) * 12 * k, 22.6 + Math.sin(a) * 4.8 * k, 0.5 + r() * 0.5, 0.3, r() * 180), "#FFFFFF", 0.75); }
  d.halo(ell(16.6, 22.8, 9.6, 2.6), "#6A3A16", 0.35, 0.8);
  const pate = "M6.2 21.4C6.2 13.6 10.6 8.6 16 8.6C21.4 8.6 25.8 13.6 25.8 21.4C25.8 23 21.4 24.2 16 24.2C10.6 24.2 6.2 23 6.2 21.4Z";
  d.vol(pate, { hi: "#FFFFFF", mid: "#FBEFD6", lo: "#DCC193", rim: "#C2A170", rimOp: 0.45 }, { lx: 0.34, ly: 0.22 });
  d.reflet(pate, ell(12.4, 12.6, 3.4, 2.2, -30), 0.85, 0.7);
  dans(d, pate, () => { for (let i = 0; i < 30; i++) d.aplat(ell(8 + r() * 16, 9 + r() * 7, 0.35, 0.3), "#FFFFFF", 0.9); });
  d.trait("M13 18.4Q16 19.6 19.2 18.2", "#D8BE90", 0.5, 0.7);
});

/* ── Miso : pâte brun doré dans un bol, une cuillère de bois plantée ── */
I.miso = dessiner("miso", (d) => {
  const pate = { hi: "#F9D695", mid: "#D2913E", lo: "#8E541C", rim: "#6E3E12", rimOp: 0.45 };
  d.vol(capsule(18, 16, 27.6, 3.2, 1.25), M.bois, { lx: 0.3, ly: 0.2 });
  bolDome(d, { cx: 15.4, haut: 18.6, l: 12, h: 10.6, dome: 6, contenu: pate, bol: { hi: "#5E5470", mid: "#2F2A3E", lo: "#17131F", rim: "#0C0A12", rimOp: 0.6 }, grain: { n: 30, dessin: (dd, x, y, r) => dd.aplat(ell(x, y, 0.35 + r() * 0.3, 0.25), r() > 0.5 ? "#FBE2B0" : "#9A5F24", 0.6) }, graine: 9 });
  d.vol(ell(19.2, 13.6, 3.4, 1.7, -40), M.bois, { lx: 0.3, ly: 0.2 });
  d.trait("M7 15.4Q10 12.6 14 12.4", "#FFF0CC", 0.5, 0.7);
});

/* ── Cannellonis : trois tubes de pâte, l’ouverture vers nous ── */
I.cannelloni = dessiner("cannelloni", (d) => {
  const pate = { hi: "#FFF7D2", mid: "#F2D383", lo: "#C99A3E", rim: "#A87A28", rimOp: 0.45 };
  const tube = (x1, y1, x2, y2, r, t) => {
    const m = t ? assombrir(pate, t) : pate;
    const a = Math.atan2(y2 - y1, x2 - x1), deg = (a * 180) / Math.PI;
    d.vol(capsule(x1, y1, x2, y2, r), m, { lx: 0.4, ly: 0.2 });
    for (const k of [-0.45, 0.05, 0.5]) {
      const nx = -Math.sin(a) * r * k, ny = Math.cos(a) * r * k;
      d.trait(`M${x1 + nx + Math.cos(a) * 1.4} ${y1 + ny + Math.sin(a) * 1.4}L${x2 + nx} ${y2 + ny}`, "#D9AF58", 0.4, 0.55);
    }
    d.filet(`M${x1 - Math.sin(a) * -r * 0.55 + Math.cos(a) * 2} ${y1 + Math.cos(a) * -r * 0.55 + Math.sin(a) * 2}L${x2 - Math.sin(a) * -r * 0.55} ${y2 + Math.cos(a) * -r * 0.55}`, "#FFFFFF", 0.6, 0.65, 0.3);
    d.vol(ell(x1, y1, r * 0.5, r, deg), { hi: "#FFF4C6", mid: "#E9C46A", lo: "#B98A30" }, { rim: false, lx: 0.6, ly: 0.4 });
    d.vol(ell(x1 + Math.cos(a) * 0.25, y1 + Math.sin(a) * 0.25, r * 0.32, r * 0.72, deg), { hi: "#9A6A24", mid: "#6E4614", lo: "#4A2C08" }, { rim: false, lx: 0.7, ly: 0.7 });
  };
  tube(8.2, 23.6, 24, 27.4, 3.4, 0.1);
  tube(6.2, 15.6, 22.4, 19.6, 3.4, 0);
  tube(12.6, 8.4, 27.6, 12, 3.2, 0.08);
});

/* ── Spéculoos : deux biscuits caramel aux bords crénelés, motif en relief ── */
I.speculoos = dessiner("speculoos", (d) => {
  const m = { hi: "#F7C88E", mid: "#C97E3E", lo: "#8C4C1C", rim: "#6E3812", rimOp: 0.5 };
  const biscuit = (cx, cy, deg, t) => {
    d.groupe(`transform="rotate(${deg} ${cx} ${cy})"`, () => {
      const w = 11, h = 7.6, pts = [];
      const bord = (x0, y0, x1, y1, n, dir) => { for (let i = 0; i < n; i++) { const u = i / n; pts.push([x0 + (x1 - x0) * u + dir[0] * (i % 2 ? 0.45 : 0), y0 + (y1 - y0) * u + dir[1] * (i % 2 ? 0.45 : 0)]); } };
      bord(cx - w, cy - h, cx + w, cy - h, 22, [0, -1]);
      bord(cx + w, cy - h, cx + w, cy + h, 14, [1, 0]);
      bord(cx + w, cy + h, cx - w, cy + h, 22, [0, 1]);
      bord(cx - w, cy + h, cx - w, cy - h, 14, [-1, 0]);
      const f = lisse(pts, true, 0.12);
      d.vol(`M${cx - w} ${cy - h + 1.3}H${cx + w}V${cy + h + 1.3}H${cx - w}Z`, { hi: m.lo, mid: mix(m.lo, "#000000", 0.15), lo: mix(m.lo, "#000000", 0.3) }, { rim: false });
      d.vol(f, t ? assombrir(m, t) : m, { lx: 0.3, ly: 0.25 });
      const relief = (p) => { d.trait(p, "#7A3E14", 0.6, 0.8, ` transform="translate(0.35 0.35)"`); d.trait(p, "#FFD7A2", 0.55, 0.85); };
      relief(arrondi([[cx - w + 1.6, cy - h + 1.6], [cx + w - 1.6, cy - h + 1.6], [cx + w - 1.6, cy + h - 1.6], [cx - w + 1.6, cy + h - 1.6]], 1.2));
      // un petit moulin
      relief(`M${cx - 3} ${cy + 3.6}L${cx - 1.6} ${cy - 1.4}H${cx + 1.6}L${cx + 3} ${cy + 3.6}Z`);
      relief(`M${cx - 4.6} ${cy - 4.6}L${cx + 4.6} ${cy + 1.6}M${cx + 4.6} ${cy - 4.6}L${cx - 4.6} ${cy + 1.6}`);
      relief(`M${cx - 8} ${cy + 4.2}Q${cx - 6.4} ${cy + 2.4} ${cx - 4.4} ${cy + 4.2}M${cx + 4.4} ${cy + 4.2}Q${cx + 6.4} ${cy + 2.4} ${cx + 8} ${cy + 4.2}`);
    });
  };
  biscuit(15.4, 10.4, -8, 0.15);
  biscuit(16.6, 21, 6, 0);
});

/* ── Pop-corn : un tas de grains éclatés, trois grains de maïs devant ── */
I["mais-popcorn"] = dessiner("maispopcorn", (d) => {
  const blanc = { hi: "#FFFFFF", mid: "#FFF3D6", lo: "#D8B77A", rim: "#B48C50", rimOp: 0.55 };
  d.halo(ell(16, 23.4, 10, 2.4), "#8A6A3A", 0.25, 0.9);
  const r = hasard(23);
  const grain = (cx, cy, s) => {
    // trois ou quatre boules soufflées qui se chevauchent, la coque dorée dessous
    const n = 3 + Math.floor(r() * 2), a0 = r() * 6;
    d.vol(ell(cx + 0.6 * s, cy + 1.4 * s, 1.8 * s, 1.1 * s, r() * 180), { hi: "#FFE38A", mid: "#EBAE36", lo: "#B9781A" }, { rim: false });
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2, rr = (1.9 + r() * 0.5) * s;
      const x = cx + Math.cos(a) * 1.5 * s, y = cy + Math.sin(a) * 1.2 * s;
      d.vol(bosses(x, y, rr, rr * 0.92, [[0.08, 4, r() * 6]], r() * 360), blanc, { lx: 0.3, ly: 0.25 });
    }
    d.vol(bosses(cx - 0.2 * s, cy - 0.4 * s, 1.9 * s, 1.7 * s, [[0.1, 4, r() * 6]]), blanc, { lx: 0.3, ly: 0.22 });
    d.aplat(ell(cx - 0.9 * s, cy - 1.1 * s, 0.7 * s, 0.45 * s, -30), "#FFFFFF", 0.85);
  };
  for (const [x, y, s] of [[7.6, 20.4, 1.05], [25, 20.8, 1.05], [10.6, 13.6, 1.15], [22, 13.8, 1.15], [16.2, 9, 1.15], [16, 18.4, 1.25]]) grain(x, y, s);
  for (const [x, y, deg] of [[10.4, 26.2, -20], [16.2, 27.4, 10], [22, 26, 35]]) {
    d.vol(`M${x} ${y - 2.6}C${x + 2.2} ${y - 2.6} ${x + 2.4} ${y + 1.4} ${x} ${y + 2.4}C${x - 2.4} ${y + 1.4} ${x - 2.2} ${y - 2.6} ${x} ${y - 2.6}Z`, M.dore, { lx: 0.35, ly: 0.25, extra: ` transform="rotate(${deg} ${x} ${y})"` });
    d.aplat(ell(x - 0.6, y - 1, 0.6, 0.4), "#FFFFFF", 0.6);
  }
});

/* ── Petit-beurre : le biscuit aux bords dentelés, quatre oreilles, picots ── */
I["petit-beurre"] = dessiner("petitbeurre", (d) => {
  const m = { hi: "#FFE9B4", mid: "#EDBB68", lo: "#BA8133", rim: "#9C6522", rimOp: 0.45 };
  const biscuit = (cx, cy, deg, t) => {
    d.groupe(`transform="rotate(${deg} ${cx} ${cy})"`, () => {
      const w = 11, h = 7.4, pts = [];
      const coin = (x, y, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI * 1.5; pts.push([x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9]); } };
      const cote = (x0, y0, x1, y1, n, dir) => { for (let i = 1; i < n; i++) { const u = i / n; pts.push([x0 + (x1 - x0) * u + dir[0] * (i % 2 ? 0.55 : 0), y0 + (y1 - y0) * u + dir[1] * (i % 2 ? 0.55 : 0)]); } };
      coin(cx - w, cy - h, Math.PI * 0.75);
      cote(cx - w + 1.2, cy - h - 0.6, cx + w - 1.2, cy - h - 0.6, 24, [0, -1]);
      coin(cx + w, cy - h, Math.PI * 1.25);
      cote(cx + w + 0.6, cy - h + 1.2, cx + w + 0.6, cy + h - 1.2, 16, [1, 0]);
      coin(cx + w, cy + h, Math.PI * 1.75);
      cote(cx + w - 1.2, cy + h + 0.6, cx - w + 1.2, cy + h + 0.6, 24, [0, 1]);
      coin(cx - w, cy + h, Math.PI * 0.25);
      cote(cx - w - 0.6, cy + h - 1.2, cx - w - 0.6, cy - h + 1.2, 16, [-1, 0]);
      const f = lisse(pts, true, 0.12);
      d.vol(f, t ? assombrir(m, t) : m, { lx: 0.3, ly: 0.25 });
      d.path(f, d.rad([[0.62, "#B06A20", 0], [1, "#A85F18", 0.55]], { cx: 0.5, cy: 0.5, r: 0.62 }));
      d.trait(arrondi([[cx - w + 2.4, cy - h + 2.2], [cx + w - 2.4, cy - h + 2.2], [cx + w - 2.4, cy + h - 2.2], [cx - w + 2.4, cy + h - 2.2]], 0.8), "#FFF1CC", 0.5, 0.7);
      for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) {
        const x = cx - 7 + a * 2.8, y = cy - 3.2 + b * 3.2;
        d.aplat(ell(x + 0.15, y + 0.2, 0.5, 0.5), "#FFF1CC", 0.8);
        d.aplat(ell(x, y, 0.42, 0.42), "#9A5A16", 0.9);
      }
    });
  };
  biscuit(14.6, 11.2, -10, 0.18);
  biscuit(17.4, 20.8, 5, 0);
});

/* ── Safran : un petit tas de pistils rouge orangé dans une coupelle, quelques brins à côté ── */
I.safran = dessiner("safran", (d) => {
  d.vol(ell(16, 23.6, 11.4, 4.8), { hi: "#D2CADE", mid: "#B4A9C4", lo: "#8C819E" }, { rim: false });
  const coupe = "M4.6 20.6C4.6 25.6 9.6 28.6 16 28.6C22.4 28.6 27.4 25.6 27.4 20.6Z";
  d.vol(coupe, M.ceramique, { ly: 0.1 });
  d.filet("M6.6 22.4C7.6 25 10.4 26.8 13.4 27.4", "#FFFFFF", 0.8, 0.8, 0.3);
  d.vol(ell(16, 20.6, 11.4, 4), { hi: "#EAE4F1", mid: "#D2C9DF", lo: "#ADA1C0" }, { rim: false, lx: 0.5, ly: 0.75 });
  const tas = "M7 21C8 16.4 11.6 12.6 16 12.6C20.4 12.6 24 16.4 25 21C22 22.6 10 22.6 7 21Z";
  d.vol(tas, { hi: "#E8542E", mid: "#A8141E", lo: "#5E0A12" }, { lx: 0.4, ly: 0.2, rim: false });
  const r = hasard(31);
  const brin = (x, y, L, a, w = 0.75) => {
    const c1 = [x + Math.cos(a + 0.7) * L * 0.4, y + Math.sin(a + 0.7) * L * 0.4], e = [x + Math.cos(a) * L, y + Math.sin(a) * L];
    d.trait(`M${x} ${y}Q${c1[0]} ${c1[1]} ${e[0]} ${e[1]}`, r() > 0.5 ? "#C8161F" : "#97101A", w);
    d.trait(`M${(c1[0] + e[0]) / 2} ${(c1[1] + e[1]) / 2}L${e[0]} ${e[1]}`, "#F45A1E", w);
    d.aplat(ell(e[0], e[1], w * 0.8, w * 0.65), "#FF9A3A", 1);
  };
  dans(d, `M5 22H27V10H5Z`, () => {
    for (let i = 0; i < 46; i++) {
      const t = r(), x = 8 + t * 16;
      const yTop = 21 - 8.2 * Math.sqrt(Math.max(0, 1 - Math.pow((x - 16) / 9, 2)));
      brin(x, yTop + 0.6 + r() * (21 - yTop) * 0.8, 2.6 + r() * 2.4, -Math.PI / 2 + (x - 16) * 0.12 + (r() - 0.5) * 1.8);
    }
  });
  brin(3.4, 15.6, 5, -0.6, 0.8);
  brin(25, 8.4, 4.6, 0.7, 0.8);
  brin(27.4, 14.8, 4, 2.2, 0.8);
  d.reflet(tas, ell(12.6, 15.4, 2.4, 1.2, -30), 0.45, 0.5);
});

/* ── Anchois : trois filets fins en travers d’une coupelle d’huile, peau argentée sur un bord ── */
I.anchois = dessiner("anchois", (d) => {
  d.vol(ell(16, 22.6, 14.4, 7.2), { hi: "#D2CADE", mid: "#B4A9C4", lo: "#8C819E" }, { rim: false });
  d.vol(ell(16, 21.2, 14.4, 7), M.ceramique, { lx: 0.35, ly: 0.25 });
  d.vol(ell(16, 21.6, 11.8, 5), { hi: "#FFF9C8", mid: "#EADB74", lo: "#BFA93A", rim: "#9E8A22", rimOp: 0.35 }, { lx: 0.4, ly: 0.35 });
  d.trait("M5 18.8C8 15.8 12 14.8 16 14.8", "#FFFFFF", 0.6, 0.85);
  const chair = { hi: "#F2C8B2", mid: "#B97B66", lo: "#764436", rim: "#5A2E24", rimOp: 0.45 };
  for (const [y, deg, t] of [[18.6, 86, 0.16], [21.4, 92, 0.08], [24.2, 97, 0]]) {
    const o = { x: 4.6, y, L: 22.6, W: 3.6, deg, ventre: 0.42, rond: 0.85, pointe: 0.28 };
    const f = feuille(o);
    d.halo(f, "#5A4A10", 0.35, 0.5);
    d.vol(f, t ? assombrir(chair, t) : chair, { lx: 0.35, ly: 0.3 });
    dans(d, f, () => {
      d.trait(nervure({ ...o, de: 0.08, a: 0.9 }), "#5A3226", 0.45, 0.6);
      d.vol(feuille({ ...o, y: o.y - 1.5, W: 1.8 }), { hi: "#FFFFFF", mid: "#C3CEDB", lo: "#66788C" }, { rim: false, lx: 0.4, ly: 0.2 });
      d.trait(nervure({ ...o, y: o.y - 2, de: 0.1, a: 0.85 }), "#FFFFFF", 0.35, 0.8);
    });
  }
});

/* ── Pistaches : coques beige entrouvertes sur l’amande verte et violine ── */
I.pistache = dessiner("pistache", (d) => {
  const coque = { hi: "#FFF6DE", mid: "#E8D1A4", lo: "#B79562", rim: "#987648", rimOp: 0.45 };
  const amande = { hi: "#D9F28A", mid: "#8CBF3A", lo: "#4F7E22", rim: "#3A6618", rimOp: 0.5 };
  const pist = (cx, cy, deg, t) => {
    d.groupe(`transform="rotate(${deg} ${cx} ${cy})"`, () => {
      const c = t ? assombrir(coque, t) : coque;
      const gauche = `M${cx - 0.4} ${cy - 6}C${cx - 5} ${cy - 5.6} ${cx - 5.4} ${cy + 4} ${cx - 1} ${cy + 6}C${cx - 2} ${cy + 2} ${cx - 2} ${cy - 2} ${cx - 0.4} ${cy - 6}Z`;
      const droite = `M${cx + 1} ${cy - 6}C${cx + 5.8} ${cy - 5.4} ${cx + 5.6} ${cy + 4.4} ${cx + 1.4} ${cy + 6}C${cx + 2.8} ${cy + 2} ${cx + 2.8} ${cy - 2} ${cx + 1} ${cy - 6}Z`;
      d.vol(ell(cx + 0.3, cy, 2.6, 5.6), amande, { lx: 0.35, ly: 0.25 });
      d.aplat(ell(cx - 0.2, cy + 2, 1.2, 2.2, 10), "#9C3F6A", 0.75);
      d.aplat(ell(cx + 0.8, cy - 2.6, 0.9, 1.4, -10), "#B04F78", 0.55);
      d.vol(gauche, c, { lx: 0.3, ly: 0.25 });
      d.vol(droite, assombrir(c, 0.08), { lx: 0.25, ly: 0.25 });
      d.aplat(ell(cx - 3, cy - 2.4, 0.7, 1.4, 20), "#FFFFFF", 0.6);
    });
  };
  pist(9.6, 11, -32, 0.15);
  pist(21.6, 9.8, 28, 0.15);
  pist(10.6, 22.4, 18, 0);
  pist(21.8, 21.6, -20, 0);
});

/* ── Graines de courge : vertes, en goutte, un liseré clair ; une encore dans sa coque blanche ── */
I["graines-de-courge"] = dessiner("grainescourge", (d) => {
  const vert = { hi: "#CFE79A", mid: "#5E8C2E", lo: "#2C4B14", rim: "#203A0C", rimOp: 0.5 };
  const goutte = (cx, cy, deg, s) => `M${cx} ${cy - 5.4 * s}C${cx + 2.6 * s} ${cy - 4.2 * s} ${cx + 3.6 * s} ${cy + 0.4 * s} ${cx + 3.1 * s} ${cy + 2.8 * s}C${cx + 2.6 * s} ${cy + 5.2 * s} ${cx - 2.6 * s} ${cy + 5.2 * s} ${cx - 3.1 * s} ${cy + 2.8 * s}C${cx - 3.6 * s} ${cy + 0.4 * s} ${cx - 2.6 * s} ${cy - 4.2 * s} ${cx} ${cy - 5.4 * s}Z`;
  const graine = (cx, cy, deg, s, m, coque) => {
    d.groupe(`transform="rotate(${deg} ${cx} ${cy})"`, () => {
      const f = goutte(cx, cy, deg, s);
      d.vol(f, m, { lx: 0.32, ly: 0.28 });
      if (coque) {
        d.trait(goutte(cx, cy + 0.3 * s, deg, s * 0.78), "#D6C291", 0.5, 0.8);
      } else {
        d.trait(goutte(cx, cy + 0.25 * s, deg, s * 0.8), "#A7C96A", 0.45, 0.65);
        d.trait(`M${cx} ${cy - 3.6 * s}C${cx - 0.6 * s} ${cy - 1 * s} ${cx - 0.6 * s} ${cy + 1.6 * s} ${cx} ${cy + 3.6 * s}`, "#24400E", 0.4, 0.45);
      }
      d.aplat(ell(cx - 1.2 * s, cy - 1.4 * s, 0.8 * s, 1.4 * s, 15), "#FFFFFF", 0.5);
    });
  };
  graine(22.4, 9.8, 32, 1.1, { hi: "#FFFFFF", mid: "#F7EDD4", lo: "#D3BC8C", rim: "#B59C68", rimOp: 0.45 }, true);
  for (const [x, y, deg, s, t] of [[9.4, 9.6, -28, 1, 0.12], [15.8, 16.2, 58, 1.05, 0], [7.8, 21.6, 12, 1, 0.05], [19.8, 23.6, -62, 1.05, 0.1], [25.4, 18.4, 84, 0.85, 0.15], [13, 26.6, 102, 0.85, 0]]) graine(x, y, deg, s, t ? assombrir(vert, t) : vert, false);
});

export default I;
