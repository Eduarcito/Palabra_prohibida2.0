begin;
alter table public.rooms drop constraint rooms_card_id_check, add check (card_id between 0 and 54);
alter table public.games drop constraint games_card_id_check, add check (card_id between 0 and 54);
alter table public.games drop constraint games_owner_id_round_number_key;
create unique index solo_edition_round on public.games(owner_id, (card_id >= 35), round_number)
  where room_code is null;
drop index public.one_active_game_per_owner;
create unique index one_active_game_per_edition on public.games(owner_id, (card_id >= 35))
  where room_code is null and state = 'active';

create function public.start_edition(p_owner uuid, p_restart boolean, p_anime boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.games; n integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 0));
  select * into g from public.games where owner_id = p_owner and room_code is null
    and (card_id >= 35) = p_anime order by round_number desc limit 1;
  if found and (not p_restart or g.state = 'active') then return to_jsonb(g); end if;
  n := coalesce(g.round_number, 0) + 1;
  insert into public.games(owner_id,round_number,card_id)
    values(p_owner,n,case when p_anime then 35 + (n-1)%20 else (n-1)%5 end)
    returning * into g;
  return to_jsonb(g);
end $$;
revoke all on function public.start_edition(uuid,boolean,boolean) from public, anon, authenticated;
grant execute on function public.start_edition(uuid,boolean,boolean) to service_role;
create or replace function public.start_game(p_owner uuid, p_restart boolean default false)
returns jsonb language sql security invoker set search_path = '' as $$
  select public.start_edition(p_owner,p_restart,false);
$$;
create or replace function public.advance_room(p_owner uuid, p_code text, p_previous uuid)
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
  select card into next_card from generate_series(case when first_card >= 35 then 35 else 0 end, case when first_card >= 35 then 54 else 34 end) as cards(card)
    where card <> first_card order by
      case when first_card >= 35 and first_card not in (35,45)
        and card = case when ascii(left(p_code,1)) % 2 = 0 then 35 else 45 end then 0 else 1 end,
      md5(p_code || ':' || card::text), card
    offset (g.room_stage - 1) limit 1;
  insert into public.games(room_code, owner_id, nickname, room_stage, card_id, first_game)
    values(p_code, p_owner, g.nickname, g.room_stage + 1, next_card, coalesce(g.first_game,g.id))
    returning * into g;
  return to_jsonb(g);
end $$;
commit;
