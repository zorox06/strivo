import type { MatchRules, SetScore } from '../match/rules';
import type { Category, Match } from '../types';
import { calculateGroupStandings, generateGroupMatches, snakeDistribute, type GroupStandingsRow } from './groups';
import { generateKnockoutDraw, type KnockoutParticipant } from './knockout';
import { buildKnockoutRows, type DrawRow } from './persist';
import { generateSwissPairings } from './swiss';

export interface Contender {
  id: string;
  name: string;
  rating: number;
  place?: string | null;
}

export interface DrawPlan {
  rows: DrawRow[];
  rounds: number;
  append: boolean;
}

type GroupBits = Pick<Category, 'format' | 'group_count' | 'qualifiers'> & { group_size?: number | null };
type CategoryBits = Pick<Category, 'id' | 'rounds_planned' | 'third_place'> & GroupBits;

export function minimumEntries({ format, group_count, qualifiers }: GroupBits) {
  if (format === 'knockout') return 2;
  if (format === 'swiss') return 3;
  if (group_count) return group_count * Math.max(3, qualifiers);
  // One winner from one group would have nobody to play.
  return qualifiers === 1 ? 6 : Math.max(3, qualifiers + 1);
}

/** The organiser's number, or groups of about four in which somebody always goes out. */
export const groupCount = (entries: number, { group_count, qualifiers }: Pick<GroupBits, 'group_count' | 'qualifiers'>) =>
  group_count ?? Math.max(1, Math.min(Math.round(entries / 4), Math.floor(entries / 3), Math.floor(entries / (qualifiers + 1))));

/** Enough rounds to separate one unbeaten player, without forcing rematches. */
export const swissRounds = (entries: number) => {
  const opponents = entries % 2 === 0 ? entries - 1 : entries;
  return Math.max(1, Math.min(Math.ceil(Math.log2(entries)), opponents));
};

// Seeds always come from ratings, so any earlier numbering is dropped here.
const participants = (entries: Contender[]): KnockoutParticipant[] =>
  entries.map(({ id, name, rating }) => ({ id, name, rating }));

function swissRow(categoryId: string, rules: MatchRules, makeId: () => string, round: number) {
  return (m: { slot: number; entryA: { id: string }; entryB: { id: string } | null; isBye: boolean }): DrawRow => ({
    id: makeId(),
    category_id: categoryId,
    stage: 'swiss',
    group_name: null,
    round,
    round_name: `Round ${round}`,
    slot: m.slot,
    entry_a_id: m.entryA.id,
    entry_b_id: m.entryB?.id ?? null,
    next_match_id: null,
    rules,
    status: m.isBye ? 'bye' : 'pending',
    winner_id: m.isBye ? m.entryA.id : null,
  });
}

/** Groups exactly as the organiser filled them: A1, A2 and so on. */
function placedGroups({ group_count, qualifiers }: GroupBits, entries: Contender[]) {
  const names = Array.from({ length: group_count ?? 2 }, (_, i) => String.fromCharCode(65 + i));
  return Object.fromEntries(names.map((name) => {
    const own = entries.filter((e) => e.place?.[0] === name).sort((x, y) => x.place!.localeCompare(y.place!));
    if (own.length < qualifiers) throw new Error(`Group ${name} needs at least ${qualifiers} teams.`);
    return [name, participants(own)];
  }));
}

/** The first draw for a category. */
export function planDraw(category: CategoryBits, entries: Contender[], rules: MatchRules, makeId: () => string): DrawPlan {
  const minimum = minimumEntries(category);
  if (entries.length < minimum) throw new Error(`This format needs at least ${minimum} entries.`);

  if (category.format === 'groups_knockout') {
    const groups = category.group_size ? placedGroups(category, entries) : snakeDistribute(participants(entries), groupCount(entries.length, category));
    const slots: Record<string, number> = {};
    return {
      append: false,
      rounds: 1,
      rows: generateGroupMatches(groups).map((m) => ({
        id: makeId(),
        category_id: category.id,
        stage: 'group',
        group_name: m.groupName,
        round: 1,
        round_name: `Group ${m.groupName}`,
        slot: (slots[m.groupName] = (slots[m.groupName] ?? 0) + 1),
        entry_a_id: m.entryA.id,
        entry_b_id: m.entryB.id,
        next_match_id: null,
        rules,
        status: 'pending',
        winner_id: null,
      })),
    };
  }

  if (category.format === 'swiss') {
    const players = participants(entries).map((p) => ({ ...p, points: 0, hadBye: false, previousOpponentIds: [] }));
    return {
      append: false,
      rounds: swissRounds(entries.length),
      rows: generateSwissPairings(players, 1).matches.map(swissRow(category.id, rules, makeId, 1)),
    };
  }

  const draw = generateKnockoutDraw(participants(entries));
  return { append: false, rounds: draw.roundsCount, rows: buildKnockoutRows(draw, category.id, rules, makeId, 0, category.third_place) };
}

const setTotals = (sets: SetScore[]) => ({
  setsWonA: sets.filter((s) => s.side_a > s.side_b).length,
  setsWonB: sets.filter((s) => s.side_b > s.side_a).length,
  pointsA: sets.reduce((sum, s) => sum + s.side_a, 0),
  pointsB: sets.reduce((sum, s) => sum + s.side_b, 0),
});

type Played = Pick<Match, 'a' | 'b' | 'sets' | 'winnerId' | 'status' | 'stage' | 'groupName' | 'round'>;

const finished = (matches: Played[]) =>
  matches
    .filter((m) => m.status === 'completed' && m.a && m.b && m.winnerId)
    .map((m) => ({ entryAId: m.a!.id, entryBId: m.b!.id, winnerId: m.winnerId!, ...setTotals(m.sets) }));

/** Group tables: wins, then set difference, then points difference. */
export function groupTables(entries: Contender[], matches: Played[]): Record<string, GroupStandingsRow[]> {
  const tables: Record<string, GroupStandingsRow[]> = {};
  const groupMatches = matches.filter((m) => m.stage === 'group');
  for (const name of [...new Set(groupMatches.map((m) => m.groupName!))].sort()) {
    const own = groupMatches.filter((m) => m.groupName === name);
    const ids = new Set(own.flatMap((m) => [m.a?.id, m.b?.id]));
    tables[name] = calculateGroupStandings(participants(entries.filter((e) => ids.has(e.id))), finished(own));
  }
  return tables;
}

/** Swiss table. A bye counts as a win. */
export function swissTable(entries: Contender[], matches: Played[]) {
  const own = matches.filter((m) => m.stage === 'swiss');
  const byes = own.filter((m) => m.status === 'bye').map((m) => m.a?.id);
  const base = calculateGroupStandings(participants(entries), finished(own));
  return base
    .map((row) => ({ ...row, points: row.won + byes.filter((id) => id === row.participant.id).length }))
    .sort((x, y) => y.points - x.points || y.setsWon - y.setsLost - (x.setsWon - x.setsLost) || y.pointsDiff - x.pointsDiff || y.participant.rating - x.participant.rating);
}

/**
 * The best of each group, arranged so group rivals don't meet again in the first round.
 * Two groups always cross the same way: A1 v B4, B2 v A3, A2 v B3, B1 v A4. The two
 * group winners, and the top two of either group, can then only meet in the final.
 */
function seedQualifiers(tables: Record<string, GroupStandingsRow[]>, qualifiers: number) {
  const names = Object.keys(tables);
  const byForm = (x: GroupStandingsRow, y: GroupStandingsRow) =>
    y.won / Math.max(1, y.played) - x.won / Math.max(1, x.played) || y.pointsDiff - x.pointsDiff;
  const places = Array.from({ length: qualifiers }, (_, index) => {
    const own = names.map((n) => ({ group: n, row: tables[n][index] })).filter((q) => q.row);
    return names.length === 2 ? own : own.sort((x, y) => byForm(x.row, y.row));
  });
  const groupOf = new Map(places.flat().map((q) => [q.row.participant.id, q.group]));
  let best: { clashes: number; draw: ReturnType<typeof generateKnockoutDraw> } | null = null;
  // Try every way of rotating the lower places until no rivals meet.
  const tries = names.length ** (qualifiers - 1);
  for (let turn = 0; turn < tries && best?.clashes !== 0; turn++) {
    const order = places.flatMap((own, i) => {
      const by = i ? Math.floor(turn / names.length ** (i - 1)) % names.length : 0;
      return [...own.slice(by), ...own.slice(0, by)];
    });
    const draw = generateKnockoutDraw(order.map((q, i) => ({ ...q.row.participant, rating: 0, seed: i + 1 })));
    const clashes = draw.rounds[0].matches.filter((m) => m.entryA && m.entryB && groupOf.get(m.entryA.id) === groupOf.get(m.entryB.id)).length;
    if (!best || clashes < best.clashes) best = { clashes, draw };
  }
  return best!.draw;
}

/**
 * The knockout two groups lead to, before anyone has played. The entry ids are places,
 * such as "A1". With more groups it depends on results, so there is nothing to show yet.
 */
export function knockoutPath(category: CategoryBits, groups: Record<string, number>, rules: MatchRules): DrawRow[] {
  const names = Object.keys(groups).sort();
  if (names.length !== 2) return [];
  const blank = { played: 0, won: 0, lost: 0, setsWon: 0, setsLost: 0, pointsWon: 0, pointsLost: 0, pointsDiff: 0 };
  const tables = Object.fromEntries(names.map((name) => [name, Array.from({ length: groups[name] }, (_, i) => ({
    ...blank, rank: i + 1, participant: { id: `${name}${i + 1}`, name: '', rating: 0 },
  }))]));
  let n = 0;
  return buildKnockoutRows(seedQualifiers(tables, category.qualifiers), category.id, rules, () => `path-${++n}`, 1, category.third_place);
}

/** The next stage once every current match is saved, or null if there isn't one yet. */
export function planNext(category: CategoryBits, entries: Contender[], matches: Played[], rules: MatchRules, makeId: () => string): DrawPlan | null {
  if (!matches.length || matches.some((m) => m.status === 'pending' || m.status === 'in_progress')) return null;

  if (category.format === 'groups_knockout') {
    if (matches.some((m) => m.stage === 'knockout')) return null;
    const draw = seedQualifiers(groupTables(entries, matches), category.qualifiers);
    return { append: true, rounds: 1 + draw.roundsCount, rows: buildKnockoutRows(draw, category.id, rules, makeId, 1, category.third_place) };
  }

  if (category.format === 'swiss') {
    const round = Math.max(...matches.map((m) => m.round)) + 1;
    if (round > (category.rounds_planned ?? 1)) return null;
    const table = swissTable(entries, matches);
    const players = table.map((row) => {
      const id = row.participant.id;
      return {
        ...row.participant,
        points: row.points,
        hadBye: matches.some((m) => m.status === 'bye' && m.a?.id === id),
        previousOpponentIds: matches.flatMap((m) => (m.a?.id === id && m.b ? [m.b.id] : m.b?.id === id && m.a ? [m.a.id] : [])),
      };
    });
    return {
      append: true,
      rounds: category.rounds_planned ?? 1,
      rows: generateSwissPairings(players, round).matches.map(swissRow(category.id, rules, makeId, round)),
    };
  }
  return null;
}
