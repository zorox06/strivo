import { describe, expect, it } from 'vitest';
import { groupCount, groupTables, knockoutPath, minimumEntries, planDraw, planNext, swissTable, type Contender } from '../src/lib/draws/plan';
import { DEFAULT_MATCH_RULES as RULES } from '../src/lib/match/rules';
import { callFor, replay } from '../src/lib/match/log';
import type { DrawRow } from '../src/lib/draws/persist';
import type { Match } from '../src/lib/types';

const PLAIN = { group_count: null, qualifiers: 2, third_place: false, group_size: null };
let n = 0;
const id = () => `m${++n}`;
const people = (count: number): Contender[] => Array.from({ length: count }, (_, i) => ({ id: `e${i}`, name: `P${i}`, rating: 900 - i * 10 }));
// The higher-rated entry always wins.
const play = (rows: DrawRow[]) => rows.map((r) => {
  const first = r.entry_b_id === null || Number(r.entry_a_id!.slice(1)) < Number(r.entry_b_id.slice(1));
  const entry = (x: string | null) => (x ? { id: x } : null);
  return { id: r.id, a: entry(r.entry_a_id), b: entry(r.entry_b_id), stage: r.stage, groupName: r.group_name, round: r.round, status: r.status === 'bye' ? 'bye' : 'completed', winnerId: first ? r.entry_a_id : r.entry_b_id, sets: r.entry_b_id ? [{ set: 1, side_a: first ? 21 : 15, side_b: first ? 15 : 21 }] : [] } as unknown as Match;
});

describe('draw planning', () => {
  it('seeds by rating, whatever order people signed up in', () => {
    const { rows } = planDraw({ id: 'c', format: 'knockout', rounds_planned: null, ...PLAIN }, people(8).reverse(), RULES, id);
    const top = rows.find((r) => r.round === 1 && [r.entry_a_id, r.entry_b_id].includes('e0'))!;
    expect([top.entry_a_id, top.entry_b_id].sort()).toEqual(['e0', 'e7']);
  });
  it.each([2, 3, 5, 6, 7, 9, 13, 16, 21])('puts all %i entries in a knockout exactly once', (size) => {
    const { rows } = planDraw({ id: 'c', format: 'knockout', rounds_planned: null, ...PLAIN }, people(size), RULES, id);
    const first = rows.filter((r) => r.round === 1).flatMap((r) => [r.entry_a_id, r.entry_b_id]).filter(Boolean);
    expect(new Set(first).size).toBe(size);
    expect(first).toHaveLength(size);
  });
  it.each([3, 4, 5, 6, 7, 8, 11, 12, 16, 20])('runs groups of %i through to a knockout', (size) => {
    const category = { id: 'c', format: 'groups_knockout' as const, rounds_planned: null, ...PLAIN };
    const entries = people(size);
    const groups = play(planDraw(category, entries, RULES, id).rows);
    const tables = groupTables(entries, groups);
    expect(Object.keys(tables)).toHaveLength(groupCount(size, PLAIN));
    for (const table of Object.values(tables)) expect(table.length).toBeGreaterThanOrEqual(3);
    const next = planNext(category, entries, groups, RULES, id)!;
    const through = next.rows.filter((r) => r.round === 2).flatMap((r) => [r.entry_a_id, r.entry_b_id]).filter(Boolean);
    expect(new Set(through).size).toBe(groupCount(size, PLAIN) * 2);
    if (groupCount(size, PLAIN) > 1) {
      const groupOf = (e: string | null) => Object.keys(tables).find((g) => tables[g].some((row) => row.participant.id === e));
      for (const r of next.rows.filter((x) => x.round === 2 && x.entry_a_id && x.entry_b_id)) expect(groupOf(r.entry_a_id)).not.toBe(groupOf(r.entry_b_id));
    }
    expect(planNext(category, entries, [...groups, ...play(next.rows.filter((r) => r.round === 2))], RULES, id)).toBeNull();
  });
  it.each([4, 5, 6, 8, 9, 16])('plays %i Swiss entries with no rematches and at most one bye each', (size) => {
    const entries = people(size);
    const first = planDraw({ id: 'c', format: 'swiss', rounds_planned: null, ...PLAIN }, entries, RULES, id);
    const category = { id: 'c', format: 'swiss' as const, rounds_planned: first.rounds, ...PLAIN };
    let matches = play(first.rows);
    for (let next = planNext(category, entries, matches, RULES, id); next; next = planNext(category, entries, matches, RULES, id)) matches = [...matches, ...play(next.rows)];
    expect(Math.max(...matches.map((m) => m.round))).toBe(first.rounds);
    const pairs = matches.filter((m) => m.b).map((m) => [m.a!.id, m.b!.id].sort().join());
    expect(new Set(pairs).size).toBe(pairs.length);
    const byes = matches.filter((m) => !m.b).map((m) => m.a!.id);
    expect(new Set(byes).size).toBe(byes.length);
    expect(swissTable(entries, matches)[0].participant.id).toBe('e0');
  });
  it('runs ten pairs as two groups of five, top four through, with a third-place match', () => {
    const category = { id: 'c', format: 'groups_knockout' as const, rounds_planned: null, group_count: 2, qualifiers: 4, third_place: true };
    const entries = people(10);
    const groups = play(planDraw(category, entries, RULES, id).rows);
    expect(groups).toHaveLength(20);
    const tables = groupTables(entries, groups);
    expect(Object.values(tables).map((t) => t.length)).toEqual([5, 5]);
    for (const row of Object.values(tables).flat()) expect(row.played).toBe(4);
    const at = (place: string) => tables[place[0]][Number(place[1]) - 1].participant.id;
    const { rows, rounds } = planNext(category, entries, groups, RULES, id)!;
    expect(rounds).toBe(4);
    const pairs = (round: number) => rows.filter((r) => r.round === round).map((r) => [r.entry_a_id, r.entry_b_id]);
    const wanted = [['A1', 'B4'], ['B2', 'A3'], ['A2', 'B3'], ['B1', 'A4']].map((p) => [...p].sort());
    expect(pairs(2).map((p) => [...p].sort())).toEqual(wanted.map((p) => p.map(at).sort()));
    expect(knockoutPath(category, { A: 5, B: 5 }, RULES).filter((r) => r.round === 2).map((r) => [r.entry_a_id, r.entry_b_id].sort())).toEqual(wanted);
    const third = rows.find((r) => r.round_name === 'Third place')!;
    const semis = rows.filter((r) => r.round_name === 'Semifinals');
    expect(semis.map((r) => r.loser_match_id)).toEqual([third.id, third.id]);
    expect(rows.filter((r) => r.loser_match_id)).toHaveLength(2);
    expect(groups.length + rows.length).toBe(28);
  });
  it.each([[3, 2], [3, 4], [4, 2], [4, 4], [5, 3], [8, 2], [3, 1]])('keeps rivals apart in the first round with %i groups and %i through', (group_count, qualifiers) => {
    const category = { id: 'c', format: 'groups_knockout' as const, rounds_planned: null, group_count, qualifiers, third_place: false };
    const entries = people(group_count * 5);
    const groups = play(planDraw(category, entries, RULES, id).rows);
    const tables = groupTables(entries, groups);
    const groupOf = (e: string | null) => Object.keys(tables).find((g) => tables[g].some((row) => row.participant.id === e));
    const next = planNext(category, entries, groups, RULES, id)!.rows.filter((r) => r.round === 2);
    expect(new Set(next.flatMap((r) => [r.entry_a_id, r.entry_b_id]).filter(Boolean)).size).toBe(group_count * qualifiers);
    for (const r of next.filter((x) => x.entry_a_id && x.entry_b_id)) expect(groupOf(r.entry_a_id)).not.toBe(groupOf(r.entry_b_id));
  });
  it.each([1, 2, 3, 4])('always has a knockout to play when %i go through and the groups are automatic', (qualifiers) => {
    const category = { id: 'c', format: 'groups_knockout' as const, rounds_planned: null, group_count: null, qualifiers, third_place: true };
    for (let size = minimumEntries(category); size <= 24; size++) {
      const entries = people(size);
      expect(planNext(category, entries, play(planDraw(category, entries, RULES, id).rows), RULES, id)!.rows.length).toBeGreaterThan(0);
    }
  });
  it('waits until every match is saved', () => {
    const { rows } = planDraw({ id: 'c', format: 'swiss', rounds_planned: null, ...PLAIN }, people(4), RULES, id);
    const matches = play(rows);
    matches[0].status = 'in_progress';
    expect(planNext({ id: 'c', format: 'swiss', rounds_planned: 2, ...PLAIN }, people(4), matches, RULES, id)).toBeNull();
  });
});

describe('rally log', () => {
  it('rolls into the next set and stops when the match is won', () => {
    const state = replay(RULES, 'a'.repeat(21) + 'a'.repeat(21) + 'bbbb');
    expect(state).toMatchObject({ finished: true, winner: 'sideA', setsWon: { a: 2, b: 0 } });
    expect(state.log).toHaveLength(42);
  });
  it('undoes across a set boundary', () => {
    const log = 'a'.repeat(21) + 'b';
    expect(replay(RULES, log).current).toEqual({ set: 2, side_a: 0, side_b: 1 });
    expect(replay(RULES, log.slice(0, -2)).current).toEqual({ set: 1, side_a: 20, side_b: 0 });
  });
  it('makes the calls an umpire would', () => {
    const call = (log: string) => callFor(RULES, replay(RULES, log));
    expect(call('')).toBe('Set 1');
    expect(call('ab')).toBe('1 all');
    expect(call('a'.repeat(20))).toBe('Set point');
    expect(call('ab'.repeat(20))).toBe('Deuce');
    expect(call('a'.repeat(41))).toBe('Match point');
    expect(call('ab'.repeat(29))).toBe('Set point');
  });
});
