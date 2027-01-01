'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Act from './Act';
import Avatar, { Pair } from './Avatar';
import { paint } from './Tile';
import { publishDraw, removeEntry, setTeam } from '@/app/actions/tournament';
import type { Board, Side } from '@/lib/board';
import { capital, count, entryName, firstName } from '@/lib/text';
import type { Category, Player } from '@/lib/types';

/** Ten places, A1 to B5. Tap one, tap two players, save. */
export default function TeamDesk({ category, board, everyone, full }: { category: Category; board: Board; everyone: Player[]; full: boolean }) {
  const [editing, setEditing] = useState<Side | null>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const seats = category.type === 'doubles' ? 2 : 1;
  const filled = board.places.filter((p) => p.entry);
  const short = filled.find((p) => p.entry!.players.length < seats);
  const thin = (['A', 'B'] as const).find((g) => filled.filter((p) => p.group === g).length < category.qualifiers);
  const locked = board.stage !== 'teams';
  const empty = board.places.length - filled.length;
  const edit = (place: Side) => { setEditing(place); sheet.current?.showModal(); };
  const headline = locked ? 'The teams are set.' : !empty ? `All ${count(board.places.length)} teams are in.` : filled.length ? `${capital(count(filled.length))} in, ${count(empty)} to go.` : 'Add your teams.';
  return (
    <>
      <h1 className="text-[clamp(44px,7vw,80px)] !font-semibold !tracking-[-.055em]">{headline}</h1>
      <p className="soft mt-4 max-w-[560px] text-[18px]">{locked ? 'The tournament has started. You can change teams from the matches tab, until the first score is in.' : seats === 2 ? 'Tap a place, then tap the two players.' : 'Tap a place, then tap the player.'}</p>
      <div className="mt-8 grid gap-x-10 gap-y-9 md:grid-cols-2">
        {(['A', 'B'] as const).map((g) => (
          <section key={g}><h2 className="mb-3.5 text-[30px] !font-semibold">Group {g}</h2>
            <div className="grid gap-1.5">
              {board.places.filter((p) => p.group === g).map((p) => (
                <button key={p.tag} type="button" disabled={locked} onClick={() => edit(p)} className={`flex min-h-[72px] w-full items-center gap-3.5 rounded-[20px] pr-4 text-left ${p.entry ? 'bg-white/[.07]' : 'ring-1 ring-inset ring-white/25'}`}>
                  <span className={`flex w-[58px] flex-none items-center justify-center self-stretch rounded-[20px] text-[21px] font-bold tracking-[-.03em] ${paint(p)}`}>{p.tag}</span>
                  {p.entry ? <><span className="flex [--fill:#2C3633] [--ring:#171D1B]"><Pair players={p.entry.players} size={38} /></span><span className="min-w-0 flex-1 text-[17px] font-semibold leading-[1.2] tracking-[-.02em]">{p.entry.players.map((x) => <span key={x.id} className="block truncate">{x.name}</span>)}{p.entry.players.length < seats && <span className="block text-[15px] font-normal text-live">Needs a partner</span>}</span></> : <span className="font-semibold">Add team</span>}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      {!locked && full && (
        <div className="mt-11">
          <Act disabled={!!short || !!thin} action={publishDraw.bind(null, category.id)} then={`/manage/${category.tournament_id}?tab=courts`} confirm={empty ? `Start with ${count(filled.length)} teams? ${board.places.filter((p) => !p.entry).map((p) => p.tag).join(', ')} will be left out.` : 'Start the tournament? This makes all the group matches.'}>Start the tournament</Act>
          <p className="soft mt-3">{short ? `${short.tag} needs a second player.` : thin ? `Each group needs at least ${count(category.qualifiers)} teams.` : 'You can come back and change teams until the first score is in.'}</p>
        </div>
      )}
      <dialog ref={sheet} aria-label={editing ? `Team ${editing.tag}` : 'Team'} onClose={() => setEditing(null)} onClick={(e) => { if (e.target === e.currentTarget) sheet.current?.close(); }} className="sheet panel !max-h-[88dvh] !p-0">
        {editing && <TeamSheet key={editing.tag} place={editing} category={category} board={board} everyone={everyone} seats={seats} close={() => sheet.current?.close()} />}
      </dialog>
    </>
  );
}

function TeamSheet({ place, category, board, everyone, seats, close }: { place: Side; category: Category; board: Board; everyone: Player[]; seats: number; close: () => void }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<string[]>(place.entry?.players.map((p) => p.id) ?? []);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const taken = useMemo(() => new Map(board.places.filter((p) => p.tag !== place.tag).flatMap((p) => p.entry?.players.map((x) => [x.id, p.tag] as const) ?? [])), [board, place]);
  const clean = query.trim().toLowerCase();
  const list = everyone.filter((p) => !clean || `${p.name} ${p.username}`.toLowerCase().includes(clean)).sort((x, y) => Number(taken.has(x.id)) - Number(taken.has(y.id)));
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < seats ? [...c, id] : [...c.slice(0, seats - 1), id]));
  const finish = (work: () => Promise<{ ok: true } | { ok: false; error: string }>) => start(async () => {
    setError('');
    const result = await work();
    if (!result.ok) return setError(result.error);
    router.refresh();
    close();
  });
  const names = chosen.map((id) => firstName(everyone.find((p) => p.id === id)?.name ?? '')).filter(Boolean);
  return (
    <div className="flex max-h-[88dvh] flex-col">
      <div className="px-6 pt-6">
        <div className="flex items-center justify-between"><h2 className="text-[34px] !font-semibold">Team {place.tag}</h2><button type="button" onClick={close} className="min-h-11 font-semibold">Close</button></div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a player" aria-label="Find a player" className="box !mt-3 !rounded-full" />
      </div>
      <ul className="mt-3 min-h-[180px] flex-1 overflow-y-auto overscroll-contain px-6">
        {list.map((p) => {
          const at = taken.get(p.id);
          const on = chosen.includes(p.id);
          return (
            <li key={p.id} className="rule">
              <button type="button" disabled={!!at} aria-pressed={on} onClick={() => toggle(p.id)} className="flex min-h-[64px] w-full items-center gap-3 text-left disabled:opacity-45">
                <Avatar player={p} size={40} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="soft figures block truncate text-[15px]">@{p.username}, {p.rating}</span></span>
                {at ? <span className="text-[15px]">In {at}</span> : <span aria-hidden="true" className={`flex size-7 items-center justify-center rounded-full ${on ? 'bg-green text-white' : 'shadow-[inset_0_0_0_1.5px_#9AA19D]'}`}>{on && <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 7.5 5.5 10.5 11.5 3.5" /></svg>}</span>}
              </button>
            </li>
          );
        })}
        {!list.length && <li className="soft py-5">{clean ? 'Nobody matches that. They need a Strivo account first.' : 'Nobody has an account yet.'}</li>}
      </ul>
      <div className="rule grid gap-2 px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
        {error && <p role="alert" className="problem">{error}</p>}
        <button type="button" disabled={!chosen.length || busy} onClick={() => finish(() => setTeam(category.id, place.tag, chosen))} className="btn btn-main w-full">{busy ? 'Saving…' : names.length ? `Save ${names.join(' and ')}` : seats === 2 ? 'Choose two players' : 'Choose a player'}</button>
        {place.entry && <button type="button" disabled={busy} onClick={() => finish(() => removeEntry(place.entry!.id))} className="btn btn-quiet w-full">Remove {entryName(place.entry).replace(', ', ' and ')}</button>}
      </div>
    </div>
  );
}
