'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { saveResult } from '@/app/actions/match';
import { evaluateSheetMatch } from '@/lib/match/scoring';
import { entryName, entryShort } from '@/lib/text';
import type { Match } from '@/lib/types';

/** Copies a finished match from a paper scoresheet. */
export default function PaperScore({ match, back }: { match: Match; back: string }) {
  const router = useRouter();
  const [scores, setScores] = useState<[string, string][]>(Array.from({ length: match.rules.sets }, () => ['', '']));
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const sets = scores.map(([a, b]) => [Number(a || 0), Number(b || 0)] as [number, number]);
  const result = evaluateSheetMatch(match.rules, sets.map(([side_a, side_b], i) => ({ set: i + 1, side_a, side_b })));
  const ready = result.isFinished && result.activeSets.every((s) => s.isFinished);
  const won = result.winner === 'sideA' ? match.a : match.b;
  const set = (row: number, side: 0 | 1, value: string) => setScores((all) => all.map((s, i) => (i === row ? (s.map((v, j) => (j === side ? value.replace(/\D/g, '').slice(0, 2) : v)) as [string, string]) : s)));
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    start(async () => {
      setError('');
      const saved = await saveResult(match.id, { sets });
      if (saved.ok) router.replace(`/matches/${match.id}`);
      else setError(saved.error);
    });
  };
  return (
    <div className="tone-light min-h-dvh px-6 py-6 md:px-14">
      <Link href={back} className="flex min-h-11 w-fit items-center">Back</Link>
      <main className="mx-auto max-w-[620px] pt-6 md:pt-14">
        <h1 className="text-[clamp(40px,6vw,64px)]">Copy the score.</h1>
        <form onSubmit={save} className="mt-9">
          <div className="grid grid-cols-[56px_1fr_1fr] items-end gap-3 pb-3 font-medium"><span /><span>{entryName(match.a)}</span><span>{entryName(match.b)}</span></div>
          {scores.map((s, i) => (
            <div key={i} className="rule grid grid-cols-[56px_1fr_1fr] items-center gap-3 py-3">
              <span className="soft">Set {i + 1}</span>
              {([0, 1] as const).map((side) => <input key={side} value={s[side]} onChange={(e) => set(i, side, e.target.value)} inputMode="numeric" aria-label={`Set ${i + 1}, ${entryName(side ? match.b : match.a)}`} className="box figures !mt-0 !min-h-[72px] text-center !text-[34px] tracking-[-.04em]" />)}
            </div>
          ))}
          <p aria-live="polite" className="mt-5 min-h-[28px] text-[20px] font-medium">{ready ? `${entryShort(won)} ${won!.players.length > 1 ? 'win' : 'wins'}.` : ''}</p>
          {error && <p role="alert" className="problem mt-2">{error}</p>}
          <button type="submit" disabled={!ready || busy} className="btn btn-main mt-4 w-full">{busy ? 'Saving…' : 'Save result'}</button>
        </form>
      </main>
    </div>
  );
}
