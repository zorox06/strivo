-- =====================================================================
-- Strivo database. Paste the whole file into the Supabase SQL Editor and
-- run it once on an EMPTY project. Running it again is safe.
--
-- The browser never talks to this database. The Next.js server checks who is
-- signed in with Clerk, then uses the secret key. Row Level Security is on
-- with no policies, so the public API can read and write nothing.
-- =====================================================================

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'email'
  ) then
    raise exception 'This project holds the old Strivo tables. Run this file on the new, empty project.';
  end if;
end $$;

create extension if not exists citext;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  clerk_id text unique not null,
  username citext unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  name text not null check (char_length(name) between 1 and 60),
  gender text not null check (gender in ('boys', 'girls')),
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 160),
  level text not null default 'intermediate' check (level in ('beginner', 'intermediate', 'advanced')),
  rating integer not null default 500,
  rating_deviation real not null default 120,
  peak_rating integer not null default 500,
  matches_played integer not null default 0,
  last_played_at timestamptz,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.player_contacts (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  phone text,
  show_phone boolean not null default false
);

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  date date not null default current_date,
  status text not null default 'draft' check (status in ('draft', 'in_progress', 'completed')),
  rules jsonb not null,
  courts integer not null default 2 check (courts between 1 and 20),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.tournament_managers (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  level text not null check (level in ('entries', 'full')),
  created_at timestamptz not null default now(),
  unique (tournament_id, player_id)
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  name text not null,
  type text not null check (type in ('singles', 'doubles')),
  gender text not null check (gender in ('boys', 'girls', 'mixed')),
  format text not null check (format in ('knockout', 'groups_knockout', 'swiss')),
  status text not null default 'draft' check (status in ('draft', 'in_progress', 'completed')),
  rounds_planned integer,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  player1_id uuid not null references public.profiles(id) on delete cascade,
  player2_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (player1_id <> player2_id)
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  stage text not null check (stage in ('knockout', 'group', 'swiss')),
  group_name text,
  round integer not null,
  round_name text not null,
  slot integer not null,
  entry_a_id uuid references public.entries(id),
  entry_b_id uuid references public.entries(id),
  next_match_id uuid references public.matches(id) on delete set null,
  rules jsonb not null,
  set_scores jsonb not null default '[]'::jsonb,
  rally_log text not null default '',
  winner_id uuid references public.entries(id),
  court text,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'bye')),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.rating_history (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  rating_before integer not null,
  rating_after integer not null,
  delta integer not null,
  deviation_before real not null,
  deviation_after real not null,
  peak_before integer not null,
  last_played_before timestamptz,
  expected real not null,
  opponent_rating integer not null,
  margin real not null,
  won boolean not null,
  created_at timestamptz not null default clock_timestamp(),
  unique (player_id, match_id)
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid references public.tournaments(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists profiles_rating_idx on public.profiles (rating desc);
create index if not exists categories_tournament_idx on public.categories (tournament_id);
create index if not exists entries_category_idx on public.entries (category_id);
create index if not exists entries_player1_idx on public.entries (player1_id);
create index if not exists entries_player2_idx on public.entries (player2_id);
create index if not exists matches_category_idx on public.matches (category_id);
create index if not exists matches_status_idx on public.matches (status);
create index if not exists rating_history_player_idx on public.rating_history (player_id, created_at);
create index if not exists rating_history_match_idx on public.rating_history (match_id);
create index if not exists audit_log_tournament_idx on public.audit_log (tournament_id, created_at desc);

-- A player can hold one place per category, as either half of a pair.
create or replace function public.check_entry_unique() returns trigger
language plpgsql set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.category_id::text));
  if exists (
    select 1 from entries e
    where e.category_id = new.category_id and e.id <> new.id
      and (e.player1_id in (new.player1_id, new.player2_id) or e.player2_id in (new.player1_id, new.player2_id))
  ) then
    raise exception 'already_entered';
  end if;
  return new;
end $$;
drop trigger if exists entries_unique_player on public.entries;
create trigger entries_unique_player before insert or update on public.entries
  for each row execute function public.check_entry_unique();

-- Replaces a category's matches in one step. Refuses once a match has started.
create or replace function public.publish_draw(p_category uuid, p_rows jsonb, p_rounds integer, p_append boolean, p_expected integer)
returns void language plpgsql set search_path = public as $$
declare v_tournament uuid;
begin
  select tournament_id into v_tournament from categories where id = p_category for update;
  if v_tournament is null then raise exception 'not_found'; end if;
  if (select count(*) from matches where category_id = p_category) <> p_expected then
    raise exception 'draw_changed';
  end if;
  if p_append then
    if exists (select 1 from matches where category_id = p_category and status in ('pending', 'in_progress')) then
      raise exception 'round_unfinished';
    end if;
  else
    if exists (select 1 from matches where category_id = p_category and status in ('in_progress', 'completed')) then
      raise exception 'already_started';
    end if;
    delete from matches where category_id = p_category;
  end if;
  insert into matches (id, category_id, stage, group_name, round, round_name, slot, entry_a_id, entry_b_id, rules, status, winner_id)
  select (r->>'id')::uuid, p_category, r->>'stage', r->>'group_name', (r->>'round')::int, r->>'round_name', (r->>'slot')::int,
         (r->>'entry_a_id')::uuid, (r->>'entry_b_id')::uuid, r->'rules', r->>'status', (r->>'winner_id')::uuid
  from jsonb_array_elements(p_rows) r;
  update matches m set next_match_id = (r->>'next_match_id')::uuid
  from jsonb_array_elements(p_rows) r
  where m.id = (r->>'id')::uuid and r->>'next_match_id' is not null;
  update categories set status = 'in_progress', rounds_planned = p_rounds where id = p_category;
  update tournaments set status = 'in_progress' where id = v_tournament;
end $$;

-- Saves a result, moves every rating and sends the winner on, or does nothing.
create or replace function public.save_result(
  p_match uuid, p_winner uuid, p_scores jsonb, p_log text, p_changes jsonb, p_actor uuid, p_details jsonb
) returns void language plpgsql set search_path = public as $$
declare
  v_match matches%rowtype;
  v_category categories%rowtype;
  c jsonb;
  p profiles%rowtype;
begin
  select * into v_match from matches where id = p_match for update;
  if not found then raise exception 'not_found'; end if;
  if v_match.status in ('completed', 'bye') then raise exception 'already_saved'; end if;
  if p_winner is null or p_winner not in (v_match.entry_a_id, v_match.entry_b_id) then raise exception 'bad_winner'; end if;

  perform 1 from profiles
    where id in (select (x->>'playerId')::uuid from jsonb_array_elements(p_changes) x)
    order by id for update;

  for c in select * from jsonb_array_elements(p_changes) loop
    select * into p from profiles where id = (c->>'playerId')::uuid;
    if not found or p.rating <> (c->>'before')::int then raise exception 'ratings_changed'; end if;
    insert into rating_history (player_id, match_id, rating_before, rating_after, delta, deviation_before, deviation_after,
      peak_before, last_played_before, expected, opponent_rating, margin, won)
    values (p.id, p_match, p.rating, (c->>'after')::int, (c->>'delta')::int, p.rating_deviation, (c->>'deviationAfter')::real,
      p.peak_rating, p.last_played_at, (c->>'expected')::real, (c->>'opponentRating')::int, (c->>'margin')::real, (c->>'won')::boolean);
    update profiles set
      rating = (c->>'after')::int,
      rating_deviation = (c->>'deviationAfter')::real,
      peak_rating = greatest(peak_rating, (c->>'after')::int),
      matches_played = matches_played + 1,
      last_played_at = now()
    where id = p.id;
  end loop;

  update matches set status = 'completed', winner_id = p_winner, set_scores = p_scores, rally_log = p_log,
    started_at = coalesce(started_at, now()), completed_at = now()
  where id = p_match;

  if v_match.next_match_id is not null then
    if v_match.slot % 2 = 1 then
      update matches set entry_a_id = p_winner where id = v_match.next_match_id;
    else
      update matches set entry_b_id = p_winner where id = v_match.next_match_id;
    end if;
  end if;

  select * into v_category from categories where id = v_match.category_id for update;
  if not exists (select 1 from matches where category_id = v_category.id and status in ('pending', 'in_progress'))
    and (
      v_category.format = 'knockout'
      or (v_category.format = 'groups_knockout' and v_match.stage = 'knockout')
      or (v_category.format = 'swiss' and v_match.round >= coalesce(v_category.rounds_planned, 1))
    )
  then
    update categories set status = 'completed' where id = v_category.id;
    if not exists (
      select 1 from categories k where k.tournament_id = v_category.tournament_id and k.status <> 'completed'
        and (k.status = 'in_progress' or (select count(*) from entries e where e.category_id = k.id) >= 2)
    ) then
      update tournaments set status = 'completed' where id = v_category.tournament_id;
    end if;
  end if;

  insert into audit_log (tournament_id, actor_id, action, details)
  values (v_category.tournament_id, p_actor, 'result_saved', p_details);
end $$;

-- Reopens a match saved by mistake. Only while nothing later depends on it.
create or replace function public.reopen_result(p_match uuid, p_actor uuid, p_details jsonb)
returns void language plpgsql set search_path = public as $$
declare
  v_match matches%rowtype;
  v_next matches%rowtype;
  v_tournament uuid;
  h rating_history%rowtype;
begin
  select * into v_match from matches where id = p_match for update;
  if not found or v_match.status <> 'completed' then raise exception 'not_saved'; end if;

  if v_match.next_match_id is not null then
    select * into v_next from matches where id = v_match.next_match_id for update;
    if v_next.status <> 'pending' then raise exception 'next_started'; end if;
  elsif exists (
    select 1 from matches where category_id = v_match.category_id
      and (stage <> v_match.stage or (stage = 'swiss' and round > v_match.round))
      and round > v_match.round
  ) then
    raise exception 'next_started';
  end if;

  perform 1 from profiles where id in (select player_id from rating_history where match_id = p_match) order by id for update;
  if exists (
    select 1 from rating_history a join rating_history b on b.player_id = a.player_id and b.created_at > a.created_at
    where a.match_id = p_match
  ) then
    raise exception 'played_since';
  end if;

  for h in select * from rating_history where match_id = p_match loop
    update profiles set rating = h.rating_before, rating_deviation = h.deviation_before, peak_rating = h.peak_before,
      last_played_at = h.last_played_before, matches_played = matches_played - 1
    where id = h.player_id;
  end loop;
  delete from rating_history where match_id = p_match;

  if v_match.next_match_id is not null then
    if v_match.slot % 2 = 1 then
      update matches set entry_a_id = null where id = v_match.next_match_id;
    else
      update matches set entry_b_id = null where id = v_match.next_match_id;
    end if;
  end if;
  update matches set status = 'in_progress', winner_id = null, completed_at = null where id = p_match;
  update categories set status = 'in_progress' where id = v_match.category_id returning tournament_id into v_tournament;
  update tournaments set status = 'in_progress' where id = v_tournament;
  insert into audit_log (tournament_id, actor_id, action, details) values (v_tournament, p_actor, 'result_reopened', p_details);
end $$;

-- =====================================================================
-- Access: the server's secret key only.
-- =====================================================================
do $$
declare t text; f text;
begin
  foreach t in array array['profiles', 'player_contacts', 'tournaments', 'tournament_managers', 'categories', 'entries', 'matches', 'rating_history', 'audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach f in array array[
    'publish_draw(uuid, jsonb, integer, boolean, integer)',
    'save_result(uuid, uuid, jsonb, text, jsonb, uuid, jsonb)',
    'reopen_result(uuid, uuid, jsonb)',
    'check_entry_unique()'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- Profile photos: anyone with the link can view one, only the server can add or remove one.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('avatars', 'avatars', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
    on conflict (id) do update set public = true, file_size_limit = 1048576,
      allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];
  end if;
end $$;

notify pgrst, 'reload schema';
