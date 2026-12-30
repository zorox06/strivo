import PlayerPage from '@/components/PlayerPage';
import { requirePlayer } from '@/lib/viewer';

export const metadata = { title: 'You' };

export default async function Page() {
  const player = await requirePlayer();
  return <PlayerPage subject={player} viewer={player} />;
}
