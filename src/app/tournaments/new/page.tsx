import { redirect } from 'next/navigation';
import NewTournament from '@/components/NewTournament';
import Shell from '@/components/Shell';
import { requirePlayer } from '@/lib/viewer';

export const metadata = { title: 'New tournament' };

export default async function Page() {
  const player = await requirePlayer();
  if (!player.is_admin) redirect('/tournaments');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return <Shell tone="light" active="tournaments" player={player}><NewTournament today={today} /></Shell>;
}
