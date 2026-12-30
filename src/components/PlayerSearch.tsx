'use client';

import { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar';
import { searchPlayers } from '@/app/actions/tournament';
import type { Player } from '@/lib/types';

/** Finds a player by name or username as you type. */
export default function PlayerSearch({ label, value, onChoose, allow, exclude = [] }: { label: string; value: Player | null; onChoose: (p: Player | null) => void; allow?: (p: Player) => boolean; exclude?: string[] }) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ for: string; players: Player[] } | null>(null);
  const latest = useRef('');
  const clean = query.trim();

  useEffect(() => {
    latest.current = clean;
    if (clean.length < 2) return;
    const timer = setTimeout(async () => {
      const players = await searchPlayers(clean).catch(() => []);
      if (latest.current === clean) setFound({ for: clean, players });
    }, 220);
    return () => clearTimeout(timer);
  }, [clean]);

  if (value) {
    return (
      <div>
        <p className="soft text-[15px]">{label}</p>
        <div className="rule mt-2 flex min-h-[68px] items-center gap-3">
          <Avatar player={value} /><span className="min-w-0 flex-1 truncate font-medium">{value.name}<span className="soft figures block text-[15px] font-normal">{value.rating}, {value.level}</span></span>
          <button type="button" onClick={() => { onChoose(null); setQuery(''); }} className="min-h-11 font-semibold">Change</button>
        </div>
      </div>
    );
  }
  const players = clean.length >= 2 ? (found?.players ?? []).filter((p) => !exclude.includes(p.id)) : [];
  return (
    <div>
      <label className="field">{label}<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or username" autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
      <div aria-live="polite" className="mt-3">
        {players.map((p) => {
          const ok = !allow || allow(p);
          return (
            <div key={p.id} className="rule flex min-h-[66px] items-center gap-3">
              <Avatar player={p} /><span className="min-w-0 flex-1 truncate font-medium">{p.name}<span className="soft figures block truncate text-[15px] font-normal">@{p.username}, {p.rating}</span></span>
              {ok ? <button type="button" onClick={() => onChoose(p)} className="btn btn-quiet btn-small">Choose</button> : <span className="soft text-[15px]">Can’t enter</span>}
            </div>
          );
        })}
        {clean.length >= 2 && found?.for === clean && !players.length && <p className="soft text-[15px]">No player matches that. They need a Strivo account first.</p>}
      </div>
    </div>
  );
}
