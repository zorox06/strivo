-- Groups with named places (A1 to B5), a match for third place, and a way to
-- correct a saved score. Only adds columns and functions. Running it again is safe.
begin;

alter table public.categories add column if not exists group_count integer check (group_count between 2 and 8);
alter table public.categories add column if not exists qualifiers integer not null default 2 check (qualifiers between 1 and 4);
alter table public.categories add column if not exists third_place boolean not null default false;
alter table public.categories add column if not exists group_size integer check (group_size between 4 and 8);
alter table public.entries add column if not exists place text check (place ~ '^[A-H][1-8]$');
create unique index if not exists entries_place on public.entries (category_id, place);
alter table public.matches add column if not exists loser_match_id uuid references public.matches(id) on delete set null;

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
  update matches m set next_match_id = (r->>'next_match_id')::uuid, loser_match_id = (r->>'loser_match_id')::uuid
  from jsonb_array_elements(p_rows) r
  where m.id = (r->>'id')::uuid and r->>'next_match_id' is not null;
  update categories set status = 'in_progress', rounds_planned = p_rounds where id = p_category;
  update tournaments set status = 'in_progress' where id = v_tournament;
end $$;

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

  -- The losing semi-finalists meet for third place.
  if v_match.loser_match_id is not null then
    if v_match.slot % 2 = 1 then
      update matches set entry_a_id = case when p_winner = v_match.entry_a_id then v_match.entry_b_id else v_match.entry_a_id end where id = v_match.loser_match_id;
    else
      update matches set entry_b_id = case when p_winner = v_match.entry_a_id then v_match.entry_b_id else v_match.entry_a_id end where id = v_match.loser_match_id;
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

  if v_match.loser_match_id is not null then
    select * into v_next from matches where id = v_match.loser_match_id for update;
    if v_next.status <> 'pending' then raise exception 'next_started'; end if;
  end if;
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
  if v_match.loser_match_id is not null then
    if v_match.slot % 2 = 1 then
      update matches set entry_a_id = null where id = v_match.loser_match_id;
    else
      update matches set entry_b_id = null where id = v_match.loser_match_id;
    end if;
  end if;
  update matches set status = 'in_progress', winner_id = null, completed_at = null where id = p_match;
  update categories set status = 'in_progress' where id = v_match.category_id returning tournament_id into v_tournament;
  update tournaments set status = 'in_progress' where id = v_tournament;
  insert into audit_log (tournament_id, actor_id, action, details) values (v_tournament, p_actor, 'result_reopened', p_details);
end $$;

-- Corrects a saved score. Ratings move by the difference, so later matches keep theirs.
create or replace function public.correct_result(
  p_match uuid, p_winner uuid, p_scores jsonb, p_changes jsonb, p_actor uuid, p_details jsonb
) returns void language plpgsql set search_path = public as $$
declare
  v_match matches%rowtype;
  v_loser uuid;
  v_shift integer;
  c jsonb;
  h rating_history%rowtype;
begin
  select * into v_match from matches where id = p_match for update;
  if not found or v_match.status <> 'completed' then raise exception 'not_saved'; end if;
  if p_winner is null or p_winner not in (v_match.entry_a_id, v_match.entry_b_id) then raise exception 'bad_winner'; end if;
  if v_match.stage = 'swiss' then raise exception 'next_started'; end if;
  if v_match.stage = 'group' and exists (select 1 from matches where category_id = v_match.category_id and stage = 'knockout') then
    raise exception 'knockout_made';
  end if;
  if p_winner <> v_match.winner_id then
    v_loser := v_match.winner_id;
    if exists (select 1 from matches where id in (v_match.next_match_id, v_match.loser_match_id) and status <> 'pending') then
      raise exception 'next_started';
    end if;
    if v_match.slot % 2 = 1 then
      update matches set entry_a_id = p_winner where id = v_match.next_match_id;
      update matches set entry_a_id = v_loser where id = v_match.loser_match_id;
    else
      update matches set entry_b_id = p_winner where id = v_match.next_match_id;
      update matches set entry_b_id = v_loser where id = v_match.loser_match_id;
    end if;
  end if;
  perform 1 from profiles where id in (select player_id from rating_history where match_id = p_match) order by id for update;
  for c in select * from jsonb_array_elements(p_changes) loop
    select * into h from rating_history where match_id = p_match and player_id = (c->>'playerId')::uuid;
    if not found then continue; end if;
    v_shift := (c->>'delta')::int - h.delta;
    update rating_history set rating_before = rating_before + v_shift, rating_after = rating_after + v_shift
      where player_id = h.player_id and created_at > h.created_at;
    update rating_history set rating_after = rating_before + (c->>'delta')::int, delta = (c->>'delta')::int,
      margin = (c->>'margin')::real, won = (c->>'won')::boolean where id = h.id;
    update profiles set rating = rating + v_shift, peak_rating = greatest(peak_rating, rating + v_shift) where id = h.player_id;
  end loop;
  update matches set winner_id = p_winner, set_scores = p_scores, rally_log = '' where id = p_match;
  insert into audit_log (tournament_id, actor_id, action, details)
  select tournament_id, p_actor, 'result_corrected', p_details from categories where id = v_match.category_id;
end $$;
revoke all on function public.correct_result(uuid, uuid, jsonb, jsonb, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.correct_result(uuid, uuid, jsonb, jsonb, uuid, jsonb) to service_role;

commit;

notify pgrst, 'reload schema';
