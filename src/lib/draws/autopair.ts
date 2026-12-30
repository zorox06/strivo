/** Balanced pairs from players waiting for a partner. No UI or database here. */

export interface SoloPlayer {
  id: string;
  rating: number;
}

export interface PairedTeam<P extends SoloPlayer = SoloPlayer> {
  player1: P;
  player2: P;
}

/**
 * Strongest with weakest, second strongest with second weakest, and so on.
 * With an odd number, the player in the middle is left over.
 */
export function autoPairSolos<P extends SoloPlayer>(solos: P[]): { pairs: PairedTeam<P>[]; unpairedPlayers: P[] } {
  const sorted = [...solos].sort((a, b) => b.rating - a.rating);
  const half = Math.floor(sorted.length / 2);
  return {
    pairs: sorted.slice(0, half).map((player1, i) => ({ player1, player2: sorted[sorted.length - 1 - i] })),
    unpairedPlayers: sorted.length % 2 ? [sorted[half]] : [],
  };
}
