export type EvenementSuivi = {
  id: string; user_id: string; pseudo: string; quand: string; type: "push" | "clic";
  titre: string; detail: string;
};
export type SuiviAdmin = {
  evenements: EvenementSuivi[]; suite: boolean; journalActif: boolean; avertissements: string[];
  membres: { id: string; pseudo: string | null; guide_id: string | null }[];
  fiche: { rappel: boolean; appareils: number | null } | null;
};
