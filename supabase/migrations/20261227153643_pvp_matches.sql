-- ---------------------------------------------------------------------------
-- Raidbound TCG — online turn-based PvP matches (friend codes, Realtime sync)
-- Host = engine side 'player', Guest = engine side 'ai' (clients swap views).
-- ---------------------------------------------------------------------------

create table if not exists public.pvp_matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_id uuid not null references auth.users (id) on delete cascade,
  guest_id uuid references auth.users (id) on delete set null,
  host_name text not null default 'Raider',
  guest_name text,
  status text not null default 'waiting'
    check (status in ('waiting', 'active', 'finished', 'abandoned')),
  host_deck jsonb not null,
  guest_deck jsonb,
  state jsonb,
  version integer not null default 1,
  winner_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pvp_matches_host_idx on public.pvp_matches (host_id);
create index if not exists pvp_matches_guest_idx on public.pvp_matches (guest_id);
create index if not exists pvp_matches_status_idx on public.pvp_matches (status);

alter table public.pvp_matches enable row level security;

drop policy if exists "Participants can read own PvP matches" on public.pvp_matches;
create policy "Participants can read own PvP matches"
  on public.pvp_matches for select
  to authenticated
  using (auth.uid() = host_id or auth.uid() = guest_id);

revoke insert, update, delete on table public.pvp_matches from anon, authenticated;
grant select on table public.pvp_matches to authenticated;

create or replace function public.pvp_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists pvp_touch_updated_at on public.pvp_matches;
create trigger pvp_touch_updated_at
  before update on public.pvp_matches
  for each row
  execute function public.pvp_touch_updated_at();

create or replace function public.pvp_create_match(
  p_host_deck jsonb,
  p_host_name text default 'Raider'
)
returns public.pvp_matches
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_row public.pvp_matches;
  v_attempt int := 0;
begin
  if v_uid is null then
    raise exception 'Sign in required for PvP.';
  end if;
  if p_host_deck is null or jsonb_typeof(p_host_deck) <> 'object' then
    raise exception 'Invalid deck data.';
  end if;
  if jsonb_typeof(p_host_deck->'bosses') is distinct from 'array'
     or jsonb_array_length(p_host_deck->'bosses') <> 6 then
    raise exception 'PvP decks must contain exactly 6 bosses.';
  end if;
  if jsonb_typeof(p_host_deck->'spells') is distinct from 'array'
     or jsonb_array_length(p_host_deck->'spells') <> 5 then
    raise exception 'PvP decks must contain exactly 5 spells.';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.pvp_matches (code, host_id, host_name, host_deck)
      values (
        v_code,
        v_uid,
        left(coalesce(nullif(trim(p_host_name), ''), 'Raider'), 20),
        p_host_deck
      )
      returning * into v_row;
      exit;
    exception when unique_violation then
      if v_attempt >= 10 then
        raise exception 'Could not allocate a match code.';
      end if;
    end;
  end loop;
  return v_row;
end;
$$;

create or replace function public.pvp_lookup_match(p_code text)
returns public.pvp_matches
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.pvp_matches;
  v_code text := upper(trim(coalesce(p_code, '')));
begin
  if v_uid is null then
    raise exception 'Sign in required for PvP.';
  end if;
  select * into v_row from public.pvp_matches where code = v_code;
  if not found then
    raise exception 'Match code not found.';
  end if;
  if v_row.status <> 'waiting'
     and v_uid is distinct from v_row.host_id
     and v_uid is distinct from v_row.guest_id then
    raise exception 'Match code not found.';
  end if;
  return v_row;
end;
$$;

create or replace function public.pvp_join_match(
  p_code text,
  p_guest_deck jsonb,
  p_state jsonb,
  p_guest_name text default 'Raider'
)
returns public.pvp_matches
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.pvp_matches;
  v_code text := upper(trim(coalesce(p_code, '')));
begin
  if v_uid is null then
    raise exception 'Sign in required for PvP.';
  end if;
  if p_guest_deck is null or jsonb_typeof(p_guest_deck) <> 'object' then
    raise exception 'Invalid deck data.';
  end if;
  if jsonb_typeof(p_guest_deck->'bosses') is distinct from 'array'
     or jsonb_array_length(p_guest_deck->'bosses') <> 6 then
    raise exception 'PvP decks must contain exactly 6 bosses.';
  end if;
  if jsonb_typeof(p_guest_deck->'spells') is distinct from 'array'
     or jsonb_array_length(p_guest_deck->'spells') <> 5 then
    raise exception 'PvP decks must contain exactly 5 spells.';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'Invalid match state.';
  end if;

  select * into v_row from public.pvp_matches where code = v_code for update;
  if not found then
    raise exception 'Match code not found.';
  end if;
  if v_row.status <> 'waiting' then
    raise exception 'This match is no longer open.';
  end if;
  if v_uid = v_row.host_id then
    raise exception 'You cannot join your own match.';
  end if;
  if v_row.guest_id is not null then
    raise exception 'This match already has two players.';
  end if;

  update public.pvp_matches
  set
    guest_id = v_uid,
    guest_name = left(coalesce(nullif(trim(p_guest_name), ''), 'Raider'), 20),
    guest_deck = p_guest_deck,
    state = p_state,
    status = 'active',
    version = version + 1
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.pvp_apply_state(
  p_match_id uuid,
  p_expected_version integer,
  p_state jsonb
)
returns public.pvp_matches
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.pvp_matches;
  v_side text;
  v_phase text;
  v_expected_side text;
  v_winner_side text;
  v_winner_id uuid;
  v_status text := 'active';
begin
  if v_uid is null then
    raise exception 'Sign in required for PvP.';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'Invalid match state.';
  end if;

  select * into v_row from public.pvp_matches where id = p_match_id for update;
  if not found then
    raise exception 'Match not found.';
  end if;
  if v_uid is distinct from v_row.host_id and v_uid is distinct from v_row.guest_id then
    raise exception 'You are not a participant in this match.';
  end if;
  if v_row.status <> 'active' then
    raise exception 'This match is no longer active.';
  end if;
  if v_row.version <> p_expected_version then
    raise exception 'Match state is out of date — refreshing.' using errcode = '40001';
  end if;

  v_side := case when v_uid = v_row.host_id then 'player' else 'ai' end;
  v_phase := coalesce(v_row.state->>'phase', 'setup');
  if v_phase = 'battle' then
    v_expected_side := coalesce(
      v_row.state->'pending'->>'player',
      v_row.state->>'activePlayer'
    );
    if v_expected_side is distinct from v_side then
      raise exception 'It is not your turn.';
    end if;
  end if;

  v_winner_side := p_state->>'winner';
  if v_winner_side = 'player' then
    v_winner_id := v_row.host_id;
    v_status := 'finished';
  elsif v_winner_side = 'ai' then
    v_winner_id := v_row.guest_id;
    v_status := 'finished';
  end if;

  update public.pvp_matches
  set
    state = p_state,
    version = version + 1,
    status = v_status,
    winner_id = coalesce(v_winner_id, winner_id)
  where id = p_match_id
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.pvp_forfeit_match(p_match_id uuid)
returns public.pvp_matches
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.pvp_matches;
  v_other_side text;
  v_winner uuid;
begin
  if v_uid is null then
    raise exception 'Sign in required for PvP.';
  end if;
  select * into v_row from public.pvp_matches where id = p_match_id for update;
  if not found then
    raise exception 'Match not found.';
  end if;
  if v_uid is distinct from v_row.host_id and v_uid is distinct from v_row.guest_id then
    raise exception 'You are not a participant in this match.';
  end if;
  if v_row.status in ('finished', 'abandoned') then
    raise exception 'This match is already over.';
  end if;

  if v_row.status = 'waiting' then
    update public.pvp_matches
    set status = 'abandoned', version = version + 1
    where id = v_row.id
    returning * into v_row;
    return v_row;
  end if;

  if v_uid = v_row.host_id then
    v_other_side := 'ai';
    v_winner := v_row.guest_id;
  else
    v_other_side := 'player';
    v_winner := v_row.host_id;
  end if;

  update public.pvp_matches
  set
    status = 'finished',
    winner_id = v_winner,
    state = case
      when state is not null then jsonb_set(state, '{winner}', to_jsonb(v_other_side), true)
      else state
    end,
    version = version + 1
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.pvp_create_match(jsonb, text) from public, anon;
revoke all on function public.pvp_lookup_match(text) from public, anon;
revoke all on function public.pvp_join_match(text, jsonb, jsonb, text) from public, anon;
revoke all on function public.pvp_apply_state(uuid, integer, jsonb) from public, anon;
revoke all on function public.pvp_forfeit_match(uuid) from public, anon;

grant execute on function public.pvp_create_match(jsonb, text) to authenticated;
grant execute on function public.pvp_lookup_match(text) to authenticated;
grant execute on function public.pvp_join_match(text, jsonb, jsonb, text) to authenticated;
grant execute on function public.pvp_apply_state(uuid, integer, jsonb) to authenticated;
grant execute on function public.pvp_forfeit_match(uuid) to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'pvp_matches'
  ) then
    alter publication supabase_realtime add table public.pvp_matches;
  end if;
end $$;
