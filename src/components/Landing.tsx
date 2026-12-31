import Image from 'next/image';
import Link from 'next/link';
import Backdrop from './Backdrop';
import Brand from './Brand';
import { preview } from '@/lib/rating/engine';
import { DESCRIPTION, SITE } from '@/lib/site';
import { signed } from '@/lib/text';

const wrap = 'mx-auto w-full max-w-[1440px] px-6 md:px-14';
const title = 'text-[clamp(44px,8.6vw,124px)] leading-[.95] tracking-[-.05em]';
const facts = 'mt-auto grid gap-x-9 gap-y-5 pt-24 md:grid-cols-3';

const me = { id: 'me', rating: 616, deviation: 60 };
const EXAMPLES = [{ name: 'Kabir', rating: 697 }, { name: 'Dev', rating: 612 }, { name: 'Neel', rating: 509 }].map((o) => ({
  ...o, ...preview(me, null, [{ id: o.name, rating: o.rating, deviation: 60 }]),
}));

function Fact({ title: heading, children }: { title: string; children: React.ReactNode }) {
  return <div className="rule pt-3"><h3 className="text-base font-semibold leading-normal tracking-normal">{heading}</h3><p className="soft">{children}</p></div>;
}

const QUESTIONS: [string, string][] = [
  ['What is Strivo?', 'A web app for badminton tournaments. It takes entries, makes the draw, sends matches to courts, keeps live scores, and gives every player a rating.'],
  ['Which formats does it run?', 'Knockout, groups followed by a knockout, and Swiss, for singles and doubles. You choose the points, the number of sets and the cap.'],
  ['How do you score a badminton match on a phone?', 'Tap the side that won the rally. Strivo follows deuce, the cap and the deciding set, and everyone watching sees each point.'],
  ['Do I need a doubles partner?', 'No. Enter alone, and the organiser can pair everyone who’s waiting, strongest with newest.'],
  ['Do I need to download anything?', 'No. Strivo runs in the browser on iPhone, Android and computers. You can add it to your home screen, and it opens like an app.'],
  ['Who can start a tournament?', 'For now, only the Strivo organiser. Anyone can join, make a profile and enter. The organiser can also invite helpers to run the day.'],
];

const ABOUT = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Strivo', url: SITE, logo: `${SITE}/strivo-icon-512.png` },
    { '@type': 'WebSite', '@id': `${SITE}/#website`, name: 'Strivo', url: SITE, inLanguage: 'en-IN', publisher: { '@id': `${SITE}/#organization` } },
    { '@type': 'WebApplication', name: 'Strivo', url: SITE, description: DESCRIPTION, applicationCategory: 'SportsApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', publisher: { '@id': `${SITE}/#organization` } },
  ],
});

export default function Landing() {
  return (
    <div className="tone-dark overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ABOUT }} />
      <section className="relative isolate flex min-h-[min(100svh,900px)] flex-col">
        <Backdrop wide="hero" tall="hero-tall" position="70% 50%" tallPosition="50% 0%">
          <div className="absolute inset-0 bg-gradient-to-t from-night via-night/40 to-transparent md:hidden" />
        </Backdrop>
        <header className={`${wrap} flex h-20 items-center justify-between`}>
          <Brand />
          <nav aria-label="Main" className="flex items-center gap-7 rounded-full bg-night px-5 md:py-1.5 md:pl-7 md:pr-1.5">
            <Link href="/ratings" className="hidden leading-[2.75] md:block">Ratings</Link>
            <Link href="/sign-in" className="font-medium leading-[2.75]">Sign in</Link>
            <Link href="/sign-up" className="btn btn-main btn-small hidden md:inline-flex">Join Strivo</Link>
          </nav>
        </header>
        <div className={`${wrap} flex flex-1 flex-col justify-end pb-14 md:justify-center md:pb-24`}>
          <h1 className={`rise ${title}`}>Make every<br />rally count.</h1>
          <p className="rise mt-6 max-w-[460px] text-[19px] [animation-delay:.08s]">Strivo runs your badminton tournament, and gives every player a rating that moves with each match.</p>
          <div className="rise mt-8 flex flex-wrap gap-3 [animation-delay:.16s]">
            <Link href="/sign-up" className="btn btn-main">Join Strivo</Link>
            <Link href="/ratings" className="btn btn-quiet">How ratings work</Link>
          </div>
        </div>
      </section>

      <section className="tone-light">
        <p className={`${wrap} py-24 text-[clamp(30px,4.6vw,64px)] font-medium leading-[1.1] tracking-[-.04em] md:py-32`}>
          Entries, draws, courts and scores, run from one phone. <span className="soft">By the time the hall is swept, every player knows exactly where they stand.</span>
        </p>
      </section>

      <section className="bg-court">
        <Image src="/img/phones.jpg" alt="Strivo on three phones: the scoreboard, a live match, and a win with the new rating" width={2160} height={1470} sizes="100vw" className="mx-auto hidden w-full max-w-[1440px] md:block" />
        <Image src="/img/phone.jpg" alt="Strivo on a phone, showing a live match at 18–17" width={669} height={1411} sizes="100vw" className="mx-auto w-full max-w-[420px] md:hidden" />
      </section>

      <section className="relative isolate flex min-h-[820px] flex-col py-20 md:min-h-[1000px] md:py-28">
        <Backdrop wide="court" tall="court-tall" tallPosition="50% 100%" className="bottom-[300px] md:bottom-40"><div className="absolute inset-0 bg-gradient-to-b from-night/70 via-transparent to-night" /></Backdrop>
        <div className={`${wrap} flex flex-1 flex-col`}>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
            <h2 className={title}>One tap a rally.</h2>
            <p className="max-w-[380px] text-[19px]">Tap the side that won it. The screen is the scoreboard, large enough to read from the far baseline.</p>
          </div>
          <div className={facts}>
            <Fact title="Knows the rules">Deuce, the cap at 30 and a shorter decider are handled.</Fact>
            <Fact title="Forgives">Undo any point, as far back as the first.</Fact>
            <Fact title="Live everywhere">Every tap reaches the draw and the stands.</Fact>
          </div>
        </div>
      </section>

      <section className="tone-light relative isolate !bg-[#C9C9C6]">
        <Backdrop wide="studio" position="84% 50%" className="max-md:!top-auto max-md:h-[460px] max-md:w-full"><div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#C9C9C6] to-transparent md:hidden" /></Backdrop>
        <div className={`${wrap} pb-[480px] pt-20 md:min-h-[900px] md:py-28`}>
          <h2 className={title}>A number you<br />have to earn.</h2>
          <p className="mt-7 max-w-[460px] text-[19px] text-[#3F4845]">Everyone starts at 500. Beat someone stronger and you gain more. Lose to someone newer and it costs you.</p>
          <table className="figures mt-14 w-full max-w-[620px] text-[21px] font-medium tracking-[-.02em]">
            <caption className="sr-only">What a match is worth if you are rated 616</caption>
            <thead><tr className="text-left text-[15px] font-normal tracking-normal text-[#3F4845]"><th scope="col" className="pb-3 font-normal">If you’re rated 616</th><th scope="col" className="w-20 pb-3 text-right font-normal">Win</th><th scope="col" className="w-20 pb-3 text-right font-normal">Lose</th></tr></thead>
            <tbody>
              {EXAMPLES.map((e) => (
                <tr key={e.name} className="h-[72px] border-t border-night/15"><th scope="row" className="text-left font-medium">{e.name} <span className="font-normal text-[#3F4845]">{e.rating}</span></th><td className="text-right text-court">{signed(e.win)}</td><td className="text-right font-normal">{signed(e.loss)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="relative isolate flex min-h-[820px] flex-col py-20 md:min-h-[960px] md:py-28">
        <Backdrop wide="field" position="36% 50%"><div className="absolute inset-0 bg-gradient-to-b from-night/40 via-transparent to-night" /></Backdrop>
        <div className={`${wrap} flex flex-1 flex-col`}>
          <h2 className={`${title} md:text-right`}>Many begin.<br />One is left.</h2>
          <div className={facts}>
            <Fact title="Knockout">Seeds are placed so the strongest meet last. Top seeds get the byes.</Fact>
            <Fact title="Groups, then knockout">Balanced by rating. Everyone plays everyone, and the best of each group go through.</Fact>
            <Fact title="Swiss">You meet players on your own score, and never the same one twice.</Fact>
          </div>
        </div>
      </section>

      <section className="tone-light grid md:grid-cols-2">
        <div className="relative min-h-[340px] md:min-h-[780px]"><Image src="/img/feather.jpg" alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /></div>
        <div className="flex flex-col items-start justify-center gap-5 px-6 py-20 md:px-24">
          <h2 className="text-[clamp(40px,5vw,72px)]">Two players.<br />One rating.</h2>
          <p className="soft max-w-[460px] text-[19px]">A pair is worth the average of its two players. Win together and you both climb. A newer partner climbs a little faster.</p>
          <p className="max-w-[460px] text-[19px] font-medium">No partner? Enter alone. Strivo pairs the strongest with the newest, so every match stays close.</p>
        </div>
      </section>

      <section className="tone-light rule">
        <div className={`${wrap} grid gap-10 py-20 md:py-28 lg:grid-cols-[4fr_7fr] lg:gap-20`}>
          <h2 className="text-[clamp(40px,5vw,72px)]">Before you<br />step on court.</h2>
          <dl>{QUESTIONS.map(([q, a]) => <div key={q} className="rule py-6"><dt className="text-[22px] font-medium tracking-[-.02em]">{q}</dt><dd className="soft mt-2 max-w-[620px] text-[17px]">{a}</dd></div>)}</dl>
        </div>
      </section>

      <section className="relative isolate flex min-h-[640px] flex-col justify-end pb-16 md:min-h-[860px]">
        <Backdrop wide="strings"><div className="absolute inset-0 bg-gradient-to-t from-night via-night/20 to-transparent" /></Backdrop>
        <div className={`${wrap} flex flex-col items-start justify-between gap-8 md:flex-row md:items-end`}>
          <h2 className="text-[clamp(64px,12.6vw,182px)] leading-[.9] tracking-[-.055em]">Your serve.</h2>
          <Link href="/sign-up" className="btn btn-main">Join Strivo</Link>
        </div>
      </section>
      <footer className="rule"><div className={`${wrap} flex min-h-28 flex-wrap items-center justify-between gap-6`}><Brand /><nav aria-label="Footer" className="soft flex gap-8"><Link href="/ratings" className="leading-[2.75]">Ratings</Link><Link href="/privacy" className="leading-[2.75]">Privacy</Link><Link href="/sign-in" className="leading-[2.75]">Sign in</Link></nav></div></footer>
    </div>
  );
}
