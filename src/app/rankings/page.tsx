import Image from 'next/image';
import Link from 'next/link';
import RankingList from '@/components/RankingList';
import Shell from '@/components/Shell';
import { getRankings } from '@/lib/data';
import { requirePlayer } from '@/lib/viewer';
import { count, firstName } from '@/lib/text';

export const metadata = { title: 'Rankings' };

export default async function Page() {
  const player = await requirePlayer();
  const players = await getRankings();
  const [first, second] = players.filter((p) => p.rank !== null);
  const lead = first && second ? first.rating - second.rating : 0;
  const headline = !first ? 'The top spot is open.' : !second ? `${firstName(first.name)} is first.` : lead ? `${firstName(first.name)} leads by ${count(lead)}.` : `${firstName(first.name)} and ${firstName(second.name)} are level.`;
  return (
    <Shell tone="light" active="rankings" player={player}>
      <div className="mx-auto max-w-[1440px] gap-14 px-6 pb-16 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pr-14">
        <div className="relative isolate -mx-3 flex h-[250px] flex-col justify-between overflow-hidden rounded-[32px] p-6 lg:sticky lg:top-6 lg:mx-0 lg:h-[calc(100dvh-112px)] lg:max-h-[860px] lg:rounded-[36px] lg:p-9">
          <Image src="/img/studio.jpg" alt="" fill priority sizes="(min-width: 1024px) 42vw, 100vw" className="settle -z-10 object-cover object-[84%_50%]" />
          <h1 className="max-w-[5.2em] text-[44px] leading-[.95] lg:text-[clamp(48px,4.9vw,72px)]">{headline}</h1>
          <Link href="/ratings" className="link w-fit">How ratings work</Link>
        </div>
        <div className="pt-8"><RankingList players={players} meId={player.id} /></div>
      </div>
    </Shell>
  );
}
