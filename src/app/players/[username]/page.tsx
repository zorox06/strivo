import { notFound } from 'next/navigation';
import PlayerPage from '@/components/PlayerPage';
import { getPlayer } from '@/lib/data';
import { requirePlayer } from '@/lib/viewer';

export const metadata = { title: 'Player' };

export default async function Page({ params }: { params: Promise<{ username: string }> }) {
  const viewer = await requirePlayer();
  const subject = await getPlayer((await params).username);
  if (!subject) notFound();
  return <PlayerPage subject={subject} viewer={viewer} />;
}
