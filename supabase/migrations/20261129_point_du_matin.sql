-- ════════════════════════════════════════════════════════════════════
-- Le point du matin et la case du jour (maquette du 2026-11-29, GO de
-- Louis le même jour).
--
-- 1. `cases_du_jour` : une ligne par personne et par jour parisien. Le
--    matin (sommeil, corps, énergie, forme, zones d'une gêne, suivi de la
--    gêne, ce qui a été choisi) et le soir (ressenti de la séance, une
--    note privée). Lisible et écrite par sa seule propriétaire.
-- 2. `point_du_matin_aura()` : +5 EXP, une fois par jour, seulement si le
--    matin du jour a été répondu.
-- 3. Une gêne peut REMPLACER les mouvements qui sollicitent la zone
--    (mode `remplacer`), en plus de les retirer (`eviter`).
--
-- Rejouable. Après 20261124_entrainement_manques.sql.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.cases_du_jour (
  user_id    uuid not null references auth.users(id) on delete cascade,
  jour       date not null,
  sommeil    smallint check (sommeil between 0 and 2),
  corps      text check (corps in ('bien', 'courbatures', 'gene')),
  energie    smallint check (energie between 0 and 2),
  forme      text check (forme in ('pleine', 'moyenne', 'petite')),
  zones      jsonb check (zones is null or (jsonb_typeof(zones) = 'array' and jsonb_array_length(zones) between 1 and 39)),
  suivi      text check (suivi in ('mieux', 'pareil', 'pire')),
  choix      text check (choix is null or char_length(choix) <= 40),
  ressenti   text check (ressenti in ('facile', 'juste', 'dur')),
  note       text check (note is null or char_length(note) <= 280),
  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now(),
  primary key (user_id, jour)
);

alter table public.cases_du_jour enable row level security;

drop policy if exists "cases du jour : la mienne" on public.cases_du_jour;
create policy "cases du jour : la mienne" on public.cases_du_jour
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on public.cases_du_jour from anon;
grant select, insert, update, delete on public.cases_du_jour to authenticated;

create or replace function public.cases_du_jour_modifie()
returns trigger language plpgsql set search_path = public as $$
begin
  new.modifie_le := now();
  return new;
end;
$$;

drop trigger if exists cases_du_jour_modifie on public.cases_du_jour;
create trigger cases_du_jour_modifie before update on public.cases_du_jour
  for each row execute function public.cases_du_jour_modifie();


/* +5 EXP pour le point du matin. */
alter table public.aura_mission_credits
  drop constraint if exists aura_mission_credits_mission_id_check;
alter table public.aura_mission_credits
  add constraint aura_mission_credits_mission_id_check check (mission_id = any (array[
    'connexion', 'seance', 'repas', 'journee_complete',
    'double_seance', 'leve_tot', 'nutrition_complete', 'objectif_accompli',
    'semaine_active', 'semaine_reguliere', 'semaine_parfaite', 'semaine_intense',
    'mouvement_du_jour', 'relais_gagne', 'booster', 'point_du_matin'
  ]::text[]));

create or replace function public.point_du_matin_aura()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user  uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Paris')::date;
begin
  if v_user is null then
    return null;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('point_du_matin:' || v_user::text, 0));
  if not exists (
    select 1 from public.cases_du_jour
     where user_id = v_user and jour = v_today and forme is not null
  ) then
    return false;
  end if;
  if exists (
    select 1 from public.aura_mission_credits
     where user_id = v_user and mission_id = 'point_du_matin' and period_key = v_today::text
  ) then
    return false;
  end if;
  perform public.crediter_mission_aura(v_user, 'point_du_matin', 'day', v_today::text, 5, false);
  return true;
end;
$$;

revoke all on function public.point_du_matin_aura() from public, anon;
grant execute on function public.point_du_matin_aura() to authenticated;


/* Une gêne qui remplace : le mode `remplacer` rejoint le vocabulaire. */
alter table public.situations drop constraint if exists situations_reglages;
alter table public.situations add constraint situations_reglages check (jsonb_typeof(reglages) = 'object' and (
    (genre = 'moins_de_temps'
      and reglages ?& array['minutes']
      and (reglages - array['minutes']) = '{}'::jsonb
      and jsonb_typeof(reglages->'minutes') = 'number'
      and (reglages->>'minutes')::int between 10 and 90)
    or (genre = 'gene'
      and reglages ?& array['zones', 'mode']
      and (reglages - array['zones', 'mode', 'choix', 'pauses']) = '{}'::jsonb
      and jsonb_typeof(reglages->'zones') = 'array'
      and jsonb_array_length(reglages->'zones') between 1 and 39
      and reglages->>'mode' in ('eviter', 'alleger', 'un', 'remplacer')
      and (not reglages ? 'choix' or jsonb_typeof(reglages->'choix') = 'object')
      and (not reglages ? 'pauses' or jsonb_typeof(reglages->'pauses') = 'object'))
    or (genre = 'energie'
      and reglages ?& array['mode']
      and (reglages - array['mode']) = '{}'::jsonb
      and reglages->>'mode' in ('leger', 'pause'))
    or (genre = 'materiel'
      and reglages ?& array['lieu']
      and (reglages - array['lieu']) = '{}'::jsonb
      and reglages->>'lieu' in ('poids', 'halteres'))
    or (genre = 'evenement' and reglages = '{}'::jsonb and fin - debut <= 1)
    or (genre in ('autre_sport', 'jours_moment')
      and (reglages - array['jours']) = '{}'::jsonb
      and coalesce(public.jours_semaine_valides(reglages->'jours'), false))
  ));
