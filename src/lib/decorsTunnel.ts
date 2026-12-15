/* ════════════════════════════════════════════════════════════════════
   Le décor derrière le personnage du tunnel (2026-12-11, GO de Louis sur
   les 14 décors de base). Un décor pour toute la séance, jamais un par
   exercice, choisi tout seul : le lieu de la séance, puis l'heure.

     Séance de mobilité ou de récupération : le studio, quel que soit le lieu.
     En voyage : la chambre d'hôtel.
     Dehors : les toits avant 8 h, le quai avant 11 h, la piste (cardio) ou le
       parc dans la journée, le balcon après 18 h.
     En salle : la salle avant 11 h, la salle ou le loft (en alternance) dans
       la journée, la salle le soir après 18 h.
     Haltères à la maison : le garage, à toute heure.
     À la maison : la chambre avant 11 h, le même appartement LED ensuite.

   Le lieu vient des réglages d'entraînement, l'heure du téléphone au
   lancement. Les 14 décors à gagner attendent leur règle de déblocage.
   Images : public/entrainement/decors/v1/<id>.webp, version en hauteur
   (scripts/mouvements/exporter-decors.mjs). Pur : aucune lecture.
   ════════════════════════════════════════════════════════════════════ */

export const DECORS_BASE = [
  "salle", "loft", "sallesoir", "garage", "chambre", "salon", "salonsoir",
  "studio", "hotel", "parc", "piste", "quai", "toits", "balcon",
] as const;
export type DecorBase = (typeof DECORS_BASE)[number];

/** Séances du catalogue qui se passent en voyage ou dehors (leur collection
    principale). Les séances d'un sport se préparent n'importe où : pas ici.
    scripts/check-decors.ts vérifie ces listes contre le catalogue. */
export const SEANCES_VOYAGE = new Set(["chambre-hotel", "apres-trajet"]);
export const SEANCES_DEHORS = new Set(["banc-parc"]);

export type ContexteDecor = {
  sessionId: string;
  categorie?: string | null;
  titre?: string | null;
  lieu: "salle" | "maison" | null;
  equip: "halteres" | "poids" | null;
  /** L'heure du lancement, de 0 à 23. */
  heure: number;
  /** Un numéro de jour, pour alterner deux décors d'une séance à l'autre. */
  jour: number;
};

const sansAccent = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function estMobilite(c: ContexteDecor): boolean {
  if (c.categorie === "mobilite") return true;
  return /mobilit|etirement|recuperation|souplesse|yoga|retour au calme/.test(sansAccent(c.titre ?? ""));
}

function estCardio(c: ContexteDecor): boolean {
  return c.categorie === "cardio" || /cardio|hiit|course|sprint/.test(sansAccent(c.titre ?? ""));
}

export function decorDeSeance(c: ContexteDecor): DecorBase {
  const matin = c.heure < 11, soir = c.heure >= 18;
  if (SEANCES_VOYAGE.has(c.sessionId)) return "hotel";
  if (SEANCES_DEHORS.has(c.sessionId)) {
    if (c.heure < 8) return "toits";
    if (matin) return "quai";
    if (soir) return "balcon";
    return estCardio(c) ? "piste" : "parc";
  }
  if (estMobilite(c)) return "studio";
  if (c.lieu === "salle") {
    if (matin) return "salle";
    if (soir) return "sallesoir";
    return c.jour % 2 === 0 ? "salle" : "loft";
  }
  if (c.equip === "halteres") return "garage";
  if (matin) return "chambre";
  if (soir) return "salonsoir";
  return "salon";
}

/** Le chemin d'un décor, version en hauteur (2:3). Le tunnel est une colonne, sur
    ordinateur aussi (448 px) : la version en largeur y perdrait ce qui dit le lieu. */
export function cheminDecor(id: DecorBase): string {
  // Les deux créneaux partagent le même fichier, y compris dans le cache de la PWA.
  if (id === "salon" || id === "salonsoir") return "/entrainement/decors/v1/salon.webp?v=led";
  return `/entrainement/decors/v1/${id}.webp`;
}

/** Le numéro du jour local, pour l'alternance (deux séances le même jour gardent le même décor). */
export function numeroJour(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}
