import type { MatchRules } from './match/rules';
import type { Category, Entry, Match } from './types';
import { groupRounds } from './draws/groups';
import { groupTables } from './draws/plan';
import { capital, entryName, entryShort, ordinal } from './text';

/**
 * A tournament with named places: two groups, teams A1 to B5, the top four of each
 * through to the quarter-finals. Everything its screens show is worked out here.
 */

export const ONE_SET: MatchRules = { sets: 1, points_per_set: 21, win_by_2: true, point_cap: 30, deciding_set_points: null };
export const BEST_OF_THREE: MatchRules = { sets: 3, points_per_set: 15, win_by_2: true, point_cap: 21, deciding_set_points: null };
export type KnockoutStyle = 'all' | 'final';

export type GroupName = 'A' | 'B';
type Shape = Pick<Category, 'format' | 'group_count' | 'group_size' | 'qualifiers'>;

export const isBoard = (c: Shape) => c.format === 'groups_knockout' && c.group_count === 2 && c.qualifiers === 4 && !!c.group_size;
export const placesOf = (c: Pick<Category, 'group_size'>) =>
  (['A', 'B'] as const).flatMap((g) => Array.from({ length: c.group_size ?? 0 }, (_, i) => `${g}${i + 1}`));

export interface Side {
  /** "A1", or "1st" before the groups finish. */
  tag: string;
  group: GroupName | null;
  name: string;
  entry: Entry | null;
}
export interface Row { side: Side; rank: number; won: number; lost: number; form: (boolean | null)[]; points: number }
export interface Fixture { id: string; match: Match | null; a: Side; b: Side }
export interface Round { n: number; rest: Side | null; fixtures: Fixture[] }
export interface Group { name: GroupName; rows: Row[]; rounds: Round[] }
export type NodeKey = 'q1' | 'q2' | 'q3' | 'q4' | 's1' | 's2' | 't' | 'f';
export interface Node extends Fixture { key: NodeKey; title: string; note: string }
export interface Board {
  stage: 'teams' | 'groups' | 'ready' | 'knockout' | 'finished';
  places: Side[];
  groups: Group[];
  nodes: Node[];
  played: number;
  total: number;
  champion: Side | null;
  /** Places that can no longer win. */
  out: Set<string>;
}

const sideOf = (entry: Entry): Side => ({ tag: entry.place ?? '', group: (entry.place?.[0] as GroupName) ?? null, name: entryShort(entry), entry });
const open = (place: string): Side => ({ tag: place, group: place[0] as GroupName, name: place, entry: null });
const pending = (name: string): Side => ({ tag: '', group: null, name, entry: null });
const ranked = (group: GroupName, rank: number): Side => ({ tag: ordinal(rank), group, name: `${ordinal(rank)} in Group ${group}`, entry: null });

export const winnerOf = (f: Fixture): Side | null =>
  f.match?.status !== 'completed' ? null : f.match.winnerId === f.a.entry?.id ? f.a : f.b;
export const loserOf = (f: Fixture): Side | null =>
  f.match?.status !== 'completed' ? null : f.match.winnerId === f.a.entry?.id ? f.b : f.a;
export const has = (side: Side, playerId: string) => !!side.entry?.players.some((p) => p.id === playerId);
export const fullName = (side: Side) => (side.entry ? entryName(side.entry).replace(', ', ' and ') : side.name);
export const scoresOf = (f: Fixture, side: 'a' | 'b') => (f.match?.sets ?? []).map((s) => (side === 'a' ? s.side_a : s.side_b));
/** "21–14, 21–18", from one side's view. */
export const line = (f: Fixture, side: 'a' | 'b') =>
  (f.match?.sets ?? []).map((s) => (side === 'a' ? `${s.side_a}–${s.side_b}` : `${s.side_b}–${s.side_a}`)).join(', ');

// Slot 1 to 4 across the bracket. Numbered by their best seed.
const QUARTERS: NodeKey[] = ['q1', 'q4', 'q3', 'q2'];
const OPENING: [NodeKey, [GroupName, number], [GroupName, number]][] = [
  ['q1', ['A', 1], ['B', 4]], ['q4', ['B', 2], ['A', 3]], ['q3', ['A', 2], ['B', 3]], ['q2', ['B', 1], ['A', 4]],
];
const TITLES: Record<NodeKey, string> = {
  q1: 'Quarter-final 1', q2: 'Quarter-final 2', q3: 'Quarter-final 3', q4: 'Quarter-final 4', s1: 'Semi-final 1', s2: 'Semi-final 2', t: 'Third place', f: 'Final',
};
const NOTES: Record<NodeKey, string> = {
  q1: 'Winners meet the winners of quarter-final 4.', q4: 'Winners meet the winners of quarter-final 1.',
  q2: 'Winners meet the winners of quarter-final 3.', q3: 'Winners meet the winners of quarter-final 2.',
  s1: 'Winners play the final. Losers play for third.', s2: 'Winners play the final. Losers play for third.',
  t: 'Played before the final.', f: 'The winners are champions.',
};
const FEEDS: Partial<Record<NodeKey, [string, string]>> = {
  s1: ['Winner of quarter-final 1', 'Winner of quarter-final 4'], s2: ['Winner of quarter-final 3', 'Winner of quarter-final 2'],
  f: ['Winner of semi-final 1', 'Winner of semi-final 2'], t: ['Loser of semi-final 1', 'Loser of semi-final 2'],
};
const keyOf = (m: Match): NodeKey =>
  m.roundName === 'Quarterfinals' ? QUARTERS[m.slot - 1] : m.roundName === 'Semifinals' ? (m.slot === 1 ? 's1' : 's2') : m.roundName === 'Third place' ? 't' : 'f';

/** Splits a group's matches back into the rounds they were made in. */
function roundsOf(members: Side[], matches: Match[]): Round[] {
  if (!matches.length) {
    return groupRounds(members).map((pairs, i) => {
      const fixtures = pairs.map(([a, b]) => ({ id: `${a.tag}-${b.tag}`, match: null, a, b }));
      return { n: i + 1, rest: members.find((s) => !pairs.flat().includes(s)) ?? null, fixtures };
    });
  }
  const size = Math.floor(members.length / 2);
  const ordered = [...matches].sort((x, y) => x.slot - y.slot);
  return Array.from({ length: Math.ceil(ordered.length / size) }, (_, i) => {
    const own = ordered.slice(i * size, (i + 1) * size);
    const busy = new Set(own.flatMap((m) => [m.a?.id, m.b?.id]));
    return {
      n: i + 1,
      rest: members.find((s) => s.entry && !busy.has(s.entry.id)) ?? null,
      fixtures: own.map((m) => ({ id: m.id, match: m, a: m.a ? sideOf(m.a) : pending('To be decided'), b: m.b ? sideOf(m.b) : pending('To be decided') })),
    };
  });
}

export function buildBoard(category: Category, all: Entry[], matches: Match[]): Board {
  const entries = all.filter((e) => e.place);
  const places = placesOf(category).map((p) => { const e = entries.find((x) => x.place === p); return e ? sideOf(e) : open(p); });
  const groupMatches = matches.filter((m) => m.stage === 'group');
  const knockout = matches.filter((m) => m.stage === 'knockout');
  const tables = groupTables(entries.map((e) => ({ id: e.id, name: '', rating: e.rating })), matches);
  const drawn = groupMatches.length > 0;

  const groups = (['A', 'B'] as const).map((name): Group => {
    const own = groupMatches.filter((m) => m.groupName === name);
    const members = places.filter((s) => s.group === name && (!drawn || s.entry));
    const games = members.length - 1;
    const begun = own.some((m) => m.status === 'completed');
    const order = begun ? tables[name].map((r) => members.find((s) => s.entry?.id === r.participant.id)!) : members;
    return {
      name,
      rounds: roundsOf(members, own),
      rows: order.map((side, i) => {
        const stats = tables[name]?.find((r) => r.participant.id === side.entry?.id);
        const results = own.filter((m) => m.status === 'completed' && side.entry && [m.a?.id, m.b?.id].includes(side.entry.id))
          .sort((x, y) => x.slot - y.slot).map((m) => m.winnerId === side.entry!.id);
        return { side, rank: i + 1, won: stats?.won ?? 0, lost: stats?.lost ?? 0, points: stats?.pointsDiff ?? 0, form: Array.from({ length: games }, (_, g) => results[g] ?? null) };
      }),
    };
  });

  const made = new Map(knockout.map((m) => [keyOf(m), m]));
  const node = (key: NodeKey, a: Side, b: Side): Node => {
    const m = made.get(key);
    return { key, id: m?.id ?? key, title: TITLES[key], note: NOTES[key], match: m ?? null, a: m?.a ? sideOf(m.a) : a, b: m?.b ? sideOf(m.b) : b };
  };
  const nodes = [
    ...OPENING.map(([key, x, y]) => node(key, ranked(...x), ranked(...y))),
    ...(['s1', 's2', 't', 'f'] as const).map((key) => node(key, pending(FEEDS[key]![0]), pending(FEEDS[key]![1]))),
  ];

  const played = matches.filter((m) => m.status === 'completed').length;
  const groupsDone = drawn && groupMatches.every((m) => m.status === 'completed');
  const final = nodes.find((n) => n.key === 'f')!;
  const champion = winnerOf(final);
  const finished = knockout.length > 0 && knockout.every((m) => m.status === 'completed');
  const out = new Set<string>();
  if (knockout.length) {
    const through = new Set(nodes.filter((n) => n.key[0] === 'q').flatMap((n) => [n.a.tag, n.b.tag]));
    for (const p of places) if (!through.has(p.tag)) out.add(p.tag);
    for (const n of nodes) if (n.key !== 't') { const l = loserOf(n); if (l) out.add(l.tag); }
  }
  return {
    stage: !drawn ? 'teams' : finished ? 'finished' : knockout.length ? 'knockout' : groupsDone ? 'ready' : 'groups',
    places, groups, nodes, played, champion, out,
    total: drawn ? groupMatches.length + 8 : groups.reduce((sum, g) => sum + g.rounds.reduce((n, r) => n + r.fixtures.length, 0), 8),
  };
}

/** The round being played now, in words: "Groups", "Quarter-finals". */
export function stageName(board: Board): string {
  if (board.stage === 'groups' || board.stage === 'ready') return 'Groups';
  const left = (keys: NodeKey[]) => board.nodes.some((n) => keys.includes(n.key) && n.match && n.match.status !== 'completed');
  return left(['q1', 'q2', 'q3', 'q4']) ? 'Quarter-finals' : left(['s1', 's2']) ? 'Semi-finals' : left(['t']) ? 'Third place' : 'Final';
}

/** One player's own way through the tournament. */
export interface Step { title: string; text: string; state: 'done' | 'now' | 'later' }
export interface Journey {
  me: Side;
  /** The next match, or the last one once it's over. */
  hero: { fixture: Fixture; mine: 'a' | 'b'; label: string } | null;
  title: string;
  steps: Step[];
}

const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

export function journeyOf(board: Board, playerId: string): Journey | null {
  const me = board.places.find((s) => has(s, playerId));
  if (!me) return null;
  const group = board.groups.find((g) => g.name === me.group)!;
  const mineIn = (f: Fixture): 'a' | 'b' | null => (has(f.a, playerId) ? 'a' : has(f.b, playerId) ? 'b' : null);
  const own = [
    ...group.rounds.flatMap((r) => r.fixtures.map((fixture) => ({ fixture, label: `Group ${me.group}, round ${r.n}`, key: null as NodeKey | null }))),
    ...[...board.nodes].map((fixture) => ({ fixture, label: fixture.title, key: fixture.key })),
  ].flatMap((x) => { const mine = mineIn(x.fixture); return mine ? [{ ...x, mine: mine as 'a' | 'b' }] : []; });
  const next = own.find((x) => x.fixture.match?.status !== 'completed');
  const hero = next ?? own[own.length - 1] ?? null;
  const row = group.rows.find((r) => r.side.tag === me.tag)!;
  const reached = (keys: NodeKey[]) => own.find((x) => x.key && keys.includes(x.key));
  const told = (x: (typeof own)[number]) => {
    const other = x.fixture[x.mine === 'a' ? 'b' : 'a'];
    if (x.fixture.match?.status !== 'completed') return `Against ${other.name}`;
    return `${winnerOf(x.fixture)?.tag === me.tag ? 'Beat' : 'Lost to'} ${other.name}, ${line(x.fixture, x.mine)}`;
  };
  const games = row.form.length;
  const through = board.nodes.some((n) => n.match);
  const steps: Step[] = [{
    title: `Group ${me.group}`,
    text: row.won + row.lost === 0 ? `${capital(WORDS[games] ?? String(games))} matches. Finish in the top four.`
      : through || board.stage === 'ready' ? `${ordinal(row.rank)}. Won ${WORDS[row.won]}, lost ${WORDS[row.lost]}.`
        : `${ordinal(row.rank)} so far. Won ${WORDS[row.won]}, lost ${WORDS[row.lost]}.`,
    state: row.won + row.lost === games ? 'done' : 'now',
  }];
  let alive = !through || !!reached(['q1', 'q2', 'q3', 'q4']);
  const stages: [string, NodeKey[], string][] = [
    ['Quarter-final', ['q1', 'q2', 'q3', 'q4'], `A team from Group ${me.group === 'A' ? 'B' : 'A'}`],
    ['Semi-final', ['s1', 's2'], 'Win your quarter-final to get here'],
    ['Final', ['f'], 'Win your semi-final to get here'],
  ];
  for (const [title, keys, later] of stages) {
    if (!alive) break;
    const at = reached(keys);
    if (!at) { steps.push({ title, text: later, state: 'later' }); continue; }
    const done = at.fixture.match?.status === 'completed';
    steps.push({ title, text: told(at), state: done ? 'done' : 'now' });
    if (done && winnerOf(at.fixture)?.tag !== me.tag) alive = false;
  }
  const third = reached(['t']);
  if (third) steps.push({ title: 'Third place', text: told(third), state: third.fixture.match?.status === 'completed' ? 'done' : 'now' });
  const over = !next && !alive;
  return { me, hero, steps, title: board.champion?.tag === me.tag ? 'Champions.' : over || (through && !next) ? 'How it went' : 'Your road to the final' };
}
