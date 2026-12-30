import { notFound, redirect } from 'next/navigation';
import PaperScore from '@/components/PaperScore';
import Scoreboard from '@/components/Scoreboard';
import { getMatch } from '@/lib/data';
import { getAccess, requirePlayer } from '@/lib/viewer';

export const metadata = { title: 'Scoreboard' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paper?: string }> }) {
  await requirePlayer();
  const { id } = await params;
  const found = await getMatch(id);
  if (!found) notFound();
  const { match, tournament, category } = found;
  if ((await getAccess(tournament.id)) !== 'full' || !match.a || !match.b || match.status === 'completed' || match.status === 'bye') redirect(`/matches/${id}`);
  const back = `/manage/${tournament.id}?c=${category.id}`;
  return (await searchParams).paper ? <PaperScore match={match} back={back} /> : <Scoreboard match={match} back={back} />;
}
