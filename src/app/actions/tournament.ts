'use server';

import { revalidatePath } from 'next/cache';
import { db, one, rows } from '@/lib/db';
import { me, mustManage, Problem, run } from '@/lib/action';
import { getTournament } from '@/lib/data';
import { getAccess, PLAYER_COLUMNS } from '@/lib/viewer';
import { autoPairSolos } from '@/lib/draws/autopair';
import { planDraw, planNext, type DrawPlan } from '@/lib/draws/plan';
import { BEST_OF_THREE, isBoard, ONE_SET, placesOf, type KnockoutStyle } from '@/lib/board';
import { entryName } from '@/lib/text';
import type { Category, Format, Player } from '@/lib/types';
import type { MatchRules } from '@/lib/match/rules';

const log = (tournamentId: string, actorId: string, action: string, details: Record<string, unknown>) =>
  rows(db().from('audit_log').insert({ tournament_id: tournamentId, actor_id: actorId, action, details }));

const whole = (value: unknown, low: number, high: number, message: string) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < low || n > high) throw new Problem(message);
  return n;
};

function checkRules(input: MatchRules): MatchRules {
  const sets = Number(input?.sets);
  if (sets !== 1 && sets !== 3 && sets !== 5) throw new Problem('A match is one, three or five sets.');
  const points = whole(input.points_per_set, 5, 50, 'Sets go to between 5 and 50 points.');
  const decider = sets === 1 || !input.deciding_set_points ? null : whole(input.deciding_set_points, 5, 50, 'The decider goes to between 5 and 50 points.');
  const cap = input.point_cap ? whole(input.point_cap, 5, 60, 'The cap is between 5 and 60 points.') : null;
  if (cap !== null && cap < Math.max(points, decider ?? 0)) throw new Problem('The cap can’t be lower than the points a set goes to.');
  return { sets, points_per_set: points, win_by_2: !!input.win_by_2, point_cap: cap, deciding_set_points: decider };
}

const CATEGORIES: Record<string, Pick<Category, 'type'>> = { Singles: { type: 'singles' }, Doubles: { type: 'doubles' } };
const FORMATS: Format[] = ['knockout', 'groups_knockout', 'swiss'];

export async function createTournament(input: { name: string; date: string; courts: number; rules: MatchRules; categories: { name: string; format: Format; groups: number | null; qualifiers: number; third: boolean; size: number | null }[] }) {
  return run(async () => {
    const player = await me();
    if (!player.is_admin) throw new Problem('Only the Strivo owner can start a tournament.');
    const name = String(input.name ?? '').trim();
    if (!name || name.length > 80) throw new Problem('Give the tournament a name, up to 80 characters.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) throw new Problem('Choose a date.');
    const courts = whole(input.courts, 1, 20, 'Choose between 1 and 20 courts.');
    const rules = checkRules(input.rules);
    const chosen = input.categories.filter((c) => CATEGORIES[c.name] && FORMATS.includes(c.format));
    if (!chosen.length) throw new Problem('Choose at least one category.');
    const shapes = chosen.map((c) => ({
      group_count: c.format === 'groups_knockout' && c.groups ? whole(c.groups, 2, 8, 'Choose between two and eight groups.') : null,
      qualifiers: c.format === 'groups_knockout' ? whole(c.qualifiers, 1, 4, 'Between one and four go through from each group.') : 2,
      third_place: c.format !== 'swiss' && !!c.third,
      // Named places need two groups and the top four going through.
      group_size: c.format === 'groups_knockout' && Number(c.groups) === 2 && Number(c.qualifiers) === 4 && c.size ? whole(c.size, 4, 8, 'A group has between four and eight teams.') : null,
    }));
    const created = await one<{ id: string }>(db().from('tournaments').insert({ name, date: input.date, courts, rules, created_by: player.id }).select('id').single());
    try {
      await rows(db().from('categories').insert(chosen.map((c, position) => ({ tournament_id: created!.id, name: c.name, format: c.format, position, ...shapes[position], ...CATEGORIES[c.name] }))));
    } catch (error) {
      await db().from('tournaments').delete().eq('id', created!.id);
      throw error;
    }
    await log(created!.id, player.id, 'tournament_created', {});
    revalidatePath('/tournaments');
    return { id: created!.id };
  });
}

export async function deleteTournament(tournamentId: string) {
  return run(async () => {
    await mustManage(tournamentId, 'full');
    const bundle = await getTournament(tournamentId);
    if (!bundle) throw new Problem('That tournament is gone.');
    if (bundle.matches.some((m) => m.status === 'completed')) throw new Problem('This tournament has saved results, so it can’t be deleted.');
    await rows(db().from('tournaments').delete().eq('id', tournamentId));
    revalidatePath('/tournaments');
  });
}

async function openCategory(categoryId: string) {
  const category = await one<Category>(db().from('categories').select('id, tournament_id, name, type, format, status, rounds_planned, group_count, qualifiers, third_place, group_size, position').eq('id', categoryId).maybeSingle());
  if (!category) throw new Problem('That category is gone.');
  if (category.status !== 'draft') throw new Problem('The draw is out, so entries are closed.');
  const drawn = await rows(db().from('matches').select('id').eq('category_id', categoryId).limit(1));
  if (drawn.length) throw new Problem('The draw is out, so entries are closed.');
  return category;
}

const getPlayers = (ids: string[]) => rows<Player>(db().from('profiles').select(PLAYER_COLUMNS).in('id', ids));

/** Adds a player or pair. Players can enter themselves; organisers can enter anyone. */
export async function addEntry(categoryId: string, playerId: string, partnerId: string | null) {
  return run(async () => {
    const player = await me();
    const category = await openCategory(categoryId);
    const access = await getAccess(category.tournament_id);
    if (category.group_size) throw new Problem('The organiser puts the teams in for this one.');
    if (!access && playerId !== player.id) throw new Problem('You can only enter yourself.');
    if (partnerId && category.type === 'singles') throw new Problem('Singles is one player a side.');
    if (partnerId === playerId) throw new Problem('A pair needs two different players.');
    const ids = [playerId, ...(partnerId ? [partnerId] : [])];
    const players = await getPlayers(ids);
    if (players.length !== ids.length) throw new Problem('That player wasn’t found.');
    await rows(db().from('entries').insert({ category_id: categoryId, player1_id: playerId, player2_id: partnerId }));
    await log(category.tournament_id, player.id, 'entry_added', { names: ids.map((id) => players.find((p) => p.id === id)!.name).join(' and '), category: category.name });
    revalidatePath('/', 'layout');
  });
}

async function findEntry(entryId: string) {
  const entry = await one<{ id: string; category_id: string; player1_id: string; player2_id: string | null }>(
    db().from('entries').select('id, category_id, player1_id, player2_id').eq('id', entryId).maybeSingle());
  if (!entry) throw new Problem('That entry is gone.');
  return entry;
}

export async function pairEntry(entryId: string, partnerId: string) {
  return run(async () => {
    const player = await me();
    const entry = await findEntry(entryId);
    const category = await openCategory(entry.category_id);
    const access = await getAccess(category.tournament_id);
    if (!access && entry.player1_id !== player.id) throw new Problem('You can only choose your own partner.');
    if (category.type !== 'doubles' || entry.player2_id) throw new Problem('This entry already has a partner.');
    const solo = await one<{ id: string; player2_id: string | null }>(db().from('entries').select('id, player2_id').eq('category_id', category.id).eq('player1_id', partnerId).maybeSingle());
    if (solo && !access) throw new Problem('They’ve already entered. Ask the organiser to pair you up.');
    if (solo?.player2_id) throw new Problem('They already have a partner.');
    const players = await getPlayers([entry.player1_id, partnerId]);
    if (players.length !== 2) throw new Problem('That player wasn’t found.');
    if (solo) await rows(db().from('entries').delete().eq('id', solo.id));
    await rows(db().from('entries').update({ player2_id: partnerId }).eq('id', entryId));
    await log(category.tournament_id, player.id, 'entry_paired', { names: players.map((p) => p.name).join(' and '), category: category.name });
    revalidatePath('/', 'layout');
  });
}

export async function removeEntry(entryId: string) {
  return run(async () => {
    const player = await me();
    const entry = await findEntry(entryId);
    const category = await openCategory(entry.category_id);
    const mine = entry.player1_id === player.id || entry.player2_id === player.id;
    if (!mine && !(await getAccess(category.tournament_id))) throw new Problem('You can only withdraw yourself.');
    const players = await getPlayers([entry.player1_id, ...(entry.player2_id ? [entry.player2_id] : [])]);
    await rows(db().from('entries').delete().eq('id', entryId));
    await log(category.tournament_id, player.id, mine ? 'entry_withdrawn' : 'entry_removed', { names: players.map((p) => p.name).join(' and '), category: category.name });
    revalidatePath('/', 'layout');
  });
}

/** Pairs everyone still waiting: strongest with newest. */
export async function pairEveryone(categoryId: string) {
  return run(async () => {
    const category = await openCategory(categoryId);
    const player = await mustManage(category.tournament_id, 'entries');
    const bundle = await getTournament(category.tournament_id);
    const waiting = bundle!.entries.filter((e) => e.categoryId === categoryId && e.solo);
    const { pairs } = autoPairSolos(waiting.map((e) => e.players[0]));
    if (!pairs.length) throw new Problem('There’s nobody to pair up yet.');
    for (const pair of pairs) {
      const [first, second] = [pair.player1, pair.player2].map((p) => waiting.find((e) => e.players[0].id === p.id)!);
      await rows(db().from('entries').delete().eq('id', second.id));
      await rows(db().from('entries').update({ player2_id: second.players[0].id }).eq('id', first.id));
    }
    await log(category.tournament_id, player.id, 'entries_paired', { pairs: pairs.length, category: category.name });
    revalidatePath('/', 'layout');
    return { pairs: pairs.length };
  });
}

/** Puts a team in a place, such as A1, replacing whoever was there. */
export async function setTeam(categoryId: string, place: string, playerIds: string[]) {
  return run(async () => {
    const category = await openCategory(categoryId);
    const player = await mustManage(category.tournament_id, 'entries');
    if (!isBoard(category) || !placesOf(category).includes(place)) throw new Problem('That place isn’t in this tournament.');
    const ids = [...new Set(playerIds)];
    if (ids.length < 1 || ids.length > (category.type === 'doubles' ? 2 : 1)) throw new Problem(category.type === 'doubles' ? 'A team is two players.' : 'Choose one player.');
    const players = await getPlayers(ids);
    if (players.length !== ids.length) throw new Problem('That player wasn’t found.');
    const { entries } = (await getTournament(category.tournament_id))!;
    const own = entries.filter((e) => e.categoryId === categoryId);
    for (const e of own) {
      const twice = e.place !== place && e.players.find((p) => ids.includes(p.id));
      if (twice) throw new Problem(`${twice.name} is already in ${e.place ?? 'another team'}.`);
    }
    const old = own.find((e) => e.place === place);
    const team = { player1_id: ids[0], player2_id: ids[1] ?? null };
    if (old) await rows(db().from('entries').update(team).eq('id', old.id));
    else await rows(db().from('entries').insert({ category_id: categoryId, place, ...team }));
    await log(category.tournament_id, player.id, 'team_set', { names: ids.map((id) => players.find((p) => p.id === id)!.name).join(' and '), place });
    revalidatePath('/', 'layout');
  });
}

/** Publishes the first draw, or the next stage once the current one is finished. */
export async function publishDraw(categoryId: string, style?: KnockoutStyle) {
  return run(async () => {
    const row = await one<{ tournament_id: string }>(db().from('categories').select('tournament_id').eq('id', categoryId).maybeSingle());
    if (!row) throw new Problem('That category is gone.');
    const player = await mustManage(row.tournament_id, 'full');
    const { tournament, categories, entries: all, matches: every } = (await getTournament(row.tournament_id))!;
    const category = categories.find((c) => c.id === categoryId)!;
    const entries = all.filter((e) => e.categoryId === categoryId);
    const matches = every.filter((m) => m.categoryId === categoryId);
    const contenders = entries.map((e) => ({ id: e.id, name: entryName(e), rating: e.rating, place: e.place }));
    const board = isBoard(category);
    const started = matches.some((m) => m.status === 'completed' || m.status === 'in_progress');
    let plan: DrawPlan | null;
    if (started) {
      plan = planNext(category, contenders, matches, tournament.rules, () => crypto.randomUUID());
      if (!plan) throw new Problem('Finish every match in this round first.');
      if (board) {
        if (style !== 'all' && style !== 'final') throw new Problem('Choose how the knockout is played.');
        plan.rows = plan.rows.map((r) => ({ ...r, rules: style === 'all' || r.round_name === 'Final' ? BEST_OF_THREE : ONE_SET }));
      }
    } else {
      const solo = entries.find((e) => e.solo);
      if (solo) throw new Problem(`${solo.players[0].name} still needs a partner.`);
      try {
        plan = planDraw(category, contenders, tournament.rules, () => crypto.randomUUID());
      } catch (error) {
        throw new Problem((error as Error).message);
      }
    }
    await rows(db().rpc('publish_draw', { p_category: categoryId, p_rows: plan.rows, p_rounds: plan.rounds, p_append: plan.append, p_expected: matches.length }));
    await log(tournament.id, player.id, 'draw_published', { category: category.name, round: plan.rows[0].round_name });
    revalidatePath('/', 'layout');
  });
}

/** Takes the draw back so entries can change. Only before the first match. */
export async function clearDraw(categoryId: string) {
  return run(async () => {
    const category = await one<{ tournament_id: string; name: string }>(db().from('categories').select('tournament_id, name').eq('id', categoryId).maybeSingle());
    if (!category) throw new Problem('That category is gone.');
    const player = await mustManage(category.tournament_id, 'full');
    const started = await rows(db().from('matches').select('id').eq('category_id', categoryId).in('status', ['in_progress', 'completed']).limit(1));
    if (started.length) throw new Problem('This draw can’t change now. A match has already started.');
    await rows(db().from('matches').delete().eq('category_id', categoryId));
    await rows(db().from('categories').update({ status: 'draft', rounds_planned: null }).eq('id', categoryId));
    await log(category.tournament_id, player.id, 'draw_cleared', { category: category.name });
    revalidatePath('/', 'layout');
  });
}

/** Takes the knockout back so a group score can be corrected. Only before a knockout match is saved. */
export async function clearKnockout(categoryId: string) {
  return run(async () => {
    const category = await one<{ tournament_id: string; name: string; format: Format }>(db().from('categories').select('tournament_id, name, format').eq('id', categoryId).maybeSingle());
    if (!category || category.format !== 'groups_knockout') throw new Problem('There’s no knockout to take back.');
    const player = await mustManage(category.tournament_id, 'full');
    const started = await rows(db().from('matches').select('id').eq('category_id', categoryId).eq('stage', 'knockout').in('status', ['in_progress', 'completed']).limit(1));
    if (started.length) throw new Problem('A knockout match has already been played, so the knockout stays.');
    await rows(db().from('matches').delete().eq('category_id', categoryId).eq('stage', 'knockout'));
    await log(category.tournament_id, player.id, 'knockout_cleared', { category: category.name });
    revalidatePath('/', 'layout');
  });
}

export async function searchPlayers(query: string): Promise<Player[]> {
  await me();
  const clean = String(query).trim().replace(/^@/, '').replace(/[^\p{L}\p{N}_ ]/gu, '').slice(0, 40);
  if (clean.length < 2) return [];
  return rows<Player>(db().from('profiles').select(PLAYER_COLUMNS).or(`username.ilike.*${clean}*,name.ilike.*${clean}*`).order('name').limit(8));
}

export async function addHelper(tournamentId: string, playerId: string, level: 'entries' | 'full') {
  return run(async () => {
    const player = await mustManage(tournamentId, 'full');
    if (level !== 'entries' && level !== 'full') throw new Problem('Choose what they can do.');
    const [helper] = await getPlayers([playerId]);
    if (!helper) throw new Problem('That player wasn’t found.');
    await rows(db().from('tournament_managers').upsert({ tournament_id: tournamentId, player_id: playerId, level }, { onConflict: 'tournament_id,player_id' }));
    await log(tournamentId, player.id, 'helper_added', { names: helper.name, level });
    revalidatePath(`/manage/${tournamentId}`);
  });
}

export async function removeHelper(tournamentId: string, helperId: string) {
  return run(async () => {
    const player = await mustManage(tournamentId, 'full');
    const row = await one<{ player_id: string }>(db().from('tournament_managers').delete().eq('id', helperId).eq('tournament_id', tournamentId).select('player_id').maybeSingle());
    if (row) {
      const [helper] = await getPlayers([row.player_id]);
      await log(tournamentId, player.id, 'helper_removed', { names: helper?.name ?? '' });
    }
    revalidatePath(`/manage/${tournamentId}`);
  });
}
