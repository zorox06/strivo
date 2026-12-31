import Link from 'next/link';
import { buildBoard, stageName } from '@/lib/board';
import { capital, count, longDate } from '@/lib/text';
import type { TournamentCard } from '@/lib/data';

/** A tournament as a card: its name, and all its teams filling in, going out, and one left. */
export default function DrawCard({ card, today }: { card: TournamentCard & { board: NonNullable<TournamentCard['board']> }; today: string }) {
  const { tournament: t } = card;
  const { category, entries, matches } = card.board;
  const board = buildBoard(category, entries, matches);
  const filled = board.places.filter((p) => p.entry).length;
  const size = category.group_size!;
  const groupTotal = board.groups.reduce((n, g) => n + g.rounds.reduce((m, r) => m + r.fixtures.length, 0), 0);
  const left = board.places.filter((p) => p.entry && !board.out.has(p.tag)).length;
  const on = board.stage === 'groups' || board.stage === 'ready' || board.stage === 'knockout';
  const status = on ? (t.date > today && !board.played ? 'Teams are set' : 'On now') : board.stage === 'finished' ? 'Finished' : filled === size * 2 ? 'Coming up' : 'Adding teams';
  const foot = board.stage === 'teams' ? (filled ? `${filled} of ${size * 2} teams in` : `${size * 2} teams, ${category.name.toLowerCase()}`)
    : board.stage === 'groups' ? (board.played ? `${board.played} of ${groupTotal} group matches played` : `${filled} teams, ${category.name.toLowerCase()}`)
      : board.stage === 'ready' ? 'Groups are done' : board.stage === 'knockout' ? `${capital(count(left))} teams left` : `${board.champion?.name} are champions`;
  return (
    <Link href={`/tournaments/${t.id}`} className="block rounded-[32px] bg-green p-[22px] text-white transition-transform duration-200 active:scale-[.99] lg:rounded-[40px] lg:p-10">
      <span className="flex justify-between gap-3 text-[16px] font-semibold lg:text-[19px]"><span>{status}</span><span className="text-right">{on && (t.date <= today || board.played) ? stageName(board) : longDate(t.date).replace(/^\w+ /, '')}</span></span>
      <span className="my-6 block text-[clamp(56px,18.5vw,76px)] font-semibold leading-[.87] tracking-[-.06em] lg:my-12 lg:text-[clamp(90px,9.4vw,144px)]">{t.name}</span>
      <span className="figures grid gap-1.5 lg:gap-2.5" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {board.places.map((p) => {
          const look = board.champion?.tag === p.tag ? 'bg-live text-night' : !p.entry ? 'ring-2 ring-inset ring-[#6FB39A]' : board.stage === 'finished' || board.out.has(p.tag) ? 'bg-[#267F60]' : p.group === 'A' ? 'bg-feather text-night' : 'bg-[#0C4733]';
          return <span key={p.tag} className={`flex h-[46px] items-center justify-center rounded-[13px] text-[18px] font-bold tracking-[-.02em] lg:h-[72px] lg:rounded-[20px] lg:text-[26px] ${look}`}>{p.tag}</span>;
        })}
      </span>
      <span className="mt-4 block text-[16px] lg:mt-7 lg:text-[19px]">{foot}</span>
    </Link>
  );
}
