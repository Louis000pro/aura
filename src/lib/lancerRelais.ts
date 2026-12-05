/* Lancer une séance de relais (voir `relaisGene.ts`). Le catalogue ne se
   charge qu'au toucher : l'accueil n'en porte pas le poids.

   ⚠️ AUCUNE `cible` : un relais se joue comme une séance du catalogue,
   il ne referme aucune étape du programme. */

import type { WorkoutLaunchInput } from "@/context/WorkoutLaunchContext";
import type { RelaisDuJour } from "@/lib/projection";
import { heroImageForSeance } from "@/lib/workoutArt";

export async function seanceDuRelais(r: RelaisDuJour): Promise<WorkoutLaunchInput | null> {
  const [{ exerciseData }, { workoutSessions }] = await Promise.all([
    import("@/lib/exercicesCatalogue"),
    import("@/lib/catalogueSeances"),
  ]);
  const gardes = new Set(r.exercices);
  const liste = (exerciseData[r.id] ?? []).filter((e) => gardes.has(e.name));
  if (liste.length === 0) return null;
  const s = workoutSessions.find((x) => x.id === r.id);
  const retires = (exerciseData[r.id]?.length ?? liste.length) - liste.length;
  const duree = s ? Math.max(5, Math.round(s.duration * (liste.length / (liste.length + retires)))) : 15;
  return {
    sessionId: `relais-${r.id}`,
    title: r.titre,
    duration: duree,
    difficulty: s?.difficulty ?? "Débutant",
    category: s?.category,
    heroImage: heroImageForSeance({ title: r.titre, category: s?.category }),
    exerciseList: liste,
  };
}
