import Link from 'next/link';
import Brand from '@/components/Brand';
import RatingCalculator from '@/components/RatingCalculator';
import Shell from '@/components/Shell';
import { INACTIVE_DAYS, MAX_CHANGE, RANKED_AFTER } from '@/lib/rating/engine';
import { count } from '@/lib/text';
import { getViewer } from '@/lib/viewer';

export const metadata = {
  title: 'How badminton ratings work',
  description: 'How Strivo rates badminton players: who you play, the scoreline, doubles, and why a new rating moves faster. Try the calculator.',
  alternates: { canonical: '/ratings' },
};

const RULES: [string, string][] = [
  ['Who you play', 'Before each match, Strivo works out your chance of winning from both ratings. An unlikely win pays most. A win everyone expected pays little.'],
  ['How sure we are', 'A new rating is a guess, so it moves in big steps. As you play it settles, and the steps shrink. Time away makes it less certain again. Beating someone unproven counts for slightly less.'],
  ['The scoreline', 'Winning well earns up to a quarter more, and scraping through a fifth less. It’s measured against the score we expected, so a favourite gains nothing extra for a routine win.'],
  ['Doubles', 'A pair is worth its average. Each partner then moves by their own certainty, so a newer partner moves further. Doubles says a little less about each player, so it counts for 85%.'],
  ['Match length', 'One set tells us less than three, so a single-set match counts for 75%.'],
  ['The same opponent', 'Meeting the same side again within 30 days counts for less each time, down to half. Nobody climbs by beating one friend all week.'],
];

export default async function Page() {
  const viewer = await getViewer();
  const content = (
    <div className="mx-auto max-w-[1440px] px-6 pb-24 pt-6 md:px-14 md:pt-14">
      <h1 className="max-w-[9em] text-[clamp(48px,8vw,112px)] leading-[.95]">A number you have to earn.</h1>
      <p className="soft mt-7 max-w-[600px] text-[20px]">Everyone starts at 500. Every match moves it, up for a win and down for a loss, by no more than {MAX_CHANGE} points. Try it with the same maths that rates your matches.</p>
      <div className="mt-12"><RatingCalculator /></div>
      <h2 className="mt-24 text-[clamp(36px,5vw,64px)]">What moves it</h2>
      <dl className="mt-9 grid gap-x-14 md:grid-cols-2">
        {RULES.map(([title, text]) => <div key={title} className="rule py-6"><dt className="text-[22px] font-medium tracking-[-.02em]">{title}</dt><dd className="soft mt-2 max-w-[560px]">{text}</dd></div>)}
      </dl>
      <h2 className="mt-20 text-[clamp(36px,5vw,64px)]">Getting ranked</h2>
      <p className="soft mt-6 max-w-[600px] text-[20px]">You join the rankings after {count(RANKED_AFTER)} matches, so one lucky win can’t top the table. Go {INACTIVE_DAYS} days without playing and you step out until your next match. Your rating stays as it was.</p>
      {!viewer && <Link href="/sign-up" className="btn btn-main mt-10">Join Strivo</Link>}
    </div>
  );
  if (viewer?.player) return <Shell tone="light" active="rankings" player={viewer.player}>{content}</Shell>;
  return (
    <div className="tone-light min-h-dvh">
      <header className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-6 md:px-14"><Brand /><Link href="/sign-in" className="font-medium leading-[2.75]">Sign in</Link></header>
      <main>{content}</main>
    </div>
  );
}
