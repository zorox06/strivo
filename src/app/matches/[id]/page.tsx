import Link from 'next/link';
import { notFound } from 'next/navigation';
import Act from '@/components/Act';
import Avatar from '@/components/Avatar';
import Backdrop from '@/components/Backdrop';
import BigScore from '@/components/BigScore';
import Refresh from '@/components/Refresh';
import Shell from '@/components/Shell';
import Trace from '@/components/Trace';
import { reopenResult } from '@/app/actions/match';
import { isBoard } from '@/lib/board';
import { getHistory, getMatch, getMatchChanges } from '@/lib/data';
import { capital, entryName, entryShort, inEntry, percent, roundSingle, scoreLine, signed } from '@/lib/text';
import { getAccess, requirePlayer } from '@/lib/viewer';
import type { Entry, HistoryRow } from '@/lib/types';

export const metadata = { title: 'Match' };

const NEXT: Record<string, string> = { Semifinals: 'the final', Quarterfinals: 'the semi-final', 'Round of 16': 'the quarter-final', 'Round of 32': 'the round of 16', 'Round of 64': 'the round of 32' };

function reason(change: HistoryRow, opponent: string) {
  const chance = percent(change.expected);
  const points = Math.abs(change.delta);
  const margin = change.margin >= 1.08 ? (change.won ? ' Winning well added a little.' : ' The scoreline cost a little more.') : change.margin <= 0.92 ? (change.won ? ' It was close, so it paid a little less.' : ' It was close, so it cost a little less.') : '';
  return change.won ? `A ${chance} chance against ${opponent}, so the win paid ${points}.${margin}` : `A ${chance} chance against ${opponent}, so the loss cost ${points}.${margin}`;
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requirePlayer();
  const { id } = await params;
  const found = await getMatch(id);
  if (!found || !found.match.a || !found.match.b) notFound();
  const { match, tournament, category } = found;
  const canScore = (await getAccess(tournament.id)) === 'full';
  const draw = `/tournaments/${tournament.id}?c=${category.id}`;
  const heading = `${tournament.name}, ${category.name.toLowerCase()}, ${roundSingle(match.roundName)}`;

  if (match.status !== 'completed') {
    const set = match.sets[match.sets.length - 1] ?? { side_a: 0, side_b: 0 };
    const live = match.status === 'in_progress';
    return (
      <Shell tone="dark" active="tournaments" player={viewer}>
        <Refresh every={live ? 3000 : 8000} />
        <Backdrop wide="court" tall="court-tall" position="50% 100%" tallPosition="50% 100%" className="-top-20"><div className="absolute inset-0 bg-gradient-to-b from-night via-night/60 to-night/20" /></Backdrop>
        <div className="mx-auto flex min-h-[calc(100dvh-180px)] max-w-[1440px] flex-col px-6 pb-14 pt-4 md:min-h-[calc(100dvh-80px)] md:px-14 md:pt-12">
          <p className={`font-medium ${live ? 'live' : ''}`}>{live ? `Set ${match.sets.length || 1}${match.court ? `, court ${match.court}` : ''}. ` : 'Up next. '}{heading}</p>
          <h1 className="sr-only">{entryName(match.a)} against {entryName(match.b)}</h1>
          <BigScore a={set.side_a} b={set.side_b} className="mt-8 text-[clamp(132px,25vw,380px)]" />
          <div className="mt-7 grid max-w-[900px] grid-cols-2 gap-4 text-[18px] font-medium md:text-[24px]"><p>{entryName(match.a)}</p><p>{entryName(match.b)}</p></div>
          {match.sets.length > 1 && <p className="figures soft mt-3 text-[18px]">{scoreLine({ sets: match.sets.slice(0, -1) })}</p>}
          <div className="mt-auto flex flex-wrap gap-3 pt-16">{canScore && <Link href={`/matches/${id}/score${isBoard(category) ? '?paper=1' : ''}`} className="btn btn-main">{isBoard(category) ? 'Put the score in' : 'Keep score'}</Link>}<Link href={draw} className="btn btn-quiet">See the draw</Link></div>
        </div>
      </Shell>
    );
  }

  const changes = await getMatchChanges(id);
  const flip = match.winnerId === match.b?.id;
  const [winner, loser] = (flip ? [match.b, match.a] : [match.a, match.b]) as [Entry, Entry];
  const mine = changes.find((c) => c.player_id === viewer.id);
  const won = mine?.won ?? false;
  const mySide = inEntry(match.b, viewer) ? match.b : match.a;
  const final = match.roundName === 'Final' && match.stage === 'knockout';
  const third = match.roundName === 'Third place';
  const headline = !mine
    ? `${entryShort(winner)} beat ${entryShort(loser)}.`
    : won
      ? final ? 'Champion.' : third ? 'Third place.' : match.stage === 'knockout' ? `Through to ${NEXT[match.roundName] ?? 'the next round'}.` : `You beat ${entryShort(loser)}.`
      : final ? 'Runner-up.' : `${entryShort(winner)} took it.`;
  const history = mine ? await getHistory(viewer.id) : [];
  const until = history.slice(0, history.findIndex((h) => h.id === mine?.id) + 1).slice(-14);
  return (
    <Shell tone="dark" active="tournaments" player={viewer}>
      <Backdrop wide={mine && !won ? 'line' : 'hero'} tall={mine && !won ? 'line-tall' : 'hero-tall'} position={mine && !won ? '20% 60%' : '70% 50%'} tallPosition="50% 0%" className="-top-20 max-md:!bottom-auto max-md:h-[760px]"><div className={`absolute inset-0 bg-gradient-to-t from-night from-20% ${mine && !won ? 'via-night/70 to-night/40' : 'via-night/40 to-transparent'}`} /><div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-night/70 to-transparent" /></Backdrop>
      <div className="mx-auto flex min-h-[calc(100dvh-180px)] max-w-[1440px] flex-col px-6 pb-14 pt-[270px] md:min-h-[calc(100dvh-80px)] md:px-14 md:pt-14">
        <p className="font-medium">{capital(heading)}</p>
        <h1 className="rise mt-4 max-w-[9em] text-[clamp(48px,8vw,120px)] leading-[.94]">{headline}</h1>
        <p className="figures mt-7 flex flex-wrap gap-6 text-[24px] tracking-[-.03em]">
          {match.sets.map((s) => { const mineFirst = mine ? mySide === match.b : flip; const [x, y] = mineFirst ? [s.side_b, s.side_a] : [s.side_a, s.side_b]; return <span key={s.set} className={x > y ? 'font-medium' : 'font-light opacity-80'}>{x}–{y}</span>; })}
        </p>
        <div className="mt-auto grid items-end gap-x-20 gap-y-12 pt-14 lg:grid-cols-[1fr_440px]">
          {mine ? (
            <div>
              <p className="flex items-start"><span className="big text-[clamp(110px,15vw,200px)]">{mine.rating_after}</span><span className={`figures ml-3 text-[clamp(28px,3.4vw,48px)] font-medium leading-none tracking-[-.03em] ${won ? 'text-live' : 'soft'}`}>{signed(mine.delta)}</span></p>
              <Trace values={until.length ? [until[0].rating_before, ...until.map((h) => h.rating_after)] : []} height={110} className="mt-7 max-w-[480px]" />
              <p className="mt-6 max-w-[520px] text-[17px]">{reason(mine, entryShort(mySide === match.b ? match.a : match.b!))} <Link href="/ratings" className="underline underline-offset-4">How it works</Link></p>
            </div>
          ) : <div />}
          <div>
            {[...winner.players, ...loser.players].map((p) => {
              const c = changes.find((x) => x.player_id === p.id);
              return c && <Link key={p.id} href={`/players/${p.username}`} className="rule flex min-h-[66px] items-center gap-3"><Avatar player={p} size={38} /><span className="min-w-0 flex-1 truncate font-medium">{p.name}</span><span className="figures soft">{c.rating_before}</span><span aria-hidden="true" className="soft">to</span><span className="figures text-[20px] font-medium">{c.rating_after}</span><span className={`figures w-12 text-right font-medium ${c.won ? 'text-live' : 'soft'}`}>{signed(c.delta)}</span></Link>;
            })}
            <div className="rule flex flex-wrap items-start gap-3 pt-6"><Link href={draw} className="btn btn-main">See the draw</Link>{canScore && category.format !== 'swiss' ? <Link href={`/matches/${id}/score?paper=1`} className="btn btn-quiet">Fix the score</Link> : canScore ? <Act action={reopenResult.bind(null, id)} confirm="Reopen this match? Every rating goes back to what it was before." then={`/matches/${id}/score`} className="btn btn-quiet">Fix the score</Act> : <Link href="/" className="btn btn-quiet">Done</Link>}</div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
