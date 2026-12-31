import Link from 'next/link';
import { redirect } from 'next/navigation';
import Backdrop from '@/components/Backdrop';
import BigScore from '@/components/BigScore';
import Landing from '@/components/Landing';
import Refresh from '@/components/Refresh';
import Shell from '@/components/Shell';
import Trace from '@/components/Trace';
import { isBoard } from '@/lib/board';
import { getHistory, getHome, getMeetings, getTournaments, type FullMatch, type TournamentCard } from '@/lib/data';
import { preview, type RatedPlayer } from '@/lib/rating/engine';
import { capital, dayMonth, entryName, entryShort, inEntry, percent, roundSingle, scoreLine, signed } from '@/lib/text';
import { getAccess, getViewer } from '@/lib/viewer';
import type { Player } from '@/lib/types';

export const metadata = { alternates: { canonical: '/' } };

const rated = (p: Player): RatedPlayer => ({ id: p.id, rating: p.rating, deviation: p.rating_deviation, lastPlayedAt: p.last_played_at });

function odds({ match }: FullMatch, player: Player) {
  const flip = inEntry(match.b, player);
  const [mine, theirs] = flip ? [match.b!, match.a!] : [match.a!, match.b!];
  const partner = mine.players.find((p) => p.id !== player.id);
  return { flip, mine, theirs, ...preview(rated(player), partner ? rated(partner) : null, theirs.players.map(rated), match.rules.sets === 1) };
}

const where = (m: FullMatch['match']) => (m.court ? `court ${m.court}` : 'court to be called');

function Side({ others, open }: { others: FullMatch[]; open: TournamentCard[] }) {
  return (
    <div className="text-[17px] font-medium">
      {others.map(({ match }) => {
        const set = match.sets[match.sets.length - 1];
        return (
          <Link key={match.id} href={`/matches/${match.id}`} className="rule flex min-h-[72px] items-center justify-between gap-4">
            <span>{entryShort(match.a)} v {entryShort(match.b)}<span className="live soft block text-[15px] font-normal">{capital(where(match))}, set {match.sets.length || 1}</span></span>
            <span className="figures text-[28px] tracking-[-.03em]">{set ? `${set.side_a}–${set.side_b}` : '0–0'}</span>
          </Link>
        );
      })}
      {open.map(({ tournament, entered, board }) => (
        <div key={tournament.id} className="rule flex min-h-[72px] items-center justify-between gap-4">
          <Link href={`/tournaments/${tournament.id}`}>{tournament.name}<span className="soft block text-[15px] font-normal">{dayMonth(tournament.date)}</span></Link>
          {board ? null : entered.length ? <span>Entered</span> : <Link href={`/tournaments/${tournament.id}/enter`} className="btn btn-main btn-small">Enter</Link>}
        </div>
      ))}
    </div>
  );
}

export default async function Home() {
  const viewer = await getViewer();
  if (!viewer) return <Landing />;
  if (!viewer.player) redirect('/onboarding');
  const player = viewer.player;
  const [{ current, others }, history, tournaments] = await Promise.all([getHome(player.id), getHistory(player.id, 20), getTournaments(player.id)]);
  const open = tournaments.filter((t) => t.categories.some((c) => c.status === 'draft') && t.tournament.status !== 'completed').reverse().slice(0, 3);
  const trace = history.length ? [history[0].rating_before, ...history.map((h) => h.rating_after)] : [];
  const canScore = current ? (await getAccess(current.tournament.id)) === 'full' : false;
  const wrap = 'mx-auto grid max-w-[1440px] px-6 md:px-14 lg:min-h-[calc(100dvh-80px)] lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-20';

  if (current?.match.status === 'in_progress') {
    const { flip, mine, theirs, win, loss } = odds(current, player);
    const set = current.match.sets[current.match.sets.length - 1] ?? { side_a: 0, side_b: 0 };
    const [a, b] = flip ? [set.side_b, set.side_a] : [set.side_a, set.side_b];
    return (
      <Shell tone="dark" active="home" player={player}>
        <Refresh every={4000} />
        <Backdrop wide="court" tall="court-tall" position="50% 100%" tallPosition="50% 100%" className="-top-20 max-lg:!bottom-auto max-lg:h-[820px]"><div className="absolute inset-0 bg-gradient-to-b from-night/60 via-transparent via-60% to-night lg:bg-gradient-to-r lg:from-transparent lg:via-night/30 lg:to-night/95" /><div className="absolute inset-x-0 top-0 hidden h-[55%] bg-gradient-to-b from-night from-70% to-transparent lg:block" /></Backdrop>
        <div className={wrap}>
          <div className="flex flex-col pb-10 pt-4 md:pt-12">
            <p className="live font-medium">Set {current.match.sets.length || 1}, {where(current.match)}. {current.tournament.name}, {roundSingle(current.match.roundName)}.</p>
            <BigScore a={a} b={b} className="mt-7 text-[clamp(132px,21vw,320px)]" />
            <div className="mt-6 grid max-w-[760px] grid-cols-2 gap-4 text-[18px] md:text-[22px]"><p className="font-semibold">{entryName(mine)}</p><p className="soft">{entryName(theirs)}</p></div>
            <div className="mt-[330px] md:mt-[420px] lg:mt-auto lg:pt-20">
              <Link href={canScore ? `/matches/${current.match.id}/score` : `/matches/${current.match.id}`} className="btn btn-main w-full md:w-auto">{canScore ? 'Keep score' : 'Follow the match'}</Link>
            </div>
          </div>
          <div className="pb-14 lg:pt-14">
            <p className="big text-[88px] lg:text-[128px]">{player.rating}</p>
            <p className="soft mt-5 text-[17px]">Your rating{player.matches_played > 0 && player.rating >= player.peak_rating ? ', and your best yet' : ''}</p>
            <Trace values={trace.length ? trace : [player.rating, player.rating]} height={190} next={{ win, loss }} className="my-7" />
            <Side others={others} open={open} />
          </div>
        </div>
      </Shell>
    );
  }

  if (current) {
    const { mine, theirs, chance, win, loss } = odds(current, player);
    const meetings = theirs.players.length === 1 ? await getMeetings(player.id, theirs.players[0].id) : [];
    return (
      <Shell tone="dark" active="home" player={player}>
        <Refresh every={10000} />
        <Backdrop wide="field" position="36% 50%" tallPosition="33% 40%" className="-top-20"><div className="absolute inset-0 bg-gradient-to-t from-night via-night/60 to-night/10 lg:bg-gradient-to-r lg:from-transparent lg:to-night/95" /></Backdrop>
        <div className={wrap}>
          <div className="flex min-h-[52dvh] flex-col justify-end pb-10 lg:pb-14">
            <p className="text-[17px] font-medium">{capital(roundSingle(current.match.roundName))}{isBoard(current.category) ? '' : `, ${where(current.match)}`}. {current.tournament.name}</p>
            <h1 className="rise mt-4 text-[clamp(48px,7.6vw,112px)] leading-[.95]">{entryShort(theirs)} {theirs.players.length > 1 ? 'are' : 'is'} next.</h1>
            <div className="mt-8 flex flex-wrap gap-3">
              {canScore && <Link href={`/matches/${current.match.id}/score${isBoard(current.category) ? '?paper=1' : ''}`} className="btn btn-main">{isBoard(current.category) ? 'Put the score in' : 'Start scoring'}</Link>}
              <Link href={`/tournaments/${current.tournament.id}?c=${current.category.id}`} className={`btn ${canScore ? 'btn-quiet' : 'btn-main'}`}>See the draw</Link>
            </div>
          </div>
          <div className="pb-14 lg:pt-14">
            <div className="flex justify-between gap-4 text-[18px] font-medium"><span>{entryShort(mine)} <span className="soft figures font-normal">{mine.rating}</span></span><span className="text-right">{entryShort(theirs)} <span className="soft figures font-normal">{theirs.rating}</span></span></div>
            <div aria-hidden="true" className="mt-3 flex h-2 gap-1"><span className="rounded-full bg-feather" style={{ width: percent(chance) }} /><span className="flex-1 rounded-full bg-white/25" /></div>
            <dl className="figures mt-8 grid grid-cols-3 gap-3">
              {[[percent(chance), 'to win'], [signed(win), 'if you do'], [signed(loss), 'if you don’t']].map(([v, l]) => <div key={l} className="flex flex-col-reverse"><dt className="soft mt-1">{l}</dt><dd className="text-[clamp(38px,4vw,56px)] font-medium leading-none tracking-[-.05em]">{v}</dd></div>)}
            </dl>
            {meetings.length > 0 && (
              <section className="mt-12">
                <h2 className="mb-4 text-[17px] tracking-normal">Last time you met</h2>
                {meetings.map((m) => (
                  <Link key={m.match.id} href={`/matches/${m.match.id}`} className="rule flex min-h-[72px] items-center justify-between gap-4"><span className="font-medium">{m.tournament.name}<span className="soft figures block text-[15px] font-normal">{scoreLine(m.match, inEntry(m.match.b, player))}</span></span><span className={m.won ? '' : 'soft'}>{m.won ? 'Won' : 'Lost'}</span></Link>
                ))}
              </section>
            )}
            {others.length > 0 && <div className="mt-10"><Side others={others} open={[]} /></div>}
          </div>
        </div>
      </Shell>
    );
  }

  const fresh = player.matches_played === 0;
  return (
    <Shell tone="dark" active="home" player={player}>
      {others.length > 0 && <Refresh every={6000} />}
      <Backdrop wide="tube" tall="tube-tall" position="60% 50%" tallPosition="50% 20%" className="-top-20"><div className="absolute inset-0 bg-gradient-to-t from-night via-night/70 to-transparent" /></Backdrop>
      <div className={`${wrap} items-end`}>
        <div className="flex min-h-[56dvh] flex-col justify-end pb-10 lg:pb-16">
          {fresh ? (
            <><h1 className="rise text-[clamp(56px,8.4vw,124px)] leading-[.92]">You start<br />at 500.</h1><p className="mt-6 max-w-[420px] text-[18px]">So does everyone. Your first ten matches move it fastest, by up to 50 points each.</p></>
          ) : (
            <><h1 className="sr-only">Home</h1><p className="big rise text-[clamp(150px,21vw,300px)]">{player.rating}</p><p className="mt-8 text-[18px]">{player.rating >= player.peak_rating ? 'Your rating, and your best yet.' : `Your rating. Your best is ${player.peak_rating}.`}</p><Trace values={trace} height={150} className="mt-6 max-w-[560px]" /></>
          )}
        </div>
        <div className="pb-14 lg:pb-16">
          {open.length + others.length > 0 ? <Side others={others} open={open} /> : (
            <div className="rule pt-5"><p className="text-[18px] font-medium">Nothing on the calendar yet.</p><p className="soft mt-1">{player.is_admin ? 'Start one and it shows up here for everyone.' : 'When an organiser opens a tournament, it shows up here.'}</p>{player.is_admin && <Link href="/tournaments/new" className="btn btn-main mt-6">Start a tournament</Link>}</div>
          )}
        </div>
      </div>
    </Shell>
  );
}
