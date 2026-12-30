'use client';

import { useState } from 'react';
import Act from './Act';
import { Pair } from './Avatar';
import PlayerSearch from './PlayerSearch';
import { addEntry, pairEntry, pairEveryone, publishDraw, removeEntry } from '@/app/actions/tournament';
import { minimumEntries, planDraw } from '@/lib/draws/plan';
import { capital, count, entryName, firstName, roundTitle } from '@/lib/text';
import type { Category, Entry, Player } from '@/lib/types';
import type { MatchRules } from '@/lib/match/rules';

export default function EntryDesk({ category, entries, rules, canDraw }: { category: Category; entries: Entry[]; rules: MatchRules; canDraw: boolean }) {
  const doubles = category.type === 'doubles';
  const [first, setFirst] = useState<Player | null>(null);
  const [second, setSecond] = useState<Player | null>(null);
  const [pairing, setPairing] = useState<Entry | null>(null);
  const [showing, setShowing] = useState(false);
  const inGender = (p: Player) => category.gender === 'mixed' || p.gender === category.gender;
  const suits = (other: Player | null) => (p: Player) => inGender(p) && (category.gender !== 'mixed' || !other || other.gender !== p.gender);
  const taken = entries.flatMap((e) => e.players.map((p) => p.id));
  const sorted = [...entries].sort((a, b) => Number(a.solo) - Number(b.solo) || b.rating - a.rating);
  const solos = entries.filter((e) => e.solo);
  const enough = entries.length >= minimumEntries(category.format);
  const plan = showing && enough && !solos.length
    ? planDraw(category, entries.map((e) => ({ id: e.id, name: entryName(e), rating: e.rating })), rules, () => crypto.randomUUID())
    : null;
  const name = (id: string | null) => entryName(entries.find((e) => e.id === id) ?? null, 'Bye');
  const unit = doubles ? 'pair' : 'player';
  const pairs = entries.length - solos.length;
  const title = !entries.length ? 'Nobody yet.' : `${capital(count(pairs))} ${pairs === 1 ? unit : `${unit}s`}${solos.length ? `, ${count(solos.length)} solo` : ''}.`;
  const reset = () => { setFirst(null); setSecond(null); };

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-20">
      <div>
        <h2 className="text-[clamp(38px,5vw,68px)]">{title}</h2>
        <div className="mt-8">
          {sorted.map((e, i) => (
            <div key={e.id} className="rule grid min-h-[76px] grid-cols-[28px_auto_minmax(0,1fr)_auto] items-center gap-3 py-3 md:gap-4">
              <span className="soft figures">{e.solo ? '' : i + 1}</span>
              <Pair players={e.players} />
              <span className="min-w-0 text-[19px] font-medium leading-snug tracking-[-.02em]">{entryName(e)}<span className="soft figures block text-[15px] font-normal tracking-normal">{e.rating}{e.solo ? ', waiting for a partner' : ''}</span></span>
              <span className="flex flex-wrap justify-end gap-2">
                {e.solo && <button type="button" onClick={() => { setPairing(e); reset(); }} className="btn btn-main btn-small">Pair up</button>}
                <Act action={removeEntry.bind(null, e.id)} confirm={`Remove ${entryName(e)}?`} className="btn btn-quiet btn-small">Remove</Act>
              </span>
            </div>
          ))}
          {!entries.length && <p className="rule soft pt-5">Add players here, or let them enter themselves.</p>}
        </div>
        <div className="mt-10 flex flex-wrap items-start gap-3">
          {solos.length > 1 && <Act action={pairEveryone.bind(null, category.id)}>Pair everyone up</Act>}
          {canDraw && !plan && <button type="button" disabled={!enough || solos.length > 0} onClick={() => setShowing(true)} className="btn btn-main">Make the draw</button>}
        </div>
        {canDraw && (!enough || solos.length > 0) && entries.length > 0 && <p className="soft mt-4">{solos.length ? 'Everyone needs a partner before the draw.' : `This format needs at least ${count(minimumEntries(category.format))} ${unit}s.`}</p>}
        {plan && (
          <section aria-label="Draw preview" className="panel mt-8 p-7">
            <h3 className="text-[32px]">Here’s the draw.</h3>
            <p className="soft mt-3">{category.format === 'swiss' ? `Round one of ${count(plan.rounds)}.` : category.format === 'groups_knockout' ? 'Groups first. The knockout follows when they finish.' : `${capital(count(plan.rounds))} ${plan.rounds === 1 ? 'round' : 'rounds'}, seeded by rating.`}</p>
            <ol className="mt-6 grid gap-x-10 sm:grid-cols-2">
              {plan.rows.filter((r) => r.round === 1).map((r) => (
                <li key={r.id} className="rule py-3"><span className="soft block text-[14px]">{category.format === 'groups_knockout' ? r.round_name : roundTitle(r.round_name)}</span><span className="font-medium">{name(r.entry_a_id)}<span className="soft font-normal"> v </span>{name(r.entry_b_id)}</span></li>
              ))}
            </ol>
            <div className="mt-7 flex flex-wrap items-start gap-3"><Act action={publishDraw.bind(null, category.id)}>Publish the draw</Act><button type="button" onClick={() => setShowing(false)} className="btn btn-quiet">Not yet</button></div>
            <p className="soft mt-4 text-[15px]">Publishing closes entries. You can take it back until the first match starts.</p>
          </section>
        )}
      </div>

      <div className="panel self-start p-7">
        {pairing ? (
          <>
            <h2 className="mb-6 text-[32px]">A partner for {firstName(pairing.players[0].name)}</h2>
            <PlayerSearch key={pairing.id} label="Partner" value={second} onChoose={setSecond} allow={suits(pairing.players[0])} exclude={taken.filter((id) => !solos.some((s) => s.players[0].id === id && s.id !== pairing.id))} />
            <div className="mt-7 grid gap-2">
              {second && <Act key={second.id} className="btn btn-main w-full" action={async () => { const r = await pairEntry(pairing.id, second.id); if (r.ok) { setPairing(null); reset(); } return r; }}>Pair {firstName(pairing.players[0].name)} and {firstName(second.name)}</Act>}
              <button type="button" onClick={() => { setPairing(null); reset(); }} className="btn btn-quiet">Cancel</button>
            </div>
          </>
        ) : (
          <>
            <h2 className="mb-6 text-[32px]">Add a {unit}</h2>
            <PlayerSearch label={doubles ? 'First player' : 'Player'} value={first} onChoose={setFirst} allow={suits(second)} exclude={taken} />
            {doubles && first && <div className="mt-6"><PlayerSearch label="Partner" value={second} onChoose={setSecond} allow={suits(first)} exclude={[...taken, first.id]} /></div>}
            {first && (
              <div className="mt-7">
                <Act key={`${first.id}-${second?.id}`} className={`btn w-full ${doubles && !second ? 'btn-quiet' : 'btn-main'}`} action={async () => { const r = await addEntry(category.id, first.id, doubles ? (second?.id ?? null) : null); if (r.ok) reset(); return r; }}>
                  {doubles ? (second ? `Add ${firstName(first.name)} and ${firstName(second.name)}` : `Add ${firstName(first.name)} alone`) : `Add ${firstName(first.name)}`}
                </Act>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
