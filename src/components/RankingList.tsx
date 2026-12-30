'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import Avatar from './Avatar';
import { capital, count, firstName, plural, signed } from '@/lib/text';
import { RANKED_AFTER } from '@/lib/rating/engine';
import type { RankedPlayer } from '@/lib/data';

const FILTERS = [['all', 'Everyone'], ['boys', 'Boys'], ['girls', 'Girls']] as const;

function Form({ results }: { results: boolean[] }) {
  if (!results.length) return null;
  return (
    <span role="img" aria-label={`Last ${results.length}: ${results.map((w) => (w ? 'won' : 'lost')).join(', ')}`} className="flex h-6 items-end gap-[3px]">
      {results.map((won, i) => <span key={i} className={`w-[7px] rounded-[2px] ${won ? 'h-full bg-night' : 'h-1/3 bg-[#AFB2AA]'}`} />)}
    </span>
  );
}

function Row({ player, place, me, note }: { player: RankedPlayer; place: number | null; me: boolean; note?: string }) {
  return (
    <li id={me ? 'me' : undefined} className="rule scroll-mt-24">
      <Link href={`/players/${player.username}`} className={`figures grid min-h-[72px] grid-cols-[34px_auto_minmax(0,1fr)_auto] items-center gap-x-3 md:grid-cols-[48px_auto_minmax(0,1fr)_64px_64px_84px] md:gap-x-4 ${me ? '-mx-3 rounded-2xl bg-white px-3' : 'hover:bg-night/[.03]'}`}>
        <span className="soft text-[20px] md:text-[26px]">{place ?? '–'}</span>
        <Avatar player={player} size={44} />
        <span className="min-w-0">
          <span className={`block truncate text-[19px] tracking-[-.02em] md:text-[24px] ${me ? 'font-semibold' : 'font-medium'}`}>{player.name}{me && <span className="ml-2 text-[15px] font-medium tracking-normal text-court">You</span>}</span>
          <span className="soft block truncate text-[15px]">{note ?? `${player.matches_played} played`}{!note && <span className={`md:hidden ${player.month > 0 ? 'text-court' : ''}`}>{player.month ? ` · ${signed(player.month)} this month` : ''}</span>}</span>
        </span>
        <span className="hidden justify-self-center md:block"><Form results={player.form} /></span>
        <span className={`hidden text-right md:block ${player.month > 0 ? 'font-medium text-court' : 'soft'}`}>{player.month ? signed(player.month) : '–'}</span>
        <span className={`text-right text-[24px] tracking-[-.03em] md:text-[30px] ${me ? 'font-semibold' : 'font-medium'}`}>{player.rating}</span>
      </Link>
    </li>
  );
}

export default function RankingList({ players, meId }: { players: RankedPlayer[]; meId: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [query, setQuery] = useState('');

  const { ranked, settling, away } = useMemo(() => {
    const pool = players.filter((p) => filter === 'all' || p.gender === filter);
    // Equal ratings share a place, and the next place is skipped.
    const inOrder = pool.filter((p) => p.rank !== null);
    const placed = inOrder.map((p) => ({ player: p, place: 1 + inOrder.filter((q) => q.rating > p.rating).length }));
    const match = (p: RankedPlayer) => `${p.name} ${p.username}`.toLowerCase().includes(query.trim().toLowerCase());
    const rest = pool.filter((p) => p.rank === null && p.matches_played > 0 && match(p));
    return {
      ranked: placed.filter((r) => match(r.player)),
      settling: rest.filter((p) => p.matches_played < RANKED_AFTER),
      away: rest.filter((p) => p.matches_played >= RANKED_AFTER),
    };
  }, [players, filter, query]);

  const mine = ranked.findIndex((r) => r.player.id === meId);
  const ahead = mine > 0 ? ranked[mine - 1].player : null;
  const gap = ahead ? ahead.rating - ranked[mine].player.rating : 0;

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Show" className="seg w-full sm:w-fit">
          {FILTERS.map(([key, label]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}
        </div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a player" aria-label="Find a player" className="box !mt-0 !min-h-[50px] !rounded-full !px-5 sm:max-w-[230px]" />
      </div>
      {mine > 0 && !query && <p className="mt-6"><a href="#me" className="link">{gap ? `${capital(count(gap))} behind ${firstName(ahead!.name)}` : `Level with ${firstName(ahead!.name)}`}</a></p>}

      <div aria-hidden="true" className="soft mt-7 hidden grid-cols-[48px_auto_minmax(0,1fr)_64px_64px_84px] gap-x-4 pb-3 text-[15px] md:grid">
        <span>Place</span><span className="w-[44px]" /><span>Player</span><span className="text-center">Form</span><span className="text-right">30 days</span><span className="text-right">Rating</span>
      </div>
      {ranked.length > 0 ? (
        <ol aria-label="Rankings" className="mt-6 md:mt-0">{ranked.map((r) => <Row key={r.player.id} player={r.player} place={r.place} me={r.player.id === meId} />)}</ol>
      ) : (
        <p className="rule soft mt-6 pt-5">{query ? 'No ranked player matches that.' : `Nobody is ranked yet. Players appear after ${count(RANKED_AFTER)} matches.`}</p>
      )}

      {settling.length > 0 && (
        <section className="mt-14">
          <h2 className="text-[28px]">Still settling in</h2>
          <p className="soft mb-5 mt-2">Too few matches to place fairly. Ranked after {count(RANKED_AFTER)}.</p>
          <ul>{settling.map((p) => <Row key={p.id} player={p} place={null} me={p.id === meId} note={`${capital(plural(RANKED_AFTER - p.matches_played, 'match', 'matches'))} to go`} />)}</ul>
        </section>
      )}
      {away.length > 0 && (
        <section className="mt-14">
          <h2 className="text-[28px]">Away</h2>
          <p className="soft mb-5 mt-2">No match in six months. One match brings them back.</p>
          <ul>{away.map((p) => <Row key={p.id} player={p} place={null} me={p.id === meId} />)}</ul>
        </section>
      )}
    </div>
  );
}
