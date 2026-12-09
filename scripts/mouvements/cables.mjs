// Repère les câbles (traits fins sombres et droits) d'une image détourée, côté gauche et côté droit.
// Rend pour chaque côté le segment [haut, bas] en coordonnées de l'image.
// usage (module) : import { cables } from "./cables.mjs"
import sharp from "sharp";
sharp.cache(false);

export async function lirePix(f) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, W: info.width, H: info.height };
}
const sombre = (I, x, y) => { const i = (y * I.W + x) * 4, r = I.d[i], g = I.d[i + 1], b = I.d[i + 2]; return I.d[i + 3] > 150 && r + g + b < 330 && Math.max(r, g, b) - Math.min(r, g, b) < 40; };

// pixels « fins » : sombres, mais avec peu de voisins sombres (un câble fait quelques pixels de large)
function pixelsFins(I, zone) {
  const pts = [];
  for (let y = zone.y0; y < zone.y1; y += 2) for (let x = zone.x0; x < zone.x1; x += 1) {
    if (!sombre(I, x, y)) continue;
    let n = 0; for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < I.W && yy < I.H && sombre(I, xx, yy)) n++; }
    if (n <= 21) pts.push([x, y]);
  }
  return pts;
}
// RANSAC : la droite qui porte le plus de pixels fins (à 3 px près), orientée de haut en bas
function droite(pts, lmin) {
  let best = null;
  for (let it = 0; it < 4000 && pts.length > 2; it++) {
    const a = pts[(Math.random() * pts.length) | 0], b = pts[(Math.random() * pts.length) | 0];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 40) continue;
    if (Math.abs(dx / L) < 0.12 || Math.abs(dx / L) > 0.97) continue; // ni montant vertical ni barre horizontale
    const nx = -dy / L, ny = dx / L;
    const inl = pts.filter(p => Math.abs((p[0] - a[0]) * nx + (p[1] - a[1]) * ny) < 3);
    if (!best || inl.length > best.inl.length) best = { inl, a, ux: dx / L, uy: dy / L };
  }
  if (!best) return null;
  // affinage : moindres carrés sur les inliers, puis on regroupe à nouveau (deux passes)
  for (let k = 0; k < 2; k++) {
    const n = best.inl.length; let mx = 0, my = 0; for (const p of best.inl) { mx += p[0]; my += p[1]; } mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0; for (const p of best.inl) { const dx = p[0] - mx, dy = p[1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th), nx = -uy, ny = ux;
    best = { inl: pts.filter(p => Math.abs((p[0] - mx) * nx + (p[1] - my) * ny) < 3.5), a: [mx, my], ux, uy };
  }
  // la plus longue suite continue d'inliers (trous de 30 px au plus)
  const t = best.inl.map(p => (p[0] - best.a[0]) * best.ux + (p[1] - best.a[1]) * best.uy).sort((x, y) => x - y);
  let s0 = t[0], cur = t[0], bs = [t[0], t[0]];
  for (let i = 1; i < t.length; i++) { if (t[i] - cur > 12) s0 = t[i]; cur = t[i]; if (cur - s0 > bs[1] - bs[0]) bs = [s0, cur]; }
  if (bs[1] - bs[0] < lmin) return null;
  let p = [best.a[0] + best.ux * bs[0], best.a[1] + best.uy * bs[0]], q = [best.a[0] + best.ux * bs[1], best.a[1] + best.uy * bs[1]];
  if (p[1] > q[1]) [p, q] = [q, p];
  return { haut: p.map(Math.round), bas: q.map(Math.round), n: best.inl.length };
}
// zones : moitié gauche / droite, dans la hauteur donnée (fraction de l'image)
export async function cables(f, h0 = 0, h1 = 0.6, lmin = 50) {
  const I = await lirePix(f);
  const y0 = Math.round(I.H * h0), y1 = Math.round(I.H * h1);
  const g = droite(pixelsFins(I, { x0: 0, x1: Math.round(I.W * 0.45), y0, y1 }), lmin);
  const d = droite(pixelsFins(I, { x0: Math.round(I.W * 0.55), x1: I.W, y0, y1 }), lmin);
  return { g, d, W: I.W, H: I.H };
}
if ((process.argv[1] || "").split(/[\\/]/).pop() === "cables.mjs") console.log(JSON.stringify(await cables(process.argv[2], +(process.argv[3] || 0), +(process.argv[4] || 0.6))));
