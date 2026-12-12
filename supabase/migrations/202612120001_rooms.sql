begin;

create table public.rooms (
  code text primary key,
  creation_id uuid not null unique,
  creator uuid not null references auth.users(id) on delete cascade,
  card_id integer not null check (card_id between 0 and 34)
);
alter table public.rooms enable row level security;
revoke all on public.rooms from public, anon, authenticated;
grant all on public.rooms to service_role;

alter table public.games
  add column room_code text references public.rooms(code) on delete cascade,
  add column nickname text,
  alter column round_number drop not null,
  drop constraint games_card_id_check,
  add check (card_id between 0 and 34),
  add check ((room_code is null and round_number is not null and nickname is null)
          or (room_code is not null and round_number is null and nickname is not null
              and char_length(nickname) between 1 and 24)),
  add unique (room_code, owner_id);
drop index public.one_active_game_per_owner;
create unique index one_active_game_per_owner on public.games(owner_id)
  where state = 'active' and room_code is null;

create or replace function public.start_game(p_owner uuid, p_restart boolean default false)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.games; n integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 0));
  select * into g from public.games where owner_id = p_owner and room_code is null
    order by round_number desc limit 1;
  if found and (not p_restart or g.state = 'active') then return to_jsonb(g); end if;
  n := coalesce(g.round_number, 0) + 1;
  insert into public.games(owner_id, round_number, card_id)
    values (p_owner, n, (n - 1) % 5) returning * into g;
  return to_jsonb(g);
end $$;

create table public.room_scores (
  game_id uuid primary key references public.games(id) on delete cascade,
  room_code text not null,
  nickname text not null,
  state text not null,
  attempts integer not null
);
create index room_score_lookup on public.room_scores(room_code);
alter table public.room_scores enable row level security;
revoke all on public.room_scores from public, anon, authenticated;
grant select on public.room_scores to authenticated;
grant all on public.room_scores to service_role;
create policy scores_for_members on public.room_scores for select to authenticated
  using (exists (select 1 from public.games g where g.room_code = room_scores.room_code
    and g.owner_id = (select auth.uid())));

create function public.update_room_score() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.room_scores values (new.id, new.room_code, new.nickname, new.state, new.attempts)
  on conflict (game_id) do update set state = excluded.state, attempts = excluded.attempts;
  return new;
end $$;
create trigger publish_room_score after insert or update of attempts, state on public.games
  for each row when (new.room_code is not null) execute function public.update_room_score();

create function public.enter_room(p_owner uuid, p_name text, p_code text, p_creation uuid, p_card integer)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare r public.rooms; g public.games;
begin
  if p_creation is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_creation::text, 1));
    select * into r from public.rooms where creation_id = p_creation and creator = p_owner;
    if not found then
      loop
        insert into public.rooms values (upper(left(replace(gen_random_uuid()::text, '-', ''), 8)), p_creation, p_owner, p_card)
          on conflict (code) do nothing returning * into r;
        exit when found;
      end loop;
    end if;
  else
    select * into r from public.rooms where code = p_code;
    if not found then return jsonb_build_object('error','room_unknown'); end if;
  end if;
  insert into public.games(owner_id, card_id, room_code, nickname)
    values (p_owner, r.card_id, r.code, trim(p_name)) on conflict (room_code, owner_id) do nothing;
  select * into g from public.games where owner_id = p_owner and room_code = r.code;
  return to_jsonb(g);
end $$;
revoke all on function public.enter_room(uuid,text,text,uuid,integer) from public, anon, authenticated;
grant execute on function public.enter_room(uuid,text,text,uuid,integer) to service_role;
alter publication supabase_realtime add table public.room_scores;
commit;
