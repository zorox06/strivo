import 'server-only';
import { cache } from 'react';
import { db, one, rows } from './db';
import { PLAYER_COLUMNS } from './viewer';
import { isBoard } from './board';
import { isRanked } from './rating/engine';
import type { Category, Entry, HistoryRow, Match, Player, Stage, Tournament } from './types';
import type { MatchRules, SetScore } from './match/rules';

interface EntryRow { id: string; category_id: string; player1_id: string; player2_id: string | null; place: string | null }
interface MatchRow {
  id: string; category_id: string; stage: Stage; group_name: string | null; round: number; round_name: string; slot: number;
  entry_a_id: string | null; entry_b_id: string | null; next_match_id: string | null; rules: MatchRules; set_scores: SetScore[];
  rally_log: string; winner_id: string | null; court: string | null; status: Match['status']; completed_at: string | null;
}

const ENTRY_COLUMNS = 'id, category_id, player1_id, player2_id, place';
const MATCH_COLUMNS =
  'id, category_id, stage, group_name, round, round_name, slot, entry_a_id, entry_b_id, next_match_id, rules, set_scores, rally_log, winner_id, court, status, completed_at';
const TOURNAMENT_COLUMNS = 'id, name, date, status, rules, courts, created_by';
const CATEGORY_COLUMNS = 'id, tournament_id, name, type, format, status, rounds_planned, group_count, qualifiers, third_place, group_size, position';

/** `.in()` filters travel in the address, so long lists go in batches. */
async function byIds<T>(table: string, columns: string, column: string, ids: (string | null | undefined)[]): Promise<T[]> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  const batches: Promise<T[]>[] = [];
  for (let i = 0; i < unique.length; i += 100) {
    batches.push(rows<T>(db().from(table).select(columns).in(column, unique.slice(i, i + 100))));
  }
  return (await Promise.all(batches)).flat();
}

async function buildEntries(entryRows: EntryRow[], categories: Pick<Category, 'id' | 'type'>[]): Promise<Entry[]> {
  const players = new Map(
    (await byIds<Player>('profiles', PLAYER_COLUMNS, 'id', entryRows.flatMap((e) => [e.player1_id, e.player2_id]))).map((p) => [p.id, p]),
  );
  const doubles = new Set(categories.filter((c) => c.type === 'doubles').map((c) => c.id));
  return entryRows.flatMap((e) => {
    const side = [players.get(e.player1_id), e.player2_id ? players.get(e.player2_id) : undefined].filter((p): p is Player => !!p);
    if (!side.length) return [];
    return [{
      id: e.id,
      categoryId: e.category_id,
      players: side,
      rating: Math.round(side.reduce((sum, p) => sum + p.rating, 0) / side.length),
      place: e.place,
      solo: doubles.has(e.category_id) && side.length < 2,
    }];
  });
}

const buildMatch = (m: MatchRow, entries: Map<string, Entry>): Match => ({
  id: m.id, categoryId: m.category_id, stage: m.stage, groupName: m.group_name, round: m.round, roundName: m.round_name, slot: m.slot,
  a: m.entry_a_id ? (entries.get(m.entry_a_id) ?? null) : null,
  b: m.entry_b_id ? (entries.get(m.entry_b_id) ?? null) : null,
  nextMatchId: m.next_match_id, rules: m.rules, sets: m.set_scores ?? [], log: m.rally_log, winnerId: m.winner_id,
  court: m.court, status: m.status, completedAt: m.completed_at,
});

export interface FullMatch { match: Match; category: Category; tournament: Tournament }

async function fullMatches(matchRows: MatchRow[]): Promise<FullMatch[]> {
  if (!matchRows.length) return [];
  const [categories, entryRows] = await Promise.all([
    byIds<Category>('categories', CATEGORY_COLUMNS, 'id', matchRows.map((m) => m.category_id)),
    byIds<EntryRow>('entries', ENTRY_COLUMNS, 'id', matchRows.flatMap((m) => [m.entry_a_id, m.entry_b_id])),
  ]);
  const [tournaments, entries] = await Promise.all([
    byIds<Tournament>('tournaments', TOURNAMENT_COLUMNS, 'id', categories.map((c) => c.tournament_id)),
    buildEntries(entryRows, categories),
  ]);
  const entryMap = new Map(entries.map((e) => [e.id, e]));
  return matchRows.flatMap((row) => {
    const category = categories.find((c) => c.id === row.category_id);
    const tournament = tournaments.find((t) => t.id === category?.tournament_id);
    return category && tournament ? [{ match: buildMatch(row, entryMap), category, tournament }] : [];
  });
}

const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export async function getMatch(id: string): Promise<FullMatch | null> {
  if (!isId(id)) return null;
  return (await fullMatches(await rows<MatchRow>(db().from('matches').select(MATCH_COLUMNS).eq('id', id))))[0] ?? null;
}

export interface TournamentBundle { tournament: Tournament; categories: Category[]; entries: Entry[]; matches: Match[] }

export const getTournament = cache(async (id: string): Promise<TournamentBundle | null> => {
  if (!isId(id)) return null;
  const [tournament, categories] = await Promise.all([
    one<Tournament>(db().from('tournaments').select(TOURNAMENT_COLUMNS).eq('id', id).maybeSingle()),
    rows<Category>(db().from('categories').select(CATEGORY_COLUMNS).eq('tournament_id', id).order('position')),
  ]);
  if (!tournament) return null;
  const ids = categories.map((c) => c.id);
  const [entryRows, matchRows] = await Promise.all([
    ids.length ? rows<EntryRow>(db().from('entries').select(ENTRY_COLUMNS).in('category_id', ids).order('created_at')) : [],
    ids.length ? rows<MatchRow>(db().from('matches').select(MATCH_COLUMNS).in('category_id', ids).order('round').order('slot')) : [],
  ]);
  const entries = await buildEntries(entryRows, categories);
  const map = new Map(entries.map((e) => [e.id, e]));
  return { tournament, categories, entries, matches: matchRows.map((m) => buildMatch(m, map)) };
});

export interface TournamentCard {
  tournament: Tournament;
  categories: Category[];
  live: number;
  /** Categories this player has entered. */
  entered: string[];
  /** Teams and matches, for a tournament with named places. */
  board: { category: Category; entries: Entry[]; matches: Match[] } | null;
}

export async function getTournaments(playerId: string): Promise<TournamentCard[]> {
  const tournaments = await rows<Tournament>(db().from('tournaments').select(TOURNAMENT_COLUMNS).order('date', { ascending: false }).limit(60));
  const categories = await byIds<Category>('categories', CATEGORY_COLUMNS, 'tournament_id', tournaments.map((t) => t.id));
  const [live, mine] = await Promise.all([
    rows<{ category_id: string }>(db().from('matches').select('category_id').eq('status', 'in_progress')),
    myEntryRows(playerId),
  ]);
  const placed = categories.filter(isBoard);
  const [entryRows, matchRows] = placed.length ? await Promise.all([
    byIds<EntryRow>('entries', ENTRY_COLUMNS, 'category_id', placed.map((c) => c.id)),
    byIds<MatchRow>('matches', MATCH_COLUMNS, 'category_id', placed.map((c) => c.id)),
  ]) : [[], []];
  const entries = await buildEntries(entryRows, placed);
  const entryMap = new Map(entries.map((e) => [e.id, e]));
  const matches = matchRows.sort((x, y) => x.round - y.round || x.slot - y.slot).map((m) => buildMatch(m, entryMap));
  return tournaments.map((tournament) => {
    const own = categories.filter((c) => c.tournament_id === tournament.id).sort((x, y) => x.position - y.position);
    const ids = new Set(own.map((c) => c.id));
    return {
      tournament,
      categories: own,
      live: live.filter((m) => ids.has(m.category_id)).length,
      entered: mine.filter((e) => ids.has(e.category_id)).map((e) => e.category_id),
      board: ((category) => category ? { category, entries: entries.filter((e) => e.categoryId === category.id), matches: matches.filter((m) => m.categoryId === category.id) } : null)(own.find(isBoard)),
    };
  });
}

const myEntryRows = cache((playerId: string) =>
  rows<EntryRow>(db().from('entries').select(ENTRY_COLUMNS).or(`player1_id.eq.${playerId},player2_id.eq.${playerId}`)));

/** Everything the home screen needs for one player. */
export async function getHome(playerId: string) {
  const mine = await myEntryRows(playerId);
  const ids = mine.map((e) => e.id);
  const [asA, asB, liveRows] = await Promise.all([
    byIds<MatchRow>('matches', MATCH_COLUMNS, 'entry_a_id', ids),
    byIds<MatchRow>('matches', MATCH_COLUMNS, 'entry_b_id', ids),
    rows<MatchRow>(db().from('matches').select(MATCH_COLUMNS).eq('status', 'in_progress').order('started_at').limit(8)),
  ]);
  const open = [...asA, ...asB].filter((m) => m.status === 'in_progress' || (m.status === 'pending' && m.entry_a_id && m.entry_b_id));
  const ownIds = new Set(open.map((m) => m.id));
  const [own, others] = await Promise.all([fullMatches(open), fullMatches(liveRows.filter((m) => !ownIds.has(m.id)))]);
  own.sort((x, y) => Number(y.match.status === 'in_progress') - Number(x.match.status === 'in_progress') || x.match.round - y.match.round);
  return { current: own[0] ?? null, others: others.slice(0, 3) };
}

export const getHistory = (playerId: string, limit = 200) =>
  rows<HistoryRow>(db().from('rating_history').select('*').eq('player_id', playerId).order('created_at', { ascending: false }).limit(limit))
    .then((list) => list.reverse());

export const getMatchChanges = (matchId: string) => rows<HistoryRow>(db().from('rating_history').select('*').eq('match_id', matchId));

export const getMatchesByIds = async (ids: string[]) => fullMatches(await byIds<MatchRow>('matches', MATCH_COLUMNS, 'id', ids));

/** Finished matches where these two players were on opposite sides, newest first. */
export async function getMeetings(playerId: string, opponentId: string) {
  const [mine, theirs] = await Promise.all([getHistory(playerId), getHistory(opponentId)]);
  const against = new Map(theirs.map((h) => [h.match_id, h.won]));
  const shared = mine.filter((h) => against.has(h.match_id) && against.get(h.match_id) !== h.won).reverse().slice(0, 3);
  const matches = await getMatchesByIds(shared.map((h) => h.match_id));
  return shared.flatMap((h) => {
    const found = matches.find((m) => m.match.id === h.match_id);
    return found ? [{ ...found, won: h.won }] : [];
  });
}

export async function getPlayer(username: string): Promise<Player | null> {
  if (!/^[a-z0-9_]{3,20}$/i.test(username)) return null;
  return one<Player>(db().from('profiles').select(PLAYER_COLUMNS).eq('username', username.toLowerCase()).maybeSingle());
}

/** Everyone with a finished profile, for picking teams. */
export const getEveryone = () =>
  rows<Player>(db().from('profiles').select(PLAYER_COLUMNS).order('name').limit(1000));

export const getContact = (playerId: string) =>
  one<{ phone: string | null; show_phone: boolean }>(db().from('player_contacts').select('phone, show_phone').eq('player_id', playerId).maybeSingle());

export interface RankedPlayer extends Player {
  rank: number | null;
  /** Rating change over the last 30 days. */
  month: number;
  /** Latest results, oldest first. */
  form: boolean[];
}

export const getRankings = cache(async (): Promise<RankedPlayer[]> => {
  const [players, recent] = await Promise.all([
    rows<Player>(db().from('profiles').select(PLAYER_COLUMNS).order('rating', { ascending: false }).order('matches_played', { ascending: false }).limit(1000)),
    rows<Pick<HistoryRow, 'player_id' | 'rating_before' | 'won' | 'created_at'>>(
      db().from('rating_history').select('player_id, rating_before, won, created_at').order('created_at', { ascending: false }).limit(1000)),
  ]);
  const since = Date.now() - 30 * 86_400_000;
  const grouped = new Map<string, typeof recent>();
  for (const row of recent) grouped.set(row.player_id, [...(grouped.get(row.player_id) ?? []), row]);
  let place = 0;
  let previous: number | null = null;
  let rank = 0;
  return players.map((p) => {
    const own = grouped.get(p.id) ?? [];
    const inMonth = own.filter((h) => new Date(h.created_at).getTime() >= since);
    const ranked = isRanked(p);
    if (ranked) {
      place++;
      if (p.rating !== previous) rank = place;
      previous = p.rating;
    }
    return {
      ...p,
      rank: ranked ? rank : null,
      month: inMonth.length ? p.rating - inMonth[inMonth.length - 1].rating_before : 0,
      form: own.slice(0, 5).reverse().map((h) => h.won),
    };
  });
});

export interface Helper { id: string; level: 'entries' | 'full'; player: Player }
export interface LogRow { id: string; action: string; created_at: string; details: Record<string, unknown>; actor: Player | null }

export async function getHelpers(tournamentId: string): Promise<{ helpers: Helper[]; log: LogRow[] }> {
  const [helpers, log] = await Promise.all([
    rows<{ id: string; level: 'entries' | 'full'; player_id: string }>(db().from('tournament_managers').select('id, level, player_id').eq('tournament_id', tournamentId).order('created_at')),
    rows<{ id: string; action: string; created_at: string; details: Record<string, unknown>; actor_id: string | null }>(
      db().from('audit_log').select('id, action, created_at, details, actor_id').eq('tournament_id', tournamentId).order('created_at', { ascending: false }).limit(30)),
  ]);
  const players = new Map((await byIds<Player>('profiles', PLAYER_COLUMNS, 'id', [...helpers.map((h) => h.player_id), ...log.map((l) => l.actor_id)])).map((p) => [p.id, p]));
  return {
    helpers: helpers.flatMap((h) => (players.has(h.player_id) ? [{ id: h.id, level: h.level, player: players.get(h.player_id)! }] : [])),
    log: log.map((l) => ({ ...l, actor: (l.actor_id && players.get(l.actor_id)) || null })),
  };
}
