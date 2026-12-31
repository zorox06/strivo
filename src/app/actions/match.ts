'use server';

import { revalidatePath } from 'next/cache';
import { db, rows } from '@/lib/db';
import { mustManage, Problem, run } from '@/lib/action';
import { BEST_OF_THREE, isBoard, ONE_SET } from '@/lib/board';
import { getMatch, getMatchChanges, getMatchesByIds, type FullMatch } from '@/lib/data';
import { isLog, replay } from '@/lib/match/log';
import { evaluateSheetMatch } from '@/lib/match/scoring';
import { rateMatch, type RatedPlayer } from '@/lib/rating/engine';
import { entryShort, scoreLine } from '@/lib/text';
import type { Player } from '@/lib/types';
import type { MatchRules, SetScore } from '@/lib/match/rules';

async function scorable(matchId: string) {
  const found = await getMatch(matchId);
  if (!found) throw new Problem('That match is gone. The draw may have changed.');
  const player = await mustManage(found.tournament.id, 'full');
  const { a, b, status } = found.match;
  if (status === 'completed' || status === 'bye') throw new Problem('This result is already saved.');
  if (!a || !b) throw new Problem('Both sides need to be decided first.');
  return { ...found, player };
}

/** Sends a match to a court. */
export async function startMatch(matchId: string, court: string | null) {
  return run(async () => {
    const { match } = await scorable(matchId);
    const name = court ? String(court).trim().slice(0, 12) : null;
    await rows(db().from('matches').update({
      court: name, status: 'in_progress', ...(match.status === 'pending' ? { started_at: new Date().toISOString() } : {}),
    }).eq('id', matchId).in('status', ['pending', 'in_progress']));
    revalidatePath('/', 'layout');
  });
}

/** Keeps the live score. Called after every rally, so it stays light. */
export async function saveRallies(matchId: string, log: string) {
  return run(async () => {
    if (!isLog(log)) throw new Problem('That score didn’t make sense.');
    const { match } = await scorable(matchId);
    const state = replay(match.rules, log);
    await rows(db().from('matches').update({
      rally_log: state.log, set_scores: log ? state.sets : [], status: 'in_progress',
      ...(match.status === 'pending' ? { started_at: new Date().toISOString() } : {}),
    }).eq('id', matchId).in('status', ['pending', 'in_progress']));
  });
}

const rated = (p: Player): RatedPlayer => ({ id: p.id, rating: p.rating, deviation: p.rating_deviation, lastPlayedAt: p.last_played_at });

/** How often these exact sides met in the last 30 days. */
async function recentMeetings({ match }: FullMatch) {
  const key = (sides: (FullMatch['match']['a'])[]) => sides.map((s) => (s?.players ?? []).map((p) => p.id).sort().join('+')).sort().join(' v ');
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const recent = await rows<{ match_id: string }>(db().from('rating_history').select('match_id').eq('player_id', match.a!.players[0].id).gte('created_at', since));
  const others = await getMatchesByIds(recent.map((r) => r.match_id));
  return others.filter((o) => o.match.id !== match.id && key([o.match.a, o.match.b]) === key([match.a, match.b])).length;
}

function readSheet(rules: MatchRules, score: [number, number][]) {
  const typed = score.slice(0, rules.sets).map(([a, b], i) => ({ set: i + 1, side_a: Number(a), side_b: Number(b) }));
  const result = evaluateSheetMatch(rules, typed);
  if (!result.isFinished || !result.winner || result.activeSets.some((s) => !s.isFinished)) throw new Problem('Those scores don’t finish the match. Check each set.');
  return { winner: result.winner, sets: typed.filter((s) => s.side_a || s.side_b).slice(0, result.activeSets.length) as SetScore[] };
}

/** Saves the final score, from rallies tapped on court or from a paper scoresheet. */
export async function saveResult(matchId: string, score: { log: string } | { sets: [number, number][] }) {
  return run(async () => {
    for (let attempt = 0; ; attempt++) {
      const found = await scorable(matchId);
      const { match, category, player } = found;
      let sets: SetScore[];
      let winner: 'sideA' | 'sideB' | null;
      let log = '';
      if ('log' in score) {
        if (!isLog(score.log)) throw new Problem('That score didn’t make sense.');
        const state = replay(match.rules, score.log);
        ({ sets, winner, log } = state);
        if (!state.finished) throw new Problem('This match isn’t finished yet.');
      } else {
        ({ sets, winner } = readSheet(match.rules, score.sets));
      }
      const changes = rateMatch({
        sideA: match.a!.players.map(rated), sideB: match.b!.players.map(rated), winner: winner!, sets,
        singleSet: match.rules.sets === 1, recentMeetings: await recentMeetings(found),
      });
      const won = winner === 'sideA' ? match.a! : match.b!;
      const lost = winner === 'sideA' ? match.b! : match.a!;
      const { error } = await db().rpc('save_result', {
        p_match: matchId, p_winner: won.id, p_scores: sets, p_log: log, p_changes: changes, p_actor: player.id,
        p_details: { category: category.name, winner: entryShort(won), loser: entryShort(lost), score: scoreLine({ sets }, winner === 'sideB') },
      });
      if (!error) break;
      // Another court saved first and moved these ratings. Work it out again from the new numbers.
      if (!error.message.includes('ratings_changed') || attempt >= 3) throw new Error(error.message);
    }
    revalidatePath('/', 'layout');
  });
}

/** Corrects a saved score, even after these players have played again. */
export async function correctResult(matchId: string, score: [number, number][]) {
  return run(async () => {
    const found = await getMatch(matchId);
    if (!found) throw new Problem('That match is gone.');
    const { match, category, tournament } = found;
    const player = await mustManage(tournament.id, 'full');
    if (match.status !== 'completed') throw new Problem('This match has no saved result.');
    const { sets, winner } = readSheet(match.rules, score);
    const history = await getMatchChanges(matchId);
    const then = (p: Player): RatedPlayer => {
      const h = history.find((x) => x.player_id === p.id);
      return h ? { id: p.id, rating: h.rating_before, deviation: h.deviation_before, lastPlayedAt: null } : rated(p);
    };
    const changes = rateMatch({
      sideA: match.a!.players.map(then), sideB: match.b!.players.map(then), winner, sets, singleSet: match.rules.sets === 1,
      recentMeetings: 0, playedAt: match.completedAt ? new Date(match.completedAt) : new Date(),
    });
    const [won, lost] = winner === 'sideA' ? [match.a!, match.b!] : [match.b!, match.a!];
    await rows(db().rpc('correct_result', {
      p_match: matchId, p_winner: won.id, p_scores: sets, p_changes: changes, p_actor: player.id,
      p_details: { category: category.name, winner: entryShort(won), loser: entryShort(lost), score: scoreLine({ sets }, winner === 'sideB') },
    }));
    revalidatePath('/', 'layout');
  });
}

/** Changes how long one knockout match is, before its score goes in. */
export async function setLength(matchId: string, length: 'one' | 'three') {
  return run(async () => {
    const { match, category } = await scorable(matchId);
    if (!isBoard(category) || match.stage !== 'knockout') throw new Problem('Only knockout matches can change.');
    if (match.log || match.sets.length) throw new Problem('This match has already started.');
    await rows(db().from('matches').update({ rules: length === 'three' ? BEST_OF_THREE : ONE_SET }).eq('id', matchId).eq('status', 'pending'));
    revalidatePath('/', 'layout');
  });
}

/** Undoes a result saved by mistake, giving back every rating point. */
export async function reopenResult(matchId: string) {
  return run(async () => {
    const found = await getMatch(matchId);
    if (!found) throw new Problem('That match is gone.');
    const player = await mustManage(found.tournament.id, 'full');
    await rows(db().rpc('reopen_result', { p_match: matchId, p_actor: player.id, p_details: { category: found.category.name, names: `${entryShort(found.match.a)} v ${entryShort(found.match.b)}` } }));
    revalidatePath('/', 'layout');
  });
}
