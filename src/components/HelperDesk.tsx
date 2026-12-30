'use client';

import { useState } from 'react';
import Act from './Act';
import Avatar from './Avatar';
import PlayerSearch from './PlayerSearch';
import { addHelper, deleteTournament, removeHelper } from '@/app/actions/tournament';
import { firstName } from '@/lib/text';
import type { Helper } from '@/lib/data';
import type { Player } from '@/lib/types';

export default function HelperDesk({ tournamentId, helpers, canDelete }: { tournamentId: string; helpers: Helper[]; canDelete: boolean }) {
  const [player, setPlayer] = useState<Player | null>(null);
  const [level, setLevel] = useState<'entries' | 'full'>('full');
  return (
    <div>
      <PlayerSearch label="Add a helper" value={player} onChoose={setPlayer} exclude={helpers.map((h) => h.player.id)} />
      <fieldset className="mt-6">
        <legend className="sr-only">What they can do</legend>
        {([['entries', 'Entries only', 'Adds players and pairs'], ['full', 'Everything', 'Entries, the draw and scores']] as const).map(([key, title, text]) => (
          <label key={key} className="rule relative flex min-h-[72px] items-center justify-between gap-4"><span className="font-medium">{title}<span className="soft block text-[15px] font-normal">{text}</span></span><input type="radio" name="level" checked={level === key} onChange={() => setLevel(key)} className="sr-only" /><span className="dot" /></label>
        ))}
        <div className="rule" />
      </fieldset>
      <div className="mt-7"><Act key={player?.id ?? 'none'} disabled={!player} action={async () => { const r = await addHelper(tournamentId, player!.id, level); if (r.ok) setPlayer(null); return r; }}>{player ? `Give ${firstName(player.name)} access` : 'Give access'}</Act></div>
      <div className="mt-12">
        {helpers.map((h) => (
          <div key={h.id} className="rule flex min-h-[76px] items-center gap-4 py-3"><Avatar player={h.player} /><span className="min-w-0 flex-1 truncate font-medium">{h.player.name}<span className="soft block text-[15px] font-normal">{h.level === 'full' ? 'Everything' : 'Entries only'}</span></span><Act action={removeHelper.bind(null, tournamentId, h.id)} confirm={`Remove ${h.player.name}?`} className="btn btn-quiet btn-small">Remove</Act></div>
        ))}
      </div>
      {canDelete && <div className="rule mt-10 pt-6"><Act action={deleteTournament.bind(null, tournamentId)} then="/tournaments" confirm="Delete this tournament and all its entries? This can’t be undone." className="btn btn-quiet btn-small !text-out">Delete tournament</Act></div>}
    </div>
  );
}
