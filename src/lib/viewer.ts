import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { db, one } from './db';
import type { Access, Player } from './types';

export const PLAYER_COLUMNS =
  'id, username, name, gender, avatar_url, bio, level, rating, rating_deviation, peak_rating, matches_played, last_played_at, is_admin';

/** Who is signed in. `player` is null until they finish setting up. */
export const getViewer = cache(async (): Promise<{ clerkId: string; player: Player | null } | null> => {
  const { userId } = await auth();
  if (!userId) return null;
  const player = await one<Player>(db().from('profiles').select(PLAYER_COLUMNS).eq('clerk_id', userId).maybeSingle());
  return { clerkId: userId, player };
});

/** For pages: sends visitors to sign in, and new accounts to set up. */
export async function requirePlayer(): Promise<Player> {
  const viewer = await getViewer();
  if (!viewer) redirect('/sign-in');
  if (!viewer.player) redirect('/onboarding');
  return viewer.player;
}

/** What this player may do in a tournament: admins and its creator can do everything. */
export const getAccess = cache(async (tournamentId: string): Promise<Access> => {
  const player = (await getViewer())?.player;
  if (!player) return null;
  if (player.is_admin) return 'full';
  const [owned, helper] = await Promise.all([
    one<{ id: string }>(db().from('tournaments').select('id').eq('id', tournamentId).eq('created_by', player.id).maybeSingle()),
    one<{ level: Access }>(db().from('tournament_managers').select('level').eq('tournament_id', tournamentId).eq('player_id', player.id).maybeSingle()),
  ]);
  return owned ? 'full' : (helper?.level ?? null);
});
