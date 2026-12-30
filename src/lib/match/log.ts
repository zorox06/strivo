import { evaluateMatch, evaluateSetScore, type MatchRules, type SetScore } from './rules';

export type Side = 'a' | 'b';

export interface Replay {
  sets: SetScore[];
  /** Points won in each set, in order. */
  rallies: string[];
  current: SetScore;
  finished: boolean;
  winner: 'sideA' | 'sideB' | null;
  setsWon: { a: number; b: number };
  /** The rallies that counted. Points after the match ended are dropped. */
  log: string;
}

export const isLog = (value: unknown): value is string => typeof value === 'string' && value.length <= 600 && /^[ab]*$/.test(value);

/** Rebuilds a match from who won each rally, so undo can go back to the first point. */
export function replay(rules: MatchRules, log: string): Replay {
  const sets: SetScore[] = [{ set: 1, side_a: 0, side_b: 0 }];
  const rallies = [''];
  let result = evaluateMatch(rules, []);
  let counted = '';
  for (const side of log) {
    let set = sets[sets.length - 1];
    if (evaluateSetScore(rules, set.set, set.side_a, set.side_b).isFinished) {
      set = { set: set.set + 1, side_a: 0, side_b: 0 };
      sets.push(set);
      rallies.push('');
    }
    if (side === 'a') set.side_a++;
    else set.side_b++;
    rallies[rallies.length - 1] += side;
    counted += side;
    result = evaluateMatch(rules, sets);
    if (result.isFinished) break;
  }
  return {
    sets,
    rallies,
    current: sets[sets.length - 1],
    finished: result.isFinished,
    winner: result.winner,
    setsWon: { a: result.setsWonA, b: result.setsWonB },
    log: counted,
  };
}

/** What an umpire would call now. */
export function callFor(rules: MatchRules, state: Replay): string {
  if (state.finished) return 'Match';
  const { set, side_a: a, side_b: b } = state.current;
  if (evaluateSetScore(rules, set, a, b).isFinished) return `Set ${set} done`;
  const wins = (side: Side) => {
    const next = replay(rules, state.log + side);
    const before = state.setsWon[side];
    return next.finished ? 'Match point' : next.setsWon[side] > before ? 'Set point' : '';
  };
  const point = [wins('a'), wins('b')];
  if (point.includes('Match point')) return 'Match point';
  if (point.includes('Set point')) return 'Set point';
  if (a === b && a > 0) return a >= (rules.points_per_set - 1) ? 'Deuce' : `${a} all`;
  return rules.sets === 1 ? 'One set' : `Set ${set}`;
}
