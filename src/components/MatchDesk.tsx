import Link from 'next/link';
import Act from './Act';
import KnockoutChoice from './KnockoutChoice';
import { paint } from './Tile';
import { clearDraw, clearKnockout } from '@/app/actions/tournament';
import { loserOf, scoresOf, type Board, type Fixture } from '@/lib/board';
import { capital, count } from '@/lib/text';
import type { Category } from '@/lib/types';

/** One match, as two sides. Tap it to put the score in, or to fix it. */
function MatchRow({ fixture, title }: { fixture: Fixture; title?: string }) {
  const { match } = fixture;
  const ready = match && fixture.a.entry && fixture.b.entry;
  const lost = loserOf(fixture);
  const body = (
    <>
      {title && <span className="mb-1.5 flex justify-between gap-3 text-[15px]"><span className="font-semibold">{title}</span>{match && <span className="soft">{match.rules.sets === 1 ? `One set to ${match.rules.points_per_set}` : `Best of ${match.rules.sets} to ${match.rules.points_per_set}`}</span>}</span>}
      <span className="grid grid-cols-2 gap-[3px] overflow-hidden rounded-[18px]">
        {(['a', 'b'] as const).map((k) => {
          const side = fixture[k];
          const scores = scoresOf(fixture, k);
          return (
            <span key={k} className={`flex min-h-[70px] items-center justify-between gap-2 px-3.5 py-2.5 ${paint(side, lost === side)}`}>
              <span className="min-w-0"><span className="block text-[14px] font-bold leading-tight">{side.tag}</span><span className="block text-[16px] font-semibold leading-[1.15] tracking-[-.02em]">{side.name}</span></span>
              {scores.length > 0 && <span className={`figures flex flex-none font-semibold tracking-[-.04em] ${scores.length > 1 ? 'flex-col text-[17px] leading-[1.15]' : 'text-[26px]'}`}>{scores.map((s, i) => <span key={i} className="text-right">{s}</span>)}</span>}
            </span>
          );
        })}
      </span>
    </>
  );
  return ready
    ? <Link id={`m-${match.id}`} href={`/matches/${match.id}/score?paper=1`} aria-label={`${title ? `${title}: ` : ''}${fixture.a.name} against ${fixture.b.name}. ${match.status === 'completed' ? 'Fix the score' : 'Put the score in'}`} className="block scroll-mt-24 transition-transform active:scale-[.99]">{body}</Link>
    : <div className="opacity-60">{body}</div>;
}

export default function MatchDesk({ board, category }: { board: Board; category: Category }) {
  const { stage, groups, nodes } = board;
  if (stage === 'teams') {
    return <><h1 className="text-[clamp(44px,7vw,80px)] !font-semibold !tracking-[-.055em]">Teams first.</h1><p className="soft mb-8 mt-4 text-[18px]">Put the teams in and start the tournament. The matches show up here.</p><Link href={`/manage/${category.tournament_id}?tab=entries`} className="btn btn-main">Add teams</Link></>;
  }
  const groupFixtures = groups.flatMap((g) => g.rounds.flatMap((r) => r.fixtures));
  const left = groupFixtures.filter((f) => f.match?.status !== 'completed').length;
  const knockoutLeft = nodes.filter((n) => n.match && n.match.status !== 'completed').length;
  const headline = stage === 'groups' ? `${capital(count(left))} group ${left === 1 ? 'match' : 'matches'} to go.` : stage === 'ready' ? 'Groups are done.' : stage === 'knockout' ? `${capital(count(knockoutLeft))} to go.` : `${board.champion?.name} win it.`;
  const rounds = groups[0].rounds.length >= groups[1].rounds.length ? groups[0].rounds : groups[1].rounds;
  const untouched = nodes.every((n) => !n.match || n.match.status === 'pending');
  const knockout = (['q', 's', 't', 'f'] as const).map((k) => ({ k, name: { q: 'Quarter-finals', s: 'Semi-finals', t: 'Third place', f: 'Final' }[k], own: nodes.filter((n) => n.key[0] === k).sort((x, y) => x.key.localeCompare(y.key)) }));
  return (
    <>
      <h1 className="text-[clamp(44px,7vw,80px)] !font-semibold !tracking-[-.055em]">{headline}</h1>
      <p className="soft mt-4 text-[18px]">{stage === 'finished' ? 'Every score is in. Tap a match if one needs fixing.' : stage === 'ready' ? 'Check the scores below, then make the knockout.' : 'When a match ends, tap it and put the score in.'}</p>
      {stage === 'ready' && <KnockoutChoice categoryId={category.id} />}
      {(stage === 'knockout' || stage === 'finished') && (
        <div className="mt-10 grid gap-11">
          {knockout.map(({ k, name, own }) => <section key={k}><h2 className="mb-4 text-[30px] !font-semibold">{name}</h2><div className="grid gap-5 md:grid-cols-2">{own.map((n) => <MatchRow key={n.key} fixture={n} title={n.title} />)}</div></section>)}
          {untouched && <div><p className="soft mb-3">Need to fix a group score? Take the knockout back first.</p><Act action={clearKnockout.bind(null, category.id)} confirm="Take the knockout back? The group scores stay." className="btn btn-quiet">Take the knockout back</Act></div>}
        </div>
      )}
      <div className="mt-11 grid gap-11">
        {rounds.map((_, i) => (
          <section key={i}><h2 className="mb-4 text-[30px] !font-semibold">{stage === 'knockout' || stage === 'finished' ? `Group round ${i + 1}` : `Round ${i + 1}`}</h2>
            <div className="grid gap-2.5 md:grid-cols-2">{groups.flatMap((g) => (g.rounds[i]?.fixtures ?? []).map((f) => (stage === 'knockout' || stage === 'finished' ? <Locked key={f.id} fixture={f} /> : <MatchRow key={f.id} fixture={f} />)))}</div>
          </section>
        ))}
      </div>
      {stage === 'groups' && board.played === 0 && <div className="mt-12"><p className="soft mb-3">Need to change a team? You can, until the first score is in.</p><Act action={clearDraw.bind(null, category.id)} confirm="Go back to adding teams?" className="btn btn-quiet">Change the teams</Act></div>}
    </>
  );
}

/** Group scores can't change once the knockout is out, so these just show the result. */
const Locked = ({ fixture }: { fixture: Fixture }) => (
  <Link href={`/matches/${fixture.match!.id}`} className="rule flex items-center justify-between gap-4 py-3">
    <span>{(['a', 'b'] as const).map((k) => <span key={k} className={`block ${loserOf(fixture) === fixture[k] ? 'soft' : 'font-semibold'}`}><span className="inline-block w-8 font-bold">{fixture[k].tag}</span>{fixture[k].name}</span>)}</span>
    <span className="figures text-right text-[18px]">{(['a', 'b'] as const).map((k) => <span key={k} className={`block ${loserOf(fixture) === fixture[k] ? 'soft' : 'font-semibold'}`}>{scoresOf(fixture, k).join(' ')}</span>)}</span>
  </Link>
);
