import { notFound, redirect } from 'next/navigation';
import PaperScore from '@/components/PaperScore';
import Scoreboard from '@/components/Scoreboard';
import { isBoard } from '@/lib/board';
import { getMatch } from '@/lib/data';
import { getAccess, requirePlayer } from '@/lib/viewer';
import type { Match } from '@/lib/types';

const boardTitle = (m: Match) => (m.stage === 'group' ? `Group ${m.groupName}` : m.roundName === 'Quarterfinals' ? `Quarter-final ${[1, 4, 3, 2][m.slot - 1]}` : m.roundName === 'Semifinals' ? `Semi-final ${m.slot}` : m.roundName);

export const metadata = { title: 'Scoreboard' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paper?: string }> }) {
  await requirePlayer();
  const { id } = await params;
  const found = await getMatch(id);
  if (!found) notFound();
  const { match, tournament, category } = found;
  if ((await getAccess(tournament.id)) !== 'full' || !match.a || !match.b || match.status === 'bye' || (match.status === 'completed' && match.stage === 'swiss')) redirect(`/matches/${id}`);
  const back = `/manage/${tournament.id}?c=${category.id}`;
  const board = isBoard(category);
  // A finished match opens on its saved score, ready to correct.
  return (await searchParams).paper || match.status === 'completed' ? <PaperScore match={match} back={back} then={board ? `${back}#m-${match.id}` : `/matches/${match.id}`} canChangeLength={board && match.stage === 'knockout' && match.status === 'pending'} title={board ? boardTitle(match) : undefined} /> : <Scoreboard match={match} back={back} />;
}
