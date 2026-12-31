import { describe, expect, it } from 'vitest';
import { BEST_OF_THREE, buildBoard, isBoard, journeyOf, ONE_SET, placesOf, stageName, winnerOf } from '../src/lib/board';
import { planDraw, planNext } from '../src/lib/draws/plan';
import type { DrawRow } from '../src/lib/draws/persist';
import type { Category, Entry, Match, Player } from '../src/lib/types';

const category: Category = { id: 'c', tournament_id: 't', name: 'Doubles', type: 'doubles', format: 'groups_knockout', status: 'draft', rounds_planned: null, group_count: 2, qualifiers: 4, third_place: true, group_size: 5, position: 0 };
const player = (id: string) => ({ id, name: `${id} Rao`, username: id, rating: 500 }) as Player;
const team = (place: string): Entry => ({ id: `e-${place}`, categoryId: 'c', players: [player(`${place}x`), player(`${place}y`)], rating: 500, place, solo: false });
const teams = (skip: string[] = []) => placesOf(category).filter((p) => !skip.includes(p)).map(team);
let n = 0;
const id = () => `m${++n}`;
const toMatch = (r: DrawRow, entries: Entry[]): Match => ({
  id: r.id, categoryId: 'c', stage: r.stage, groupName: r.group_name, round: r.round, roundName: r.round_name, slot: r.slot,
  a: entries.find((e) => e.id === r.entry_a_id) ?? null, b: entries.find((e) => e.id === r.entry_b_id) ?? null,
  nextMatchId: r.next_match_id, rules: r.rules, sets: [], log: '', winnerId: null, court: null, status: 'pending', completedAt: null,
});
/** The lower place number always wins. */
const play = (m: Match): Match => {
  const first = m.a!.place![1] <= m.b!.place![1];
  return { ...m, status: 'completed', winnerId: first ? m.a!.id : m.b!.id, sets: [{ set: 1, side_a: first ? 21 : 12, side_b: first ? 12 : 21 }] };
};
const contenders = (entries: Entry[]) => entries.map((e) => ({ id: e.id, name: '', rating: e.rating, place: e.place }));

describe('a tournament with named places', () => {
  it('shows all ten places and every match before any team is in', () => {
    expect(isBoard(category)).toBe(true);
    const board = buildBoard(category, [], []);
    expect(board.stage).toBe('teams');
    expect(board.places.map((p) => p.tag).join()).toBe('A1,A2,A3,A4,A5,B1,B2,B3,B4,B5');
    expect(board.total).toBe(28);
    expect(board.groups[0].rounds).toHaveLength(5);
    expect(board.nodes.filter((x) => x.key[0] === 'q').map((x) => [x.key, x.a.tag + x.a.group, x.b.tag + x.b.group])).toEqual([
      ['q1', '1stA', '4thB'], ['q4', '2ndB', '3rdA'], ['q3', '2ndA', '3rdB'], ['q2', '1stB', '4thA'],
    ]);
  });

  it('keeps each team in the group it was put in, however it is rated', () => {
    const entries = teams().map((e, i) => ({ ...e, rating: 400 + ((i * 137) % 300) }));
    for (const row of planDraw(category, contenders(entries), ONE_SET, id).rows) {
      expect(row.entry_a_id![2]).toBe(row.group_name);
      expect(row.entry_b_id![2]).toBe(row.group_name);
    }
  });

  it('plays with a team missing, but not with fewer than four in a group', () => {
    expect(planDraw(category, contenders(teams(['B5'])), ONE_SET, id).rows).toHaveLength(16);
    expect(() => planDraw(category, contenders(teams(['B5', 'B4'])), ONE_SET, id)).toThrow('Group B needs at least 4 teams.');
  });

  it('goes from groups to champions', () => {
    const entries = teams();
    let groups = planDraw(category, contenders(entries), ONE_SET, id).rows.map((r) => toMatch(r, entries));
    let board = buildBoard(category, entries, groups);
    expect(board.stage).toBe('groups');
    // Rounds survive being saved: nobody plays twice, and one team rests.
    for (const g of board.groups) for (const r of g.rounds) {
      expect(new Set(r.fixtures.flatMap((f) => [f.a.tag, f.b.tag, r.rest!.tag])).size).toBe(5);
    }
    expect(journeyOf(board, 'A2x')!.steps[0].text).toBe('Four matches. Finish in the top four.');
    groups = groups.map(play);
    board = buildBoard(category, entries, groups);
    expect(board.stage).toBe('ready');
    expect(board.groups[1].rows.map((r) => r.side.tag)).toEqual(['B1', 'B2', 'B3', 'B4', 'B5']);
    expect(board.groups[0].rows[0].form).toEqual([true, true, true, true]);

    let knockout = planNext(category, contenders(entries), groups, BEST_OF_THREE, id)!.rows.map((r) => toMatch(r, entries));
    board = buildBoard(category, entries, [...groups, ...knockout]);
    expect(board.nodes.filter((x) => x.key[0] === 'q').map((x) => `${x.key} ${x.a.tag} ${x.b.tag}`).sort()).toEqual(['q1 A1 B4', 'q2 B1 A4', 'q3 A2 B3', 'q4 B2 A3']);
    expect([...board.out].sort()).toEqual(['A5', 'B5']);
    expect(stageName(board)).toBe('Quarter-finals');
    expect(journeyOf(board, 'A5x')!.title).toBe('How it went');
    expect(journeyOf(board, 'A5x')!.steps).toHaveLength(1);

    for (const name of ['Quarterfinals', 'Semifinals', 'Third place', 'Final']) {
      for (const m of knockout.filter((x) => x.roundName === name)) {
        const done = play(m);
        const [won, lost] = done.winnerId === m.a!.id ? [m.a, m.b] : [m.b, m.a];
        knockout = knockout.map((x) => x.id === m.id ? done : x.id === m.nextMatchId ? { ...x, [m.slot % 2 ? 'a' : 'b']: won } : name === 'Semifinals' && x.roundName === 'Third place' ? { ...x, [m.slot % 2 ? 'a' : 'b']: lost } : x);
      }
    }
    board = buildBoard(category, entries, [...groups, ...knockout]);
    expect(board.stage).toBe('finished');
    expect(board.champion!.tag).toBe('A1');
    expect(board.played).toBe(28);
    expect(winnerOf(board.nodes.find((x) => x.key === 't')!)!.tag).toBe('B2');
    expect(journeyOf(board, 'A1y')!.title).toBe('Champions.');
    expect(journeyOf(board, 'B2x')!.steps.map((s) => s.title)).toEqual(['Group B', 'Quarter-final', 'Semi-final', 'Third place']);
    expect(journeyOf(board, 'nobody')).toBeNull();
  });
});
