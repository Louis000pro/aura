/* ─────────────────────────────────────────────────────────────────────
   LE TUNNEL SANS BOUTONS (Louis, 2026-12-03, maquette « Le tunnel sans
   boutons », GO le 2026-12-12).

   On découvre les gestes en tâtonnant : aucune aide visible. Une seule
   exception, voulue par la décision 3 : à la toute première séance, le
   Guide dit les deux gestes de l'image (toucher = pause, appui long = la
   fiche), une fois, et plus jamais ensuite. Le repère vit sur l'appareil,
   par compte, et se pose au moment où la phrase s'affiche : une séance
   abandonnée ne la fait pas revenir.
   ───────────────────────────────────────────────────────────────────── */

const CLE = (userId: string) => `vaiiya_tunnel_gestes_vus_${userId}`;

/** La phrase des gestes est-elle encore à dire à ce compte, sur cet appareil ? */
export function gestesADire(userId: string | null | undefined): boolean {
  if (!userId || typeof window === "undefined") return false;
  try { return localStorage.getItem(CLE(userId)) === null; } catch { return false; }
}

export function noterGestesDits(userId: string | null | undefined): void {
  if (!userId || typeof window === "undefined") return;
  try { localStorage.setItem(CLE(userId), "1"); } catch { /* sans gravité */ }
}

/* Les seuils des gestes, partagés par la scène et les chiffres. */
/** Au-delà de ce déplacement (px), ce n'est plus un toucher. */
export const SEUIL_MOUVEMENT = 10;
/** Un appui plus long que ça (ms), sans bouger, ouvre la fiche. */
export const DUREE_APPUI_LONG = 450;
/** Un glissement de côté plus long que ça (px) avance ou revient. */
export const SEUIL_GLISSER = 60;
/** Un glissement vers le bas plus long que ça (px) sort de la séance. */
export const SEUIL_SORTIR = 110;
/** Un cran de chiffre tous les N px de glissement vertical. */
export const PAS_CHIFFRE = 16;
