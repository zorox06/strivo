import Image from 'next/image';
import Link from 'next/link';
import DrawCard from '@/components/DrawCard';
import Refresh from '@/components/Refresh';
import Shell from '@/components/Shell';
import { getTournaments, type TournamentCard } from '@/lib/data';
import { capital, count, dayOf, longDate, monthOf } from '@/lib/text';
import { requirePlayer } from '@/lib/viewer';

export const metadata = { title: 'Tournaments' };

const list = (card: TournamentCard) => {
  const names = card.categories.map((c) => c.name.toLowerCase());
  return capital(names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? ''));
};

function Rows({ title, cards }: { title: string; cards: TournamentCard[] }) {
  if (!cards.length) return null;
  return (
    <section className="mb-14">
      <h2 className="mb-6 text-[34px]">{title}</h2>
      {cards.map((card) => {
        const { tournament: t, entered, live } = card;
        const open = t.status !== 'completed' && card.categories.some((c) => c.status === 'draft');
        return (
          <div key={t.id} className="rule grid min-h-[116px] grid-cols-[76px_minmax(0,1fr)_auto] items-center gap-4 py-4 md:grid-cols-[92px_minmax(0,1fr)_auto]">
            <p className="figures text-[36px] font-medium leading-none tracking-[-.05em]">{dayOf(t.date)}<span className="soft mt-1 block text-[14px] font-normal tracking-normal">{monthOf(t.date)}</span></p>
            <Link href={`/tournaments/${t.id}`} className="min-w-0"><span className="block text-[21px] font-medium leading-tight tracking-[-.025em] md:text-[26px]">{t.name}</span><span className={`mt-1 block text-[15px] ${live ? 'live' : 'soft'}`}>{live ? `${capital(count(live))} ${live === 1 ? 'court' : 'courts'} in play` : list(card)}</span></Link>
            {card.board ? null : entered.length ? <span className="font-medium text-court">{t.status === 'completed' ? 'Played' : 'Entered'}</span> : open ? <Link href={`/tournaments/${t.id}/enter`} className="btn btn-main btn-small">Enter</Link> : null}
          </div>
        );
      })}
    </section>
  );
}

export default async function Page() {
  const player = await requirePlayer();
  const cards = await getTournaments(player.id);
  const running = cards.filter((c) => c.tournament.status === 'in_progress');
  const next = cards.filter((c) => c.tournament.status === 'draft').reverse();
  const played = cards.filter((c) => c.tournament.status === 'completed');
  const star = running.sort((a, b) => b.live - a.live)[0] ?? next[0] ?? played[0];
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const start = player.is_admin && <Link href="/tournaments/new" className="btn btn-main">Start a tournament</Link>;
  return (
    <Shell tone="light" active="tournaments" player={player}>
      {star?.live > 0 && <Refresh every={8000} />}
      <div className="mx-auto max-w-[1440px] gap-14 px-6 pb-16 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:pr-14">
        <h1 className="mb-5 text-[36px] lg:sr-only">Tournaments</h1>
        {star?.board ? <div className="-mx-3 self-start lg:sticky lg:top-6 lg:mx-0"><DrawCard card={{ ...star, board: star.board }} today={today} />{player.is_admin && <Link href={`/manage/${star.tournament.id}`} className="btn btn-main mt-3 w-full">Manage</Link>}</div> : star ? (
          <Link href={`/tournaments/${star.tournament.id}`} className="tone-dark relative isolate -mx-3 flex h-[380px] flex-col justify-between overflow-hidden rounded-[36px] p-6 lg:sticky lg:top-6 lg:mx-0 lg:h-[calc(100dvh-112px)] lg:max-h-[800px] lg:p-10">
            <Image src="/img/field.jpg" alt="" fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="settle -z-10 object-cover object-[33%_45%]" />
            <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-night/90 via-transparent to-transparent" />
            <span className={`font-medium ${star.live ? 'live' : ''}`}>{star.live ? `${capital(count(star.live))} ${star.live === 1 ? 'court' : 'courts'} in play` : star.tournament.status === 'draft' ? 'Open for entries' : star.tournament.status === 'completed' ? 'Finished' : 'Under way'}</span>
            <span><span className="block text-[clamp(44px,6.6vw,96px)] font-medium leading-[.95] tracking-[-.045em]">{star.tournament.name}</span><span className="mt-4 block text-[17px]">{longDate(star.tournament.date)}. {list(star)}.</span></span>
          </Link>
        ) : (
          <div className="relative -mx-3 h-[360px] overflow-hidden rounded-[36px] lg:mx-0 lg:h-[calc(100dvh-112px)] lg:max-h-[800px]"><Image src="/img/studio.jpg" alt="" fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover object-[84%_50%]" /></div>
        )}
        <div className="pt-9 lg:pt-6">
          {start && star && <div className="mb-12">{start}</div>}
          {!star && <><h2 className="text-[clamp(38px,4.6vw,64px)]">Nothing on the calendar.</h2><p className="soft mb-8 mt-5 max-w-[420px] text-[18px]">{player.is_admin ? 'Start a tournament and it shows up here for everyone.' : 'When an organiser opens a tournament, it shows up here.'}</p>{start}</>}
          <Rows title="On now" cards={running.filter((c) => c !== star)} />
          <Rows title="Next" cards={next.filter((c) => c !== star || (!c.board && !c.entered.length))} />
          <Rows title="Played" cards={played.filter((c) => c !== star)} />
        </div>
      </div>
    </Shell>
  );
}
