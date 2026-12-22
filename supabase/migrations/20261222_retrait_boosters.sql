-- Arrêter la distribution, les rappels et l'accès aux cartes d'exercices.
-- Conserver les données historiques et les crédits d'EXP déjà enregistrés.
begin;

do $$
declare
  signature text;
  nom_table text;
  fonction regprocedure;
  relation regclass;
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'boosters-prets';
  end if;

  foreach signature in array array[
    'public.ouvrir_booster_exercices()',
    'public.ouvrir_booster_exercices_v2(boolean)',
    'public.ouvrir_booster_exercices_v3()',
    'public.ouvrir_booster_exercices_v4(uuid)',
    'public.ouvrir_booster_exercices_v5(uuid)',
    'public.ouvrir_booster_illimite(uuid,uuid)',
    'public.enregistrer_booster_illimite(uuid,uuid,jsonb)',
    'public.tirer_booster_exercices()',
    'public.tirer_booster_exercices(uuid)',
    'public.reserve_booster(uuid,timestamptz)',
    'public.mes_chances_booster()',
    'public.chances_booster(uuid)',
    'public.classement_collection(text)',
    'public.detenteurs_carte(text,text)',
    'public.cartes_detenues_boosters()',
    'public.bonus_parrainage(uuid)',
    'public.etat_parrainage(uuid)',
    'public.valider_parrainage(uuid,text,timestamptz)'
  ] loop
    fonction := to_regprocedure(signature);
    if fonction is not null then
      execute format('revoke execute on function %s from public, anon, authenticated, service_role', fonction);
    end if;
  end loop;

  foreach nom_table in array array[
    'public.boosters_exercices', 'public.boosters_illimites',
    'public.boosters_notifies', 'public.boosters_bonus_ouverts',
    'public.codes_parrainage', 'public.parrainages'
  ] loop
    relation := to_regclass(nom_table);
    if relation is not null then
      execute format('revoke all on table %s from public, anon, authenticated', relation);
    end if;
  end loop;
end
$$;

commit;
