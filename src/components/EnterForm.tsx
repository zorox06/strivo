'use client';

import Link from 'next/link';
import { useState } from 'react';
import Act from './Act';
import PlayerSearch from './PlayerSearch';
import { addEntry } from '@/app/actions/tournament';
import { firstName } from '@/lib/text';
import type { Category, Player } from '@/lib/types';

export default function EnterForm({ tournamentId, categories, player, first }: { tournamentId: string; categories: Category[]; player: Player; first: string }) {
  const [chosen, setChosen] = useState(first);
  const [partner, setPartner] = useState<Player | null>(null);
  const category = categories.find((c) => c.id === chosen) ?? categories[0];
  const doubles = category.type === 'doubles';
  const fits = (p: Player) => (category.gender === 'mixed' ? p.gender !== player.gender : p.gender === category.gender);
  const mate = doubles && partner && fits(partner) ? partner : null;
  return (
    <div className="w-full max-w-[580px]">
      <div role="group" aria-label="Category" className="seg w-full">
        {categories.map((c) => <button key={c.id} type="button" aria-pressed={c.id === category.id} onClick={() => setChosen(c.id)}>{c.name}</button>)}
      </div>
      <h2 className="mt-10 text-[clamp(36px,4.4vw,56px)]">{doubles ? 'Who’s with you?' : 'Just you.'}</h2>
      {doubles ? (
        <div className="mt-7">
          <PlayerSearch label="Partner" value={mate} onChoose={setPartner} allow={fits} exclude={[player.id]} />
          <p className="soft mt-5">{mate ? `You’d enter as a ${Math.round((player.rating + mate.rating) / 2)} pair.` : 'No partner? Enter alone. Strong players are paired with newer ones.'}</p>
        </div>
      ) : <p className="soft mt-5 text-[18px]">You’d enter at {player.rating}. Seeds are set by rating when the draw comes out.</p>}
      <div className="mt-10 flex flex-wrap gap-3">
        <Act key={`${category.id}-${mate?.id}`} action={() => addEntry(category.id, player.id, mate?.id ?? null)} then={`/tournaments/${tournamentId}?c=${category.id}`}>{doubles ? (mate ? `Enter with ${firstName(mate.name)}` : 'Find me a partner') : `Enter ${category.name.toLowerCase()}`}</Act>
        <Link href={`/tournaments/${tournamentId}?c=${category.id}`} className="btn btn-quiet">Cancel</Link>
      </div>
    </div>
  );
}
