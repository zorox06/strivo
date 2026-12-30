import Link from 'next/link';
import { notFound } from 'next/navigation';
import EnterForm from '@/components/EnterForm';
import SplitPage from '@/components/SplitPage';
import { getTournament } from '@/lib/data';
import { inEntry, longDate } from '@/lib/text';
import { requirePlayer } from '@/lib/viewer';

export const metadata = { title: 'Enter' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ c?: string }> }) {
  const player = await requirePlayer();
  const { id } = await params;
  const bundle = await getTournament(id);
  if (!bundle) notFound();
  const wanted = (await searchParams).c;
  const open = bundle.categories.filter((c) =>
    c.status === 'draft' && (c.gender === 'mixed' || c.gender === player.gender) && !bundle.entries.some((e) => e.categoryId === c.id && inEntry(e, player)));
  return (
    <SplitPage wide image="feather" title={bundle.tournament.name}>
      <div className="w-full max-w-[580px]">
        <p className="mb-5 text-[17px] font-medium">{longDate(bundle.tournament.date)}</p>
        {open.length ? <EnterForm tournamentId={id} categories={open} player={player} first={open.find((c) => c.id === wanted)?.id ?? open[0].id} /> : (
          <><h2 className="text-[clamp(36px,4.4vw,56px)]">Nothing left to enter.</h2><p className="soft mb-8 mt-5 text-[18px]">You’re already in, or the draws are out.</p><Link href={`/tournaments/${id}`} className="btn btn-main">See the tournament</Link></>
        )}
      </div>
    </SplitPage>
  );
}
