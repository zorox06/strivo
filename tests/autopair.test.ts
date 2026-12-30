import { describe, expect, it } from 'vitest';
import { autoPairSolos } from '../src/lib/draws/autopair';

const solos = (...ratings: number[]) => ratings.map((rating) => ({ id: `p${rating}`, rating }));
const ids = (list: ReturnType<typeof solos>) => autoPairSolos(list).pairs.map((p) => [p.player1.id, p.player2.id]);

describe('autoPairSolos', () => {
  it('pairs strongest with weakest', () => {
    expect(ids(solos(1000, 1200, 900, 1100))).toEqual([['p1200', 'p900'], ['p1100', 'p1000']]);
  });
  it('leaves the middle player over when the number is odd', () => {
    const result = autoPairSolos(solos(1200, 1100, 1000, 900, 800));
    expect(result.pairs).toHaveLength(2);
    expect(result.unpairedPlayers.map((p) => p.id)).toEqual(['p1000']);
  });
  it('handles nobody and one player', () => {
    expect(autoPairSolos([])).toEqual({ pairs: [], unpairedPlayers: [] });
    expect(autoPairSolos(solos(500)).unpairedPlayers).toHaveLength(1);
  });
});
