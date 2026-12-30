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
}

export interface DrawPlan {
  rows: DrawRow[];
  rounds: number;
  append: boolean;
}

type CategoryBits = Pick<Category, 'id' | 'format' | 'rounds_planned'>;

export const minimumEntries = (format: Category['format']) => (format === 'knockout' ? 2 : 3);

/** Groups of about four, and never fewer than three. */
export const groupCount = (entries: number) => Math.max(1, Math.min(Math.round(entries / 4), Math.floor(entries / 3)));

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

/** The first draw for a category. */
export function planDraw(category: CategoryBits, entries: Contender[], rules: MatchRules, makeId: () => string): DrawPlan {
  const minimum = minimumEntries(category.format);
  if (entries.length < minimum) throw new Error(`This format needs at least ${minimum} entries.`);

  if (category.format === 'groups_knockout') {
    const groups = snakeDistribute(participants(entries), groupCount(entries.length));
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
  return { append: false, rounds: draw.roundsCount, rows: buildKnockoutRows(draw, category.id, rules, makeId) };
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

/** Top two from each group, arranged so group rivals don't meet again in the first round. */
function seedQualifiers(tables: Record<string, GroupStandingsRow[]>) {
  const names = Object.keys(tables);
  const byForm = (x: GroupStandingsRow, y: GroupStandingsRow) =>
    y.won / Math.max(1, y.played) - x.won / Math.max(1, x.played) || y.pointsDiff - x.pointsDiff;
  const place = (index: number) =>
    names.map((n) => ({ group: n, row: tables[n][index] })).filter((q) => q.row).sort((x, y) => byForm(x.row, y.row));
  const winners = place(0);
  const seconds = place(1);
  const groupOf = new Map([...winners, ...seconds].map((q) => [q.row.participant.id, q.group]));
  let best: { clashes: number; draw: ReturnType<typeof generateKnockoutDraw> } | null = null;
  for (let turn = 0; turn < Math.max(1, seconds.length); turn++) {
    const order = [...winners, ...seconds.slice(turn), ...seconds.slice(0, turn)];
    const draw = generateKnockoutDraw(order.map((q, i) => ({ ...q.row.participant, seed: i + 1 })));
    const clashes = draw.rounds[0].matches.filter((m) => m.entryA && m.entryB && groupOf.get(m.entryA.id) === groupOf.get(m.entryB.id)).length;
    if (!best || clashes < best.clashes) best = { clashes, draw };
  }
  return best!.draw;
}

/** The next stage once every current match is saved, or null if there isn't one yet. */
export function planNext(category: CategoryBits, entries: Contender[], matches: Played[], rules: MatchRules, makeId: () => string): DrawPlan | null {
  if (!matches.length || matches.some((m) => m.status === 'pending' || m.status === 'in_progress')) return null;

  if (category.format === 'groups_knockout') {
    if (matches.some((m) => m.stage === 'knockout')) return null;
    const draw = seedQualifiers(groupTables(entries, matches));
    return { append: true, rounds: 1 + draw.roundsCount, rows: buildKnockoutRows(draw, category.id, rules, makeId, 1) };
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
