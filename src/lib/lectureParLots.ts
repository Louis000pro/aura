/**
 * Lectures en masse côté serveur (tâches planifiées), découpées en lots.
 *
 * Deux plafonds tombaient en silence dès quelques centaines de comptes :
 *   - Supabase ne rend jamais plus de 1000 lignes par requête, sans le dire :
 *     la suite est simplement absente, donc des séances ou des crédits d'EXP
 *     manquaient au calcul ;
 *   - un `.in("user_id", ids)` sur des milliers d'identifiants fabrique une
 *     adresse trop longue, et la requête échoue en entier.
 *
 * `lireParLots` coupe la liste d'identifiants en lots, puis lit chaque lot
 * page par page. ⚠️ La requête fabriquée doit porter un `.order()` qui finit
 * sur une colonne unique (souvent `id`) : sans ordre stable, deux pages
 * peuvent se chevaucher ou laisser un trou.
 *
 * Une erreur sur n'importe quel morceau rend `{ data: null, error }`, comme
 * une requête unique : les appelants traitent déjà ce cas (ils se taisent
 * plutôt que de calculer sur une lecture partielle).
 */

type Erreur = { message: string; code?: string };
type Reponse<T> = { data: T[] | null; error: Erreur | null };
type Paginable<T> = { range: (de: number, a: number) => PromiseLike<Reponse<T>> };

/** Identifiants par requête : une centaine d'UUID reste loin de la longueur maximale d'une adresse. */
export const TAILLE_LOT = 150;
/** Le plafond de lignes de Supabase par requête. */
export const TAILLE_PAGE = 1000;

export async function lireParLots<T>(
  ids: readonly string[],
  fabrique: (lot: string[]) => Paginable<T>,
  { taille = TAILLE_LOT, page = TAILLE_PAGE }: { taille?: number; page?: number } = {},
): Promise<Reponse<T>> {
  const tout: T[] = [];
  for (let i = 0; i < ids.length; i += taille) {
    const lot = ids.slice(i, i + taille);
    for (let de = 0; ; de += page) {
      const { data, error } = await fabrique(lot).range(de, de + page - 1);
      if (error) return { data: null, error };
      const lignes = data ?? [];
      tout.push(...lignes);
      if (lignes.length < page) break;
    }
  }
  return { data: tout, error: null };
}

/** Lit une table entière page par page (sans liste d'identifiants). */
export async function lireToutesLesPages<T>(
  fabrique: () => Paginable<T>,
  page = TAILLE_PAGE,
): Promise<Reponse<T>> {
  const tout: T[] = [];
  for (let de = 0; ; de += page) {
    const { data, error } = await fabrique().range(de, de + page - 1);
    if (error) return { data: null, error };
    const lignes = data ?? [];
    tout.push(...lignes);
    if (lignes.length < page) break;
  }
  return { data: tout, error: null };
}

/**
 * Fait passer `fn` sur chaque élément, au plus `limite` à la fois.
 * Les envois de rappels se faisaient un par un : à un tiers de seconde par
 * personne, quelques centaines d'abonnés dépassaient la durée maximale
 * d'une fonction Vercel, et la fin de la liste ne recevait rien.
 */
export async function enParallele<T>(
  elements: readonly T[],
  limite: number,
  fn: (element: T) => Promise<void>,
): Promise<void> {
  let suivant = 0;
  const ouvrier = async () => {
    while (suivant < elements.length) {
      const element = elements[suivant++];
      try { await fn(element); } catch (e) {
        console.warn("[enParallele] un élément a échoué :", e instanceof Error ? e.message : e);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limite, elements.length) }, ouvrier));
}
