import { describe, expect, it } from 'vitest';
import { currentDeviation, isRanked, marginFactor, MAX_CHANGE, MIN_DEVIATION, rateMatch, START_DEVIATION, winChance, type RatedPlayer } from '../src/lib/rating/engine';

const p = (id: string, rating: number, deviation = MIN_DEVIATION): RatedPlayer => ({ id, rating, deviation });
const sets = (...s: [number, number][]) => s.map(([side_a, side_b], i) => ({ set: i + 1, side_a, side_b }));
const NOW = new Date('2027-01-10T12:00:00Z');

describe('rating engine', () => {
  it('pays more for an upset than for an expected win', () => {
    const upset = rateMatch({ sideA: [p('a', 500)], sideB: [p('b', 650)], winner: 'sideA' })[0].delta;
    const expected = rateMatch({ sideA: [p('a', 650)], sideB: [p('b', 500)], winner: 'sideA' })[0].delta;
    expect(upset).toBeGreaterThan(expected);
    expect(expected).toBeGreaterThan(0);
  });
  it('moves settled equals by the same amount in opposite directions', () => {
    const [a, b] = rateMatch({ sideA: [p('a', 500)], sideB: [p('b', 500)], winner: 'sideA' });
    expect(a.expected).toBeCloseTo(0.5);
    expect(a.delta).toBe(-b.delta);
  });
  it('moves new players further than settled ones, and makes everyone more certain', () => {
    const [fresh, settled] = rateMatch({ sideA: [p('a', 500, START_DEVIATION)], sideB: [p('b', 500)], winner: 'sideA' });
    expect(fresh.delta).toBeGreaterThan(-settled.delta * 2);
    expect(fresh.deviationAfter).toBeLessThan(START_DEVIATION);
  });
  it('always rewards a win and charges a loss, within the limit', () => {
    for (const gap of [-900, -300, 0, 300, 900]) for (const d of [MIN_DEVIATION, START_DEVIATION]) for (const s of [sets([21, 0], [21, 0]), sets([30, 29], [19, 21], [30, 29])]) {
      const [w, l] = rateMatch({ sideA: [p('a', 1000 + gap, d)], sideB: [p('b', 1000, d)], winner: 'sideA', sets: s });
      expect(w.delta).toBeGreaterThanOrEqual(1);
      expect(w.delta).toBeLessThanOrEqual(MAX_CHANGE);
      expect(l.delta).toBeLessThanOrEqual(-1);
      expect(l.delta).toBeGreaterThanOrEqual(-MAX_CHANGE);
    }
  });
  it('judges the scoreline against what was expected', () => {
    const big = sets([21, 11], [21, 11]);
    expect(marginFactor(big, 'sideA', 0.5)).toBeGreaterThan(marginFactor(big, 'sideA', 0.9));
    expect(marginFactor(sets([21, 19], [19, 21], [21, 19]), 'sideA', 0.5)).toBeLessThan(1);
    expect(marginFactor(sets([11, 21], [11, 21]), 'sideB', 0.5)).toBe(marginFactor(big, 'sideA', 0.5));
  });
  it('rates a pair on its average and moves the newer partner further', () => {
    const [old, fresh] = rateMatch({ sideA: [p('a', 600), p('b', 400, START_DEVIATION)], sideB: [p('c', 500), p('d', 500)], winner: 'sideA' });
    expect(old.expected).toBeCloseTo(0.5);
    expect(fresh.delta).toBeGreaterThan(old.delta);
    const [x, y] = rateMatch({ sideA: [p('a', 600), p('b', 400)], sideB: [p('c', 500), p('d', 500)], winner: 'sideA' });
    expect(x.delta).toBe(y.delta);
  });
  it('counts single sets and repeat meetings for less', () => {
    const base = { sideA: [p('a', 500, 100)], sideB: [p('b', 500, 100)], winner: 'sideA' as const };
    const full = rateMatch(base)[0].delta;
    expect(rateMatch({ ...base, singleSet: true })[0].delta).toBeLessThan(full);
    const repeats = [0, 1, 2, 3, 4, 9].map((recentMeetings) => rateMatch({ ...base, recentMeetings })[0].delta);
    expect(repeats).toEqual([...repeats].sort((a, b) => b - a));
    expect(repeats[5]).toBe(repeats[4]);
  });
  it('grows less certain with time away, but never past a newcomer', () => {
    const away = (days: number) => currentDeviation({ deviation: MIN_DEVIATION, lastPlayedAt: new Date(NOW.getTime() - days * 86_400_000).toISOString() }, NOW);
    expect(away(0)).toBe(MIN_DEVIATION);
    expect(away(90)).toBeGreaterThan(away(10));
    expect(away(2000)).toBe(START_DEVIATION);
  });
  it('gives both sides chances that add up to one', () => {
    expect(winChance([p('a', 620, 90)], [p('b', 540)]) + winChance([p('b', 540)], [p('a', 620, 90)])).toBeCloseTo(1);
  });
  it('ranks after three matches, and only while active', () => {
    const at = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
    expect(isRanked({ matches_played: 2, last_played_at: at(1) }, NOW)).toBe(false);
    expect(isRanked({ matches_played: 3, last_played_at: at(1) }, NOW)).toBe(true);
    expect(isRanked({ matches_played: 50, last_played_at: at(200) }, NOW)).toBe(false);
  });
});
