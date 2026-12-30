/**
-- Badminton Swiss-Style Pairing Engine
-- Pure TypeScript module with ZERO UI or DB dependencies.
-- Pairs players with similar points, closest ratings, avoids rematches,
-- and assigns byes to the lowest-rated player who has not had a bye yet.
*/

import { KnockoutParticipant } from './knockout';

export interface SwissPlayer extends KnockoutParticipant {
  points: number; // wins/points accumulated
  hadBye: boolean;
  previousOpponentIds: string[];
}

export interface SwissMatch {
  round: number;
  slot: number;
  entryA: KnockoutParticipant;
  entryB: KnockoutParticipant | null; // null represents a bye
  isBye: boolean;
}

export interface SwissPairingResult {
  round: number;
  matches: SwissMatch[];
  byePlayer: KnockoutParticipant | null;
}

/** Closest score first, then closest rating. */
const distance = (a: SwissPlayer, b: SwissPlayer) => Math.abs(a.points - b.points) * 1000 + Math.abs(a.rating - b.rating);

/** Pairs everyone without a rematch, backing up when a choice leaves someone stuck. */
function pairUp(pool: SwissPlayer[], budget: { steps: number }): [SwissPlayer, SwissPlayer][] | null {
  if (!pool.length) return [];
  const [first, ...rest] = pool;
  const options = rest.filter((p) => !first.previousOpponentIds.includes(p.id)).sort((a, b) => distance(first, a) - distance(first, b));
  for (const opponent of options) {
    if (--budget.steps < 0) return null;
    const others = pairUp(rest.filter((p) => p !== opponent), budget);
    if (others) return [[first, opponent], ...others];
  }
  return null;
}

/** Last resort when no draw avoids a rematch: nearest opponents, repeats allowed. */
function pairNearest(pool: SwissPlayer[]): [SwissPlayer, SwissPlayer][] {
  if (!pool.length) return [];
  const [first, ...rest] = pool;
  const cost = (p: SwissPlayer) => distance(first, p) + (first.previousOpponentIds.includes(p.id) ? 1e6 : 0);
  const opponent = rest.reduce((best, p) => (cost(p) < cost(best) ? p : best));
  return [[first, opponent], ...pairNearest(rest.filter((p) => p !== opponent))];
}

/**
 * Generates Swiss-system pairings for a round. With an odd number, the bye goes
 * to the lowest-rated player on the lowest score who has not had one.
 */
export function generateSwissPairings(players: SwissPlayer[], currentRound: number): SwissPairingResult {
  if (players.length < 2) throw new Error('At least 2 players are required for Swiss pairings');

  const sorted = [...players].sort((a, b) => b.points - a.points || b.rating - a.rating);
  let byePlayer: SwissPlayer | null = null;
  let pairs: [SwissPlayer, SwissPlayer][] | null = null;

  if (sorted.length % 2) {
    const upwards = [...sorted].reverse();
    const fresh = upwards.filter((p) => !p.hadBye);
    const candidates = fresh.length ? fresh : upwards;
    for (const candidate of candidates) {
      pairs = pairUp(sorted.filter((p) => p !== candidate), { steps: 20_000 });
      if (pairs) { byePlayer = candidate; break; }
    }
    if (!pairs) {
      byePlayer = candidates[0];
      pairs = pairNearest(sorted.filter((p) => p !== byePlayer));
    }
  } else {
    pairs = pairUp(sorted, { steps: 50_000 }) ?? pairNearest(sorted);
  }

  const matches: SwissMatch[] = pairs.map(([entryA, entryB], i) => ({ round: currentRound, slot: i + 1, entryA, entryB, isBye: false }));
  if (byePlayer) matches.push({ round: currentRound, slot: matches.length + 1, entryA: byePlayer, entryB: null, isBye: true });
  return { round: currentRound, matches, byePlayer };
}
