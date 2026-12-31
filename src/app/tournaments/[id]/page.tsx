import Link from 'next/link';
import { notFound } from 'next/navigation';
import Act from '@/components/Act';
import { Pair } from '@/components/Avatar';
import Draw from '@/components/Draw';
import Refresh from '@/components/Refresh';
import Shell from '@/components/Shell';
import TournamentView from '@/components/TournamentView';
import { removeEntry } from '@/app/actions/tournament';
import { isBoard } from '@/lib/board';
import { getTournament } from '@/lib/data';
import { capital, entryName, formatLine, inEntry, longDate, plural, rulesLine } from '@/lib/text';
import { getAccess, requirePlayer } from '@/lib/viewer';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: (await getTournament((await params).id))?.tournament.name ?? 'Tournament' };
}

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ c?: string }> }) {
  const player = await requirePlayer();
  const { id } = await params;
  const bundle = await getTournament(id);
  if (!bundle) notFound();
  const { tournament, categories } = bundle;
  const wanted = (await searchParams).c;
  const category = categories.find((c) => c.id === wanted) ?? categories.find((c) => bundle.entries.some((e) => e.categoryId === c.id && inEntry(e, player))) ?? categories[0];
  const entries = bundle.entries.filter((e) => e.categoryId === category?.id);
  const matches = bundle.matches.filter((m) => m.categoryId === category?.id);
  const mine = entries.find((e) => inEntry(e, player));
  const access = await getAccess(id);
  const final = category?.status === 'completed' ? matches.find((m) => m.roundName === 'Final') : null;
  const third = category?.status === 'completed' ? matches.find((m) => m.roundName === 'Third place') : null;
  const bronze = third ? (third.winnerId === third.a?.id ? third.a : third.b) : null;
  const champion = final ? (final.winnerId === final.a?.id ? final.a : final.b) : null;
  if (category && isBoard(category)) {
    return (
      <Shell tone="dark" active="tournaments" player={player}>
        {tournament.status !== 'completed' && <Refresh every={tournament.status === 'in_progress' ? 5000 : 20000} />}
        <div className="mx-auto max-w-[1560px] px-6 pb-20 md:px-10 md:pt-4">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 lg:mb-10">
            <div><h1 className="text-[clamp(40px,6vw,84px)] !font-semibold !leading-[.92] !tracking-[-.055em]">{tournament.name}</h1><p className="soft mt-2">{longDate(tournament.date)}</p></div>
            {access && <Link href={`/manage/${id}`} className="btn btn-main btn-small">Manage</Link>}
          </div>
          <TournamentView category={category} entries={entries} matches={matches} me={player.id} />
        </div>
      </Shell>
    );
  }
  return (
    <Shell tone="dark" active="tournaments" player={player}>
      {tournament.status === 'in_progress' && <Refresh every={5000} />}
      <div className="mx-auto max-w-[1440px] px-6 pb-20 pt-4 md:px-14 md:pt-12">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div>
            <h1 className="text-[clamp(42px,6.4vw,88px)] leading-[.95]">{tournament.name}</h1>
            <p className="soft mt-5 text-[17px]">{longDate(tournament.date)}. {rulesLine(tournament.rules)}</p>
          </div>
          {access && <Link href={`/manage/${id}${category ? `?c=${category.id}` : ''}`} className="btn btn-main self-start">Run it</Link>}
        </div>
        <nav aria-label="Categories" className="seg mt-9">
          {categories.map((c) => <Link key={c.id} href={`/tournaments/${id}?c=${c.id}`} scroll={false} {...(c.id === category?.id ? { 'aria-current': 'true' as const } : {})}>{c.name}</Link>)}
        </nav>
        {champion && <p className="mt-12 text-[clamp(32px,4.4vw,60px)] font-medium leading-tight tracking-[-.04em]">{entryName(champion)} {champion.players.length > 1 ? 'are' : 'is'} the champion{champion.players.length > 1 ? 's' : ''}.{bronze && <span className="soft mt-3 block text-[20px] font-normal tracking-normal">{entryName(bronze)} {bronze.players.length > 1 ? 'finish' : 'finishes'} third.</span>}</p>}
        <div className="mt-12">
          {category && matches.length > 0 ? <Draw category={category} matches={matches} entries={entries} me={player} /> : category && (
            <div className="grid gap-14 lg:grid-cols-[7fr_5fr]">
              <section aria-label="Entries">
                <h2 className="mb-6 text-[34px]">{entries.length ? `${capital(plural(entries.length, category.type === 'doubles' ? 'entry' : 'player', category.type === 'doubles' ? 'entries' : 'players'))} so far.` : 'No entries yet.'}</h2>
                {[...entries].sort((a, b) => b.rating - a.rating).map((e) => (
                  <div key={e.id} style={{ '--ring': 'var(--color-night)' } as React.CSSProperties} className={`rule flex min-h-[72px] items-center gap-4 text-[19px] ${inEntry(e, player) ? 'font-semibold' : 'font-medium'}`}>
                    <Pair players={e.players} /><span className="min-w-0 flex-1 truncate">{entryName(e)}{e.solo && <span className="soft ml-2 text-[15px] font-normal">waiting for a partner</span>}</span><span className="figures text-[22px]">{e.rating}</span>
                  </div>
                ))}
              </section>
              <aside className="rule self-start pt-6">
                {mine ? (
                  <><p className="text-[22px] font-medium tracking-[-.02em]">You’re in{mine.solo ? '. We’ll find you a partner.' : '.'}</p><p className="soft mb-6 mt-2">The draw shows up here once the organiser publishes it.</p><Act action={removeEntry.bind(null, mine.id)} confirm={`Withdraw from ${category.name.toLowerCase()}?`} className="btn btn-quiet">Withdraw</Act></>
                ) : (
                  <><p className="text-[22px] font-medium tracking-[-.02em]">Entries are open.</p><p className="soft mb-6 mt-2">{formatLine(category)} Entries close when the draw comes out.</p><Link href={`/tournaments/${id}/enter?c=${category.id}`} className="btn btn-main">Enter {category.name.toLowerCase()}</Link></>
                )}
              </aside>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
