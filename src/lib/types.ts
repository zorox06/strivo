import type { MatchRules, SetScore } from '@/lib/match/rules';
import type { SkillLevel } from '@/lib/profile/levels';

export type Gender = 'boys' | 'girls';
export type Format = 'knockout' | 'groups_knockout' | 'swiss';
export type Stage = 'knockout' | 'group' | 'swiss';
export type Access = 'entries' | 'full' | null;

export interface Player {
  id: string;
  username: string;
  name: string;
  gender: Gender;
  avatar_url: string | null;
  bio: string;
  level: SkillLevel;
  rating: number;
  rating_deviation: number;
  peak_rating: number;
  matches_played: number;
  last_played_at: string | null;
  is_admin: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  date: string;
  status: 'draft' | 'in_progress' | 'completed';
  rules: MatchRules;
  courts: number;
  created_by: string | null;
}

export interface Category {
  id: string;
  tournament_id: string;
  name: string;
  type: 'singles' | 'doubles';
  gender: Gender | 'mixed';
  format: Format;
  status: 'draft' | 'in_progress' | 'completed';
  rounds_planned: number | null;
  position: number;
}

export interface Entry {
  id: string;
  categoryId: string;
  players: Player[];
  /** The side's worth: its player's rating, or the pair's average. */
  rating: number;
  /** A doubles entry still waiting for a partner. */
  solo: boolean;
}

export interface Match {
  id: string;
  categoryId: string;
  stage: Stage;
  groupName: string | null;
  round: number;
  roundName: string;
  slot: number;
  a: Entry | null;
  b: Entry | null;
  nextMatchId: string | null;
  rules: MatchRules;
  sets: SetScore[];
  log: string;
  winnerId: string | null;
  court: string | null;
  status: 'pending' | 'in_progress' | 'completed' | 'bye';
  completedAt: string | null;
}

export interface HistoryRow {
  id: string;
  player_id: string;
  match_id: string;
  rating_before: number;
  rating_after: number;
  delta: number;
  expected: number;
  opponent_rating: number;
  margin: number;
  won: boolean;
  created_at: string;
}

export type Result<T = unknown> = ({ ok: true } & T) | { ok: false; error: string };
