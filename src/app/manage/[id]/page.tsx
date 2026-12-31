import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import Act from '@/components/Act';
import Backdrop from '@/components/Backdrop';
import BigScore from '@/components/BigScore';
import EntryDesk from '@/components/EntryDesk';
import MatchDesk from '@/components/MatchDesk';
import TeamDesk from '@/components/TeamDesk';
import HelperDesk from '@/components/HelperDesk';
import Refresh from '@/components/Refresh';
import Shell from '@/components/Shell';
import { startMatch } from '@/app/actions/match';
import { clearDraw, publishDraw } from '@/app/actions/tournament';
import { buildBoard, isBoard } from '@/lib/board';
import { getEveryone, getHelpers, getTournament, type LogRow } from '@/lib/data';
import { planNext } from '@/lib/draws/plan';
import { capital, count, entryName, roundSingle, roundTitle, scoreLine } from '@/lib/text';
import { getAccess, requirePlayer } from '@/lib/viewer';
import type { Match } from '@/lib/types';

export const metadata = { title: 'Run the day' };

const TABS = [['courts', 'Courts'], ['entries', 'Entries and draws'], ['helpers', 'Helpers']] as const;

function story({ action, details: d }: LogRow): string {
  const at = d.category ? ` ${String(d.category).toLowerCase()}` : '';
  switch (action) {
    case 'tournament_created': return 'started the tournament';
    case 'entry_added': return `entered ${d.names} in${at}`;
    case 'entry_paired': return `paired ${d.names} in${at}`;
    case 'entries_paired': return `paired up everyone waiting in${at}`;
    case 'entry_withdrawn': return `withdrew from${at}`;
    case 'entry_removed': return `removed ${d.names} from${at}`;
    case 'team_set': return `put ${d.names} in ${d.place}`;
    case 'knockout_cleared': return 'took back the knockout';
    case 'result_corrected': return `corrected a score: ${d.winner} beat ${d.loser}, ${d.score}`;
    case 'draw_published': return `published the${at} draw, ${roundSingle(String(d.round))}`;
    case 'draw_cleared': return `took back the${at} draw`;
    case 'result_saved': return `saved ${d.winner} beat ${d.loser}, ${d.score}`;
    case 'result_reopened': return `reopened ${d.names}`;
    case 'helper_added': return `gave ${d.names} ${d.level === 'full' ? 'full access' : 'access to entries'}`;
    case 'helper_removed': return `removed ${d.names} as a helper`;
    default: return action.replace(/_/g, ' ');
  }
}

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; c?: string }> }) {
  const player = await requirePlayer();
  const { id } = await params;
  const [bundle, access, query] = await Promise.all([getTournament(id), getAccess(id), searchParams]);
  if (!bundle) notFound();
  if (!access) redirect(`/tournaments/${id}`);
  const { tournament, categories, entries, matches } = bundle;
  const full = access === 'full';
  const tabs = TABS.filter(([key]) => full || key === 'entries');
  const tab = tabs.find(([key]) => key === query.tab)?.[0] ?? (full && matches.length ? 'courts' : 'entries');
  const category = categories.find((c) => c.id === query.c) ?? categories[0];
  const nav = (
    <>
      <Link href={`/tournaments/${id}${category ? `?c=${category.id}` : ''}`} className="soft inline-flex min-h-11 items-center">{tournament.name}</Link>
      <nav aria-label="Run the tournament" className="seg mb-10 mt-2">{tabs.map(([key, label]) => [key, category && isBoard(category) ? ({ courts: 'Matches', entries: 'Teams', helpers: 'Helpers' } as const)[key] : label] as const).map(([key, label]) => <Link key={key} href={`/manage/${id}?tab=${key}${category ? `&c=${category.id}` : ''}`} {...(key === tab ? { 'aria-current': 'page' as const } : {})}>{label}</Link>)}</nav>
    </>
  );
  if (category && isBoard(category) && tab !== 'helpers') {
    const board = buildBoard(category, entries.filter((e) => e.categoryId === category.id), matches.filter((m) => m.categoryId === category.id));
    return (
      <Shell tone="dark" active="tournaments" player={player}>
        <div className="mx-auto max-w-[1100px] px-6 pb-20 pt-2 md:px-14 md:pt-6">
          {nav}
          {tab === 'courts' ? <><Refresh every={8000} /><MatchDesk board={board} category={category} /></> : <TeamDesk category={category} board={board} everyone={await getEveryone()} full={full} />}
        </div>
      </Shell>
    );
  }
  const wrap = 'mx-auto max-w-[1440px] px-6 pb-20 pt-2 md:px-14 md:pt-6';

  // What each category could do next, once its current matches are all saved.
  const upcoming = categories.flatMap((c) => {
    const own = entries.filter((e) => e.categoryId === c.id).map((e) => ({ id: e.id, name: entryName(e), rating: e.rating }));
    const plan = planNext(c, own, matches.filter((m) => m.categoryId === c.id), tournament.rules, () => '');
    return plan ? [{ category: c, label: c.format === 'swiss' ? `Draw round ${plan.rows[0].round}` : 'Make the knockout' }] : [];
  });

  if (tab === 'courts') {
    const live = matches.filter((m) => m.status === 'in_progress');
    const ready = matches.filter((m) => m.status === 'pending' && m.a && m.b)
      // Third place is played before the final.
      .sort((x, y) => x.round - y.round || Number(y.roundName === 'Third place') - Number(x.roundName === 'Third place'));
    const waiting = matches.filter((m) => m.status === 'pending' && !(m.a && m.b));
    const done = matches.filter((m) => m.status === 'completed').sort((x, y) => (y.completedAt ?? '').localeCompare(x.completedAt ?? ''));
    const busyCourts = new Set(live.map((m) => m.court));
    const free = Array.from({ length: tournament.courts }, (_, i) => String(i + 1)).filter((c) => !busyCourts.has(c));
    // Nobody can play two matches at once.
    const busyPlayers = new Set(live.flatMap((m) => [m.a, m.b].flatMap((e) => e?.players.map((p) => p.id) ?? [])));
    const clash = (m: Match) => [m.a, m.b].flatMap((e) => e?.players ?? []).find((p) => busyPlayers.has(p.id));
    const label = (m: Match) => `${categories.find((c) => c.id === m.categoryId)?.name}, ${roundSingle(m.roundName)}`;
    const total = matches.filter((m) => m.status !== 'bye').length;
    const headline = !matches.length ? 'No draws yet.' : !live.length && !ready.length && !waiting.length && !upcoming.length ? 'That’s the day done.' : !ready.length && !live.length && upcoming.length ? 'Ready for the next round.' : free.length ? `${free.length === 1 || !ready.length ? `Court ${free[0]} is` : `${capital(count(free.length))} courts are`} free.` : 'Every court is busy.';
    return (
      <Shell tone="dark" active="tournaments" player={player}>
        <Refresh every={5000} />
        <Backdrop wide="court-top" className="-top-20 opacity-40"><div className="absolute inset-0 bg-gradient-to-b from-night via-night/40 to-night" /></Backdrop>
        <div className={wrap}>
          {nav}
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end"><h1 className="text-[clamp(44px,6.6vw,92px)] leading-[.95]">{headline}</h1>{total > 0 && <p className="soft text-[17px]">{capital(count(done.length))} of {total} matches played.</p>}</div>
          {upcoming.length > 0 && <div className="mt-9 flex flex-wrap gap-6">{upcoming.map((u) => <div key={u.category.id}><p className="soft mb-3">{u.category.name}</p><Act action={publishDraw.bind(null, u.category.id)}>{u.label}</Act></div>)}</div>}
          {live.length > 0 && (
            <section aria-label="On court" className="mt-11 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {live.map((m) => {
                const set = m.sets[m.sets.length - 1] ?? { side_a: 0, side_b: 0 };
                return (
                  <article key={m.id} className="rounded-[28px] bg-night/85 p-6 ring-1 ring-white/10">
                    <p className="flex justify-between gap-3"><span className="font-medium">{m.court ? `Court ${m.court}` : 'On court'}</span><span className="live soft">Set {m.sets.length || 1}</span></p>
                    <BigScore a={set.side_a} b={set.side_b} className="my-8 text-[88px]" />
                    <div className="flex items-end justify-between gap-4"><p className="min-w-0 font-medium leading-snug">{entryName(m.a)}<br />{entryName(m.b)}<span className="soft block text-[15px] font-normal">{label(m)}</span></p><Link href={`/matches/${m.id}/score`} className="btn btn-main btn-small">Score</Link></div>
                  </article>
                );
              })}
            </section>
          )}
          {ready.length > 0 && (
            <section className="mt-14"><h2 className="mb-5 text-[30px]">Ready to play</h2>
              {ready.map((m) => {
                const blocked = clash(m);
                return (
                  <div key={m.id} className="rule flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
                    <p className="text-[18px] font-medium">{entryName(m.a)}<span className="soft font-normal"> v </span>{entryName(m.b)}<span className="soft block text-[15px] font-normal">{label(m)}{blocked ? `. ${blocked.name} is still playing` : ''}</span></p>
                    <span className="flex flex-wrap items-start gap-2">
                      {free[0] && !blocked && <Act action={startMatch.bind(null, m.id, free[0])} className="btn btn-main btn-small">Send to court {free[0]}</Act>}
                      <Link href={`/matches/${m.id}/score?paper=1`} className="btn btn-quiet btn-small">Paper score</Link>
                    </span>
                  </div>
                );
              })}
            </section>
          )}
          {waiting.length > 0 && (
            <section className="mt-14"><h2 className="mb-5 text-[30px]">Waiting</h2><div className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-4">{waiting.map((m) => <p key={m.id} className="rule py-3 font-medium">{entryName(m.a ?? m.b, roundTitle(m.roundName))}<span className="soft block text-[15px] font-normal">{label(m)}</span></p>)}</div></section>
          )}
          {done.length > 0 && (
            <section className="mt-14"><h2 className="mb-5 text-[30px]">Finished</h2><div className="grid gap-x-14 md:grid-cols-2">{done.map((m) => { const flip = m.winnerId === m.b?.id; return <Link key={m.id} href={`/matches/${m.id}`} className="rule flex min-h-[68px] items-center justify-between gap-4 py-3"><span className="font-medium">{entryName(flip ? m.b : m.a)}<span className="soft font-normal"> beat </span>{entryName(flip ? m.a : m.b)}<span className="soft block text-[15px] font-normal">{label(m)}</span></span><span className="figures soft text-right">{scoreLine(m, flip)}</span></Link>; })}</div></section>
          )}
          {!matches.length && <Link href={`/manage/${id}?tab=entries`} className="btn btn-main mt-9">Add players</Link>}
        </div>
      </Shell>
    );
  }

  if (tab === 'helpers') {
    const { helpers, log } = await getHelpers(id);
    return (
      <Shell tone="light" active="tournaments" player={player}>
        <div className={wrap}>
          {nav}
          <h1 className="mb-11 text-[clamp(44px,6.6vw,92px)] leading-[.95]">Who can help run it?</h1>
          <div className="grid gap-16 lg:grid-cols-[5fr_6fr] lg:gap-24">
            <HelperDesk tournamentId={id} helpers={helpers} canDelete={!matches.some((m) => m.status === 'completed')} />
            <section><h2 className="mb-6 text-[34px]">What’s happened</h2>
              {log.map((l) => <p key={l.id} className="rule flex justify-between gap-6 py-4"><span><b className="font-semibold">{l.actor?.id === player.id ? 'You' : (l.actor?.name ?? 'A past player')}</b> <span className="soft">{story(l)}</span></span><time dateTime={l.created_at} className="soft whitespace-nowrap text-[15px]">{new Date(l.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}</time></p>)}
              <p className="rule soft pt-5">Every change to entries, draws, scores and access is kept here. It can’t be edited.</p>
            </section>
          </div>
        </div>
      </Shell>
    );
  }

  const own = matches.filter((m) => m.categoryId === category?.id);
  const started = own.some((m) => m.status === 'completed' || m.status === 'in_progress');
  return (
    <Shell tone="light" active="tournaments" player={player}>
      <div className={wrap}>
        {nav}
        <h1 className="sr-only">Entries and draws</h1>
        <nav aria-label="Categories" className="mb-9 flex gap-6 overflow-x-auto">{categories.map((c) => <Link key={c.id} href={`/manage/${id}?tab=entries&c=${c.id}`} {...(c.id === category?.id ? { 'aria-current': 'page' as const } : {})} className={`flex min-h-11 items-center whitespace-nowrap text-[18px] ${c.id === category?.id ? 'font-semibold' : 'soft'}`}>{c.name}<sup className="figures soft ml-1 text-[13px] font-normal">{entries.filter((e) => e.categoryId === c.id).length}</sup></Link>)}</nav>
        {category && !own.length && <EntryDesk key={category.id} category={category} entries={entries.filter((e) => e.categoryId === category.id)} rules={tournament.rules} canDraw={full} />}
        {category && own.length > 0 && (
          <div><h2 className="text-[clamp(38px,5vw,68px)]">The draw is out.</h2><p className="soft mt-5 max-w-[520px] text-[18px]">{category.status === 'completed' ? 'This category is finished.' : started ? 'Matches are under way, so entries are closed.' : 'Entries are closed. You can still take the draw back, until the first match starts.'}</p>
            <div className="mt-8 flex flex-wrap items-start gap-3"><Link href={`/tournaments/${id}?c=${category.id}`} className="btn btn-main">See the draw</Link>{full && !started && <Act action={clearDraw.bind(null, category.id)} confirm="Take the draw back and reopen entries?" className="btn btn-quiet">Take it back</Act>}{upcoming.filter((u) => u.category.id === category.id).map((u) => <Act key={u.category.id} action={publishDraw.bind(null, category.id)}>{u.label}</Act>)}</div></div>
        )}
      </div>
    </Shell>
  );
}
