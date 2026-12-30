import type { KnockoutDrawResult } from './knockout';
import type { MatchRules } from '../match/rules';

export type DrawRow = {
  id: string;
  category_id: string;
  stage: 'knockout' | 'group' | 'swiss';
  group_name: string | null;
  round: number;
  round_name: string;
  slot: number;
  entry_a_id: string | null;
  entry_b_id: string | null;
  next_match_id: string | null;
  rules: MatchRules;
  status: 'bye' | 'pending';
  winner_id: string | null;
};

export function buildKnockoutRows(draw: KnockoutDrawResult, categoryId: string, rules: MatchRules, makeId: () => string, roundOffset = 0): DrawRow[] {
  const ids = new Map<string, string>();
  for (const round of draw.rounds) for (const match of round.matches) ids.set(`${round.round}:${match.slot}`, makeId());
  return draw.rounds.flatMap(round => round.matches.map(match => ({
    id: ids.get(`${round.round}:${match.slot}`)!,
    category_id: categoryId,
    stage: 'knockout' as const,
    group_name: null as string | null,
    round: round.round + roundOffset,
    round_name: round.roundName,
    slot: match.slot,
    entry_a_id: match.entryA?.id ?? null,
    entry_b_id: match.entryB?.id ?? null,
    next_match_id: ids.get(`${round.round + 1}:${Math.ceil(match.slot / 2)}`) ?? null,
    rules,
    status: (match.isBye ? 'bye' : 'pending') as 'bye' | 'pending',
    winner_id: match.winner?.id ?? null,
  })));
}
