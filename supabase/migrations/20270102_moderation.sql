begin;
create table public.blocages (
  auteur uuid default auth.uid() references public.profiles(id) on delete cascade,
  cible uuid references public.profiles(id) on delete cascade,
  primary key (auteur,cible), check (auteur <> cible)
);
create table public.signalements (
  auteur uuid default auth.uid() references public.profiles(id) on delete cascade,
  cible uuid references public.profiles(id) on delete cascade,
  fil uuid not null references public.conversations(id) on delete cascade,
  motif text not null check (length(trim(motif)) between 1 and 500),
  cree_le timestamptz not null default now(),
  primary key (auteur,cible,fil,cree_le), check (auteur <> cible)
);
alter table public.blocages enable row level security;
alter table public.signalements enable row level security;
revoke all on public.blocages, public.signalements from public, anon, authenticated;
grant select, delete, insert(cible) on public.blocages to authenticated;
grant insert(cible,fil,motif) on public.signalements to authenticated;
grant select on public.signalements to service_role;
create policy mes_blocages on public.blocages for all to authenticated
  using (auteur = auth.uid()) with check (auteur = auth.uid());
create policy signaler_membre on public.signalements for insert to authenticated
  with check (auteur = auth.uid() and exists (
    select 1 from public.conversation_members a join public.conversation_members b using(conversation_id)
    where a.conversation_id = fil and a.user_id = auth.uid() and b.user_id = cible
  ));

create function public.contact_ferme(personne uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.blocages where
    (auteur = auth.uid() and cible = personne) or (auteur = personne and cible = auth.uid()))
$$;
revoke all on function public.contact_ferme(uuid) from public, anon;
grant execute on function public.contact_ferme(uuid) to authenticated;

-- Vérifier aussi les envois faits via RPC ou avec la clé de service.
create function public.verifier_blocage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  expediteur uuid;
  destinataires uuid[];
begin
  if tg_table_name = 'followers' then
    expediteur := new.follower_id;
    destinataires := array[new.following_id];
  else
    expediteur := new.user_id;
    if expediteur is null then return new; end if;
    select array_agg(m.user_id) into destinataires
      from public.conversation_members m join public.conversations c on c.id = m.conversation_id
      where c.id = new.conversation_id and c.type = 'duo' and m.user_id <> expediteur;
  end if;
  if exists (select from public.blocages where
    (auteur = expediteur and cible = any(destinataires)) or
    (cible = expediteur and auteur = any(destinataires))) then
    raise exception 'Contact indisponible' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger blocage_messages before insert or update of contenu, conversation_id, user_id on public.messages
  for each row execute function public.verifier_blocage();
create trigger blocage_demandes before insert or update on public.followers
  for each row execute function public.verifier_blocage();
commit;
