-- Audit de sécurité du 2026-11-28 (vidéo « t'as vibe codé une app ? »).
-- Rejouable.
--
-- 1) Les deux vues de l'ancienne « saison » (direction abandonnée le
--    2026-07-20) se lisaient SANS COMPTE : season_eclats rendait l'identifiant
--    de chaque membre avec son total d'éclats. Plus aucun écran public ne les
--    lit : on les ferme aux visiteurs non connectés.
revoke select on public.season_scores from anon;
revoke select on public.season_eclats from anon;

-- 2) Le seul avertissement « search_path modifiable » de l'advisor Supabase.
alter function public.jokers_par_mois_aura(numeric) set search_path = public;
