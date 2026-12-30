import type { SetScore } from '../match/rules';

export interface PlayedMatch {
  won: boolean;
  /** The match's sets, and whether the player was on side B. */
  sets: SetScore[];
  flip: boolean;
}

/** Totals from a player's matches, oldest first. */
export function calculateProfileStats(matches: PlayedMatch[]) {
  let wins = 0, losses = 0, streak = 0, bestStreak = 0, pointsFor = 0, pointsAgainst = 0;
  for (const { won, sets, flip } of matches) {
    if (won) { wins++; streak = streak >= 0 ? streak + 1 : 1; }
    else { losses++; streak = streak <= 0 ? streak - 1 : -1; }
    bestStreak = Math.max(bestStreak, streak);
    for (const set of sets) {
      pointsFor += flip ? set.side_b : set.side_a;
      pointsAgainst += flip ? set.side_a : set.side_b;
    }
  }
  return { wins, losses, winRate: wins + losses ? Math.round((wins / (wins + losses)) * 100) : 0, streak, bestStreak, pointsFor, pointsAgainst };
}
