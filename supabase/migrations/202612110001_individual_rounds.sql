-- Apply once in the Supabase SQL Editor, or use `supabase db push`.
-- Browser clients may only read their own rounds. Only the verified server writes.
create table public.games (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  round_number integer not null check (round_number > 0),
  card_id integer not null check (card_id between 0 and 4),
  state text not null default 'active' check (state in ('active', 'won', 'lost')),
  attempts integer not null default 0 check (attempts between 0 and 5),
  turns jsonb not null default '[]'::jsonb check (jsonb_typeof(turns) = 'array'),
  pending_request uuid,
  pending_clue text,
  lease_token uuid,
  lease_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, round_number),
  check (jsonb_array_length(turns) = attempts)
);
create unique index one_active_game_per_owner on public.games(owner_id) where state = 'active';
alter table public.games enable row level security;
revoke all on public.games from anon, authenticated;
grant select on public.games to authenticated;
grant all on public.games to service_role;
create policy own_games_only on public.games for select to authenticated
  using ((select auth.uid()) = owner_id);

create function public.start_game(p_owner uuid, p_restart boolean default false)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.games; n integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 0));
  select * into g from public.games where owner_id = p_owner order by round_number desc limit 1;
  if found and (not p_restart or g.state = 'active') then return to_jsonb(g); end if;
  n := coalesce(g.round_number, 0) + 1;
  insert into public.games(owner_id, round_number, card_id)
    values (p_owner, n, (n - 1) % 5) returning * into g;
  return to_jsonb(g);
end $$;

-- A short lease spans the AI request. The expected counter prevents two tabs
-- from turning simultaneous requests into two different valid attempts.
create function public.claim_turn(p_owner uuid, p_game uuid, p_request uuid, p_expected integer, p_clue text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_game and owner_id = p_owner for update;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  if exists(select 1 from jsonb_array_elements(g.turns) t where t->>'requestId' = p_request::text) then
    return jsonb_build_object('replay', true, 'game', to_jsonb(g));
  end if;
  if g.state <> 'active' then return jsonb_build_object('error', 'finished'); end if;
  if g.attempts <> p_expected then return jsonb_build_object('error', 'stale'); end if;
  if g.lease_until > clock_timestamp() then return jsonb_build_object('error', 'busy'); end if;
  if p_request is null or p_clue is null or char_length(p_clue) not between 1 and 160 then
    return jsonb_build_object('error', 'invalid');
  end if;
  update public.games set pending_request = p_request, pending_clue = p_clue,
    lease_token = gen_random_uuid(), lease_until = clock_timestamp() + interval '55 seconds'
    where id = p_game returning * into g;
  return jsonb_build_object('game', to_jsonb(g), 'lease', g.lease_token);
end $$;

create function public.finish_turn(p_owner uuid, p_game uuid, p_request uuid, p_lease uuid, p_guess text, p_won boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.games; next_attempt integer;
begin
  select * into g from public.games where id = p_game and owner_id = p_owner for update;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  if exists(select 1 from jsonb_array_elements(g.turns) t where t->>'requestId' = p_request::text) then
    return jsonb_build_object('replay', true, 'game', to_jsonb(g));
  end if;
  if g.lease_token is distinct from p_lease or g.pending_request is distinct from p_request
     or g.lease_token is null or g.state <> 'active' then return jsonb_build_object('error', 'stale'); end if;
  if p_guess is null or char_length(p_guess) not between 1 and 48 or p_won is null then
    return jsonb_build_object('error', 'invalid');
  end if;
  next_attempt := g.attempts + 1;
  update public.games set
    attempts = next_attempt,
    state = case when p_won then 'won' when next_attempt = 5 then 'lost' else 'active' end,
    turns = turns || jsonb_build_array(jsonb_build_object('requestId', p_request, 'clue', g.pending_clue,
      'guess', p_guess, 'number', next_attempt)),
    pending_request = null, pending_clue = null, lease_token = null, lease_until = null, updated_at = now()
    where id = p_game returning * into g;
  return jsonb_build_object('game', to_jsonb(g));
end $$;

create function public.release_turn(p_owner uuid, p_game uuid, p_lease uuid)
returns void language sql security invoker set search_path = '' as $$
  update public.games set pending_request = null, pending_clue = null, lease_token = null, lease_until = null
    where id = p_game and owner_id = p_owner and lease_token = p_lease;
$$;

revoke all on function public.start_game(uuid, boolean) from public, anon, authenticated;
revoke all on function public.claim_turn(uuid, uuid, uuid, integer, text) from public, anon, authenticated;
revoke all on function public.finish_turn(uuid, uuid, uuid, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.release_turn(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.start_game(uuid, boolean) to service_role;
grant execute on function public.claim_turn(uuid, uuid, uuid, integer, text) to service_role;
grant execute on function public.finish_turn(uuid, uuid, uuid, uuid, text, boolean) to service_role;
grant execute on function public.release_turn(uuid, uuid, uuid) to service_role;
