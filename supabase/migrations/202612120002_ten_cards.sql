begin;

-- Existing rooms keep their original card, scores and private conversations.
alter table public.games
  add column room_stage integer not null default 1 check (room_stage between 1 and 10),
  add column first_game uuid references public.games(id) on delete cascade,
  drop constraint games_room_code_owner_id_key,
  add unique (room_code, owner_id, room_stage);
alter table public.room_scores
  add column completed integer not null default 0,
  add column wins integer not null default 0;

update public.room_scores set completed = (state <> 'active')::int, wins = (state = 'won')::int;

create or replace function public.update_room_score() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.room_scores(game_id,room_code,nickname,state,attempts,completed,wins)
    select coalesce(new.first_game,new.id), new.room_code, new.nickname, new.state,
      sum(g.attempts), count(*) filter(where g.state <> 'active'), count(*) filter(where g.state = 'won')
    from public.games g where g.room_code = new.room_code and g.owner_id = new.owner_id
  on conflict (game_id) do update set state = excluded.state, attempts = excluded.attempts,
    completed = excluded.completed, wins = excluded.wins;
  return new;
end $$;

create or replace function public.enter_room(p_owner uuid, p_name text, p_code text, p_creation uuid, p_card integer)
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
    values (p_owner, r.card_id, r.code, trim(p_name)) on conflict (room_code, owner_id, room_stage) do nothing;
  select * into g from public.games where owner_id = p_owner and room_code = r.code order by room_stage desc limit 1;
  return to_jsonb(g);
end $$;

create function public.advance_room(p_owner uuid, p_code text, p_previous uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.games; first_card integer; next_card integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text || p_code, 2));
  select * into g from public.games where room_code = p_code and owner_id = p_owner
    order by room_stage desc limit 1 for update;
  if not found then return jsonb_build_object('error','not_member'); end if;
  if g.id <> p_previous or g.state = 'active' or g.room_stage = 10 then return to_jsonb(g); end if;
  select card_id into first_card from public.rooms where code = p_code;
  -- A stable shuffle per room. The opening card is excluded from the remaining deck.
  select card into next_card from generate_series(0,34) as cards(card)
    where card <> first_card order by md5(p_code || ':' || card::text), card
    offset (g.room_stage - 1) limit 1;
  insert into public.games(room_code, owner_id, nickname, room_stage, card_id, first_game)
    values(p_code, p_owner, g.nickname, g.room_stage + 1, next_card, coalesce(g.first_game,g.id))
    returning * into g;
  return to_jsonb(g);
end $$;
revoke all on function public.advance_room(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.advance_room(uuid,text,uuid) to service_role;
commit;
