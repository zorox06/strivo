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
  loser_match_id?: string | null;
  rules: MatchRules;
  status: 'bye' | 'pending';
  winner_id: string | null;
};

export function buildKnockoutRows(draw: KnockoutDrawResult, categoryId: string, rules: MatchRules, makeId: () => string, roundOffset = 0, thirdPlace = false): DrawRow[] {
  const ids = new Map<string, string>();
  for (const round of draw.rounds) for (const match of round.matches) ids.set(`${round.round}:${match.slot}`, makeId());
  // With fewer than four entries only one side can lose a semi-final.
  const third = thirdPlace && draw.participantsCount >= 4 ? makeId() : null;
  const rows = draw.rounds.flatMap((round): DrawRow[] => round.matches.map(match => ({
    id: ids.get(`${round.round}:${match.slot}`)!,
    category_id: categoryId,
    stage: 'knockout',
    group_name: null,
    round: round.round + roundOffset,
    round_name: round.roundName,
    slot: match.slot,
    entry_a_id: match.entryA?.id ?? null,
    entry_b_id: match.entryB?.id ?? null,
    next_match_id: ids.get(`${round.round + 1}:${Math.ceil(match.slot / 2)}`) ?? null,
    loser_match_id: round.round === draw.roundsCount - 1 ? third : null,
    rules,
    status: match.isBye ? 'bye' : 'pending',
    winner_id: match.winner?.id ?? null,
  })));
  if (third) rows.push({
    id: third, category_id: categoryId, stage: 'knockout', group_name: null, round: draw.roundsCount + roundOffset, round_name: 'Third place', slot: 2,
    entry_a_id: null, entry_b_id: null, next_match_id: null, loser_match_id: null, rules, status: 'pending', winner_id: null,
  });
  return rows;
}
