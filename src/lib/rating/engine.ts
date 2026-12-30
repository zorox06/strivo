/**
 * Strivo rating engine. Pure functions, no database or UI.
 *
 * Built on Glicko: every player has a rating and an uncertainty (deviation).
 * - A new or returning player is uncertain, so their rating moves quickly.
 *   A settled player's moves slowly, and beating an unproven opponent is worth
 *   a little less than beating a proven one.
 * - The scoreline counts, measured against the scoreline we expected. A
 *   favourite gains nothing extra for a routine win.
 * - In doubles a side is worth its average, and each partner moves according to
 *   their own uncertainty.
 * - Playing the same opponents again and again counts for less each time.
 */
import type { SetScore } from '../match/rules';

export const START_RATING = 500;
export const START_DEVIATION = 120;
export const MIN_DEVIATION = 60;
export const RATING_FLOOR = 100;
/** The most one match can move a player. */
export const MAX_CHANGE = 50;
/** Matches needed before a player gets a place in the rankings. */
export const RANKED_AFTER = 3;
/** Days without a match before a player leaves the rankings. */
export const INACTIVE_DAYS = 180;
/** Above this a rating is still settling. */
export const SETTLED_DEVIATION = 85;

const Q = Math.LN10 / 400;
const YEAR = 365;
/** A settled player drifts back to full uncertainty after a year away. */
const DRIFT_PER_DAY = (START_DEVIATION ** 2 - MIN_DEVIATION ** 2) / YEAR;
const DOUBLES_WEIGHT = 0.85;
const SINGLE_SET_WEIGHT = 0.75;
const REPEAT_WEIGHTS = [1, 0.85, 0.7, 0.6, 0.5];

export interface RatedPlayer {
  id: string;
  rating: number;
  deviation: number;
  lastPlayedAt?: string | null;
}

export interface MatchInput {
  sideA: RatedPlayer[];
  sideB: RatedPlayer[];
  winner: 'sideA' | 'sideB';
  sets?: SetScore[];
  /** True when the match was scheduled as one set. */
  singleSet?: boolean;
  /** Times these exact sides met in the last 30 days, not counting this match. */
  recentMeetings?: number;
  playedAt?: Date;
}

export interface RatingChange {
  playerId: string;
  before: number;
  after: number;
  delta: number;
  deviationBefore: number;
  deviationAfter: number;
  /** Chance of winning, before the match. */
  expected: number;
  /** Rating of the other side. */
  opponentRating: number;
  /** Scoreline multiplier, 0.8 to 1.25. */
  margin: number;
  won: boolean;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Uncertainty now, after any time away. */
export function currentDeviation(player: Pick<RatedPlayer, 'deviation' | 'lastPlayedAt'>, now = new Date()): number {
  const days = player.lastPlayedAt
    ? Math.max(0, (now.getTime() - new Date(player.lastPlayedAt).getTime()) / 86_400_000)
    : 0;
  return clamp(Math.sqrt(player.deviation ** 2 + DRIFT_PER_DAY * days), MIN_DEVIATION, START_DEVIATION);
}

const g = (deviation: number) => 1 / Math.sqrt(1 + (3 * Q * Q * deviation * deviation) / Math.PI ** 2);

export const sideRating = (side: Pick<RatedPlayer, 'rating'>[]) => mean(side.map((p) => p.rating));
const sideDeviation = (deviations: number[]) => Math.sqrt(mean(deviations.map((d) => d * d)));

/** Chance that side A wins, allowing for how sure we are of both sides. */
export function winChance(sideA: RatedPlayer[], sideB: RatedPlayer[], now = new Date()): number {
  const a = sideDeviation(sideA.map((p) => currentDeviation(p, now)));
  const b = sideDeviation(sideB.map((p) => currentDeviation(p, now)));
  return 1 / (1 + 10 ** ((-g(Math.hypot(a, b)) * (sideRating(sideA) - sideRating(sideB))) / 400));
}

/** How the scoreline compares with a typical win by a side with this chance. */
export function marginFactor(sets: SetScore[] | undefined, winner: 'sideA' | 'sideB', winnerChance: number): number {
  if (!sets?.length) return 1;
  const a = sets.reduce((sum, s) => sum + s.side_a, 0);
  const b = sets.reduce((sum, s) => sum + s.side_b, 0);
  if (a + b === 0) return 1;
  const share = (winner === 'sideA' ? a : b) / (a + b);
  const typical = 0.545 + 0.16 * (winnerChance - 0.5);
  return clamp(1 + 2.5 * (share - typical), 0.8, 1.25);
}

export function rateMatch(input: MatchInput): RatingChange[] {
  const { sideA, sideB, winner, sets, singleSet = false, recentMeetings = 0, playedAt = new Date() } = input;
  if (!sideA.length || !sideB.length) throw new Error('Both sides need at least one player.');

  const chanceA = winChance(sideA, sideB, playedAt);
  const margin = marginFactor(sets, winner, winner === 'sideA' ? chanceA : 1 - chanceA);
  const weight =
    (singleSet ? SINGLE_SET_WEIGHT : 1) *
    REPEAT_WEIGHTS[Math.min(recentMeetings, REPEAT_WEIGHTS.length - 1)] *
    (sideA.length > 1 || sideB.length > 1 ? DOUBLES_WEIGHT : 1);

  const rateSide = (side: RatedPlayer[], opponents: RatedPlayer[], won: boolean, expected: number) => {
    const gOpp = g(sideDeviation(opponents.map((p) => currentDeviation(p, playedAt))));
    const opponentRating = Math.round(sideRating(opponents));
    return side.map((player): RatingChange => {
      const deviation = currentDeviation(player, playedAt);
      const information = Q * Q * gOpp * gOpp * expected * (1 - expected) * weight;
      const variance = 1 / (1 / deviation ** 2 + information);
      const raw = Q * variance * gOpp * ((won ? 1 : 0) - expected) * weight * margin;
      // A win always gains and a loss always costs, by at least one point.
      const delta = won
        ? clamp(Math.round(raw), 1, MAX_CHANGE)
        : clamp(Math.round(raw), -MAX_CHANGE, -1);
      const before = Math.round(player.rating);
      const after = Math.max(RATING_FLOOR, before + delta);
      return {
        playerId: player.id,
        before,
        after,
        delta: after - before,
        deviationBefore: deviation,
        deviationAfter: clamp(Math.sqrt(variance), MIN_DEVIATION, START_DEVIATION),
        expected,
        opponentRating,
        margin,
        won,
      };
    });
  };

  return [
    ...rateSide(sideA, sideB, winner === 'sideA', chanceA),
    ...rateSide(sideB, sideA, winner === 'sideB', 1 - chanceA),
  ];
}

/** What a typical win and a typical loss would do to one player. */
export function preview(player: RatedPlayer, partner: RatedPlayer | null, opponents: RatedPlayer[], singleSet = false) {
  const side = partner ? [player, partner] : [player];
  const run = (winner: 'sideA' | 'sideB') =>
    rateMatch({ sideA: side, sideB: opponents, winner, singleSet })[0];
  const win = run('sideA');
  return { chance: win.expected, win: win.delta, loss: run('sideB').delta };
}

export const isRanked = (
  p: { matches_played: number; last_played_at: string | null },
  now = new Date(),
) =>
  p.matches_played >= RANKED_AFTER &&
  !!p.last_played_at &&
  now.getTime() - new Date(p.last_played_at).getTime() < INACTIVE_DAYS * 86_400_000;
