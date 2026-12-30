import Link from 'next/link';
import { groupTables, swissTable } from '@/lib/draws/plan';
import { entryName, inEntry, roundTitle } from '@/lib/text';
import type { Category, Entry, Match, Player } from '@/lib/types';

const SLOT = 116;

function Line({ entry, match, side, me, waiting }: { entry: Entry | null; match: Match; side: 'a' | 'b'; me: Player; waiting?: string }) {
  const done = match.status === 'completed' || match.status === 'bye';
  const won = done && match.winnerId === entry?.id;
  const mine = inEntry(entry, me);
  return (
    <span className={`flex h-9 items-center justify-between gap-3 text-[16px] ${!entry || (done && !won) ? 'soft' : 'font-medium'} ${mine ? '!font-semibold' : ''}`}>
      <span className="truncate">{entry ? entryName(entry) : (waiting ?? 'To be decided')}{mine && <span className="sr-only"> (you)</span>}</span>
      <span className="figures flex flex-none gap-2.5">{match.status === 'bye' ? (won ? <span className="soft text-[14px] font-normal">bye</span> : null) : match.sets.map((s) => <span key={s.set} className="w-[1.3em] text-right">{side === 'a' ? s.side_a : s.side_b}</span>)}</span>
    </span>
  );
}

function Card({ match, me, note, waitA, waitB }: { match: Match; me: Player; note?: string; waitA?: string; waitB?: string }) {
  const live = match.status === 'in_progress';
  const body = (
    <>
      <Line entry={match.a} match={match} side="a" me={me} waiting={waitA} />
      <span className="rule block" />
      {match.status === 'bye' ? <span className="soft flex h-9 items-center text-[15px]">Straight through</span> : <Line entry={match.b} match={match} side="b" me={me} waiting={waitB} />}
      <span className={`absolute left-0 top-full whitespace-nowrap text-[14px] ${live ? 'live' : 'soft'}`}>{live ? `Playing${match.court ? `, court ${match.court}` : ''}` : note}</span>
    </>
  );
  const open = match.a && match.b && match.status !== 'bye';
  return open ? <Link href={`/matches/${match.id}`} className="relative block rounded-md">{body}</Link> : <div className="relative">{body}</div>;
}

function Bracket({ matches, me }: { matches: Match[]; me: Player }) {
  const rounds = [...new Set(matches.map((m) => m.round))].sort((x, y) => x - y);
  const size = matches.filter((m) => m.round === rounds[0]).length;
  const height = size * SLOT;
  return (
    <div className="-mx-6 overflow-x-auto px-6 pb-8 md:-mx-14 md:px-14" tabIndex={0} role="region" aria-label="Bracket, scrolls sideways">
      <div className="flex w-max gap-14 lg:w-full">
        {rounds.map((round, column) => {
          const own = matches.filter((m) => m.round === round).sort((x, y) => x.slot - y.slot);
          const slot = height / own.length;
          return (
            <section key={round} className="w-[250px] lg:w-auto lg:flex-1" aria-label={roundTitle(own[0].roundName)}>
              <h3 className="soft mb-4 text-[16px] font-normal tracking-normal">{roundTitle(own[0].roundName)}</h3>
              <ol className="relative" style={{ height }}>
                {own.map((m, i) => {
                  const through = m.winnerId && inEntry(m.winnerId === m.a?.id ? m.a : m.b, me);
                  return (
                    <li key={m.id} className="absolute inset-x-0" style={{ top: slot * i + (slot - 73) / 2 }}>
                      <Card match={m} me={me} />
                      {column < rounds.length - 1 && (
                        <svg aria-hidden="true" width="56" height={slot / 2 + 2} viewBox={`0 0 56 ${slot / 2 + 2}`} className={`absolute left-full ${i % 2 ? 'bottom-[36px]' : 'top-[36px]'}`} style={{ color: through ? 'currentColor' : 'var(--rule)' }}>
                          <path d={i % 2 ? `M4 ${slot / 2 + 1}H20Q28 ${slot / 2 + 1} 28 ${slot / 2 - 7}V${Math.min(26, slot / 2 - 8)}Q28 18 36 18H52` : `M4 1H20Q28 1 28 9V${Math.max(slot / 2 - 26, 9)}Q28 ${slot / 2 - 18} 36 ${slot / 2 - 18}H52`} fill="none" stroke="currentColor" strokeWidth={through ? 2.5 : 1.5} />
                        </svg>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Table({ caption, rows, me, entries, through, points }: { caption: string; rows: { participant: { id: string; name: string }; played: number; won: number; lost: number; pointsDiff: number; points?: number }[]; me: Player; entries: Entry[]; through?: number; points?: boolean }) {
  return (
    <table className="figures w-full text-[16px]">
      <caption className="pb-4 text-left text-[26px] font-medium tracking-[-.03em]">{caption}</caption>
      <thead><tr className="soft text-[14px]"><th scope="col" className="w-9 pb-2 text-left font-normal"><span className="sr-only">Place</span></th><th scope="col" className="pb-2 text-left font-normal">Player</th><th scope="col" className="w-14 pb-2 text-right font-normal">{points ? 'Score' : 'Won'}</th><th scope="col" className="w-14 pb-2 text-right font-normal">Lost</th><th scope="col" className="w-16 pb-2 text-right font-normal">Points</th></tr></thead>
      <tbody>
        {rows.map((r, i) => {
          const mine = inEntry(entries.find((e) => e.id === r.participant.id) ?? null, me);
          return (
            <tr key={r.participant.id} className={`h-[52px] border-t border-[var(--rule)] ${mine ? 'font-semibold' : 'font-medium'} ${through && i >= through ? 'soft' : ''}`}>
              <td className="soft font-normal">{i + 1}</td><th scope="row" className="text-left font-[inherit]">{r.participant.name}</th><td className="text-right">{points ? r.points : r.won}</td><td className="text-right">{r.lost}</td><td className="text-right">{r.pointsDiff > 0 ? `+${r.pointsDiff}` : r.pointsDiff < 0 ? `−${-r.pointsDiff}` : 0}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const Grid = ({ matches, me }: { matches: Match[]; me: Player }) => (
  <div className="grid gap-x-14 gap-y-12 pb-8 sm:grid-cols-2 xl:grid-cols-3">{matches.map((m) => <Card key={m.id} match={m} me={me} />)}</div>
);

export default function Draw({ category, matches, entries, me }: { category: Category; matches: Match[]; entries: Entry[]; me: Player }) {
  const contenders = entries.map((e) => ({ id: e.id, name: entryName(e), rating: e.rating }));
  const knockout = matches.filter((m) => m.stage === 'knockout');
  const groups = matches.filter((m) => m.stage === 'group');
  const swiss = matches.filter((m) => m.stage === 'swiss');
  const swissRounds = [...new Set(swiss.map((m) => m.round))].sort((x, y) => y - x);
  return (
    <div className="space-y-20">
      {knockout.length > 0 && <Bracket matches={knockout} me={me} />}
      {groups.length > 0 && Object.entries(groupTables(contenders, matches)).map(([name, rows]) => (
        <section key={name} className="grid gap-x-20 gap-y-10 lg:grid-cols-[5fr_7fr]">
          <div><Table caption={`Group ${name}`} rows={rows} me={me} entries={entries} through={2} /><p className="soft mt-3 text-[15px]">The top two go through.</p></div>
          <Grid matches={groups.filter((m) => m.groupName === name)} me={me} />
        </section>
      ))}
      {swiss.length > 0 && (
        <section className="grid gap-x-20 gap-y-14 lg:grid-cols-[5fr_7fr]">
          <div><Table caption="Standings" rows={swissTable(contenders, matches)} me={me} entries={entries} points /><p className="soft mt-3 text-[15px]">Round {swissRounds[0]} of {category.rounds_planned}. A bye scores one.</p></div>
          <div className="space-y-14">{swissRounds.map((round) => <div key={round}><h3 className="mb-5 text-[26px]">Round {round}</h3><Grid matches={swiss.filter((m) => m.round === round)} me={me} /></div>)}</div>
        </section>
      )}
    </div>
  );
}
