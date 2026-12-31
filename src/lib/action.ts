import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { getAccess, getViewer } from './viewer';
import type { Player, Result } from './types';

/** A problem worth showing to the person, in their words. */
export class Problem extends Error {}

const DATABASE: Record<string, string> = {
  already_entered: 'That player is already in this category.',
  already_started: 'This draw can’t change now. A match has already started.',
  round_unfinished: 'Finish every match in this round first.',
  draw_changed: 'Someone else just changed this draw. Reload and try again.',
  already_saved: 'This result is already saved.',
  knockout_made: 'The knockout is out, so group scores are closed. Take the knockout back first.',
  next_started: 'The next match has already started, so this result can’t be changed.',
  played_since: 'One of these players has played since, so this result can’t be changed.',
  not_saved: 'This match has no saved result.',
  ratings_changed: 'Another result was saved at the same moment. Try again.',
};

/** Runs an action, returning problems as a message rather than throwing. */
export async function run<T extends object>(work: () => Promise<T | void>): Promise<Result<T>> {
  try {
    return { ok: true, ...((await work()) ?? ({} as T)) };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof Problem) return { ok: false, error: error.message };
    const message = error instanceof Error ? error.message : '';
    for (const [key, text] of Object.entries(DATABASE)) if (message.includes(key)) return { ok: false, error: text };
    console.error(error);
    return { ok: false, error: 'That didn’t save. Check your connection and try again.' };
  }
}

export async function me(): Promise<Player> {
  const player = (await getViewer())?.player;
  if (!player) throw new Problem('Sign in to do that.');
  return player;
}

export async function mustManage(tournamentId: string, level: 'entries' | 'full'): Promise<Player> {
  const player = await me();
  const access = await getAccess(tournamentId);
  if (access !== 'full' && access !== level) throw new Problem('You don’t have access to do that in this tournament.');
  return player;
}
