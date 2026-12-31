'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { paint } from './Tile';
import { correctResult, saveResult, setLength } from '@/app/actions/match';
import { evaluateMatch } from '@/lib/match/rules';
import { evaluateSheetMatch } from '@/lib/match/scoring';
import { entryName, entryShort } from '@/lib/text';
import type { Match } from '@/lib/types';

/** Puts in a finished match's score, or corrects one that's saved. */
export default function PaperScore({ match, back, then, title, canChangeLength }: { match: Match; back: string; then: string; title?: string; canChangeLength?: boolean }) {
  const router = useRouter();
  const saved = match.status === 'completed';
  const { rules } = match;
  const [scores, setScores] = useState<[string, string][]>(() => Array.from({ length: rules.sets }, (_, i) => { const s = saved ? match.sets[i] : null; return s ? [String(s.side_a), String(s.side_b)] : ['', '']; }));
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const sets = scores.map(([a, b]) => [Number(a || 0), Number(b || 0)] as [number, number]);
  const result = evaluateSheetMatch(rules, sets.map(([side_a, side_b], i) => ({ set: i + 1, side_a, side_b })));
  const ready = result.isFinished && result.activeSets.every((s) => s.isFinished);
  const won = result.winner === 'sideA' ? match.a : match.b;
  const target = rules.points_per_set;
  // Short or early finishes are allowed, but worth a second look.
  const odd = ready && !evaluateMatch(rules, sets.slice(0, result.activeSets.length).map(([side_a, side_b], i) => ({ set: i + 1, side_a, side_b }))).isFinished;
  const typed = scores.filter(([a, b]) => a && b).length;
  const enough = typed >= Math.ceil(rules.sets / 2) && scores.every(([a, b]) => !a === !b);
  const hint = `A set goes to ${target}${rules.win_by_2 ? ', two clear' : ''}.${rules.win_by_2 && rules.point_cap ? ` At ${rules.point_cap - 1}–${rules.point_cap - 1}, the next point wins.` : ''}`;
  const set = (row: number, side: 0 | 1, value: string) => setScores((all) => all.map((s, i) => (i === row ? (s.map((v, j) => (j === side ? value.replace(/\D/g, '').slice(0, 2) : v)) as [string, string]) : s)));
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    start(async () => {
      setError('');
      const done = saved ? await correctResult(match.id, sets) : await saveResult(match.id, { sets });
      if (done.ok) router.replace(then);
      else setError(done.error);
    });
  };
  const change = (length: 'one' | 'three') => start(async () => {
    setError('');
    const done = await setLength(match.id, length);
    if (!done.ok) return setError(done.error);
    setScores(Array.from({ length: length === 'one' ? 1 : 3 }, () => ['', '']));
    router.refresh();
  });
  const side = (entry: Match['a']) => ({ group: (entry?.place?.[0] ?? null) as 'A' | 'B' | null });
  return (
    <div className="tone-dark min-h-dvh px-5 pb-10 pt-4 md:px-14">
      <Link href={back} className="flex min-h-11 w-fit items-center font-semibold">Back</Link>
      <main className="mx-auto max-w-[560px] pt-4 md:pt-10">
        <h1 className="text-[clamp(38px,10vw,60px)] !font-semibold !tracking-[-.055em]">{title ?? (saved ? 'Fix the score.' : 'Copy the score.')}</h1>
        <p className="soft mt-2.5">{rules.sets === 1 ? `One set to ${target}` : `Best of ${rules.sets} to ${target}`}{saved ? '. Correcting the saved score.' : ''}</p>
        {canChangeLength && <div role="group" aria-label="Match length" className="seg mt-4 w-full">{([['one', 'One set to 21'], ['three', 'Best of 3 to 15']] as const).map(([key, label]) => <button key={key} type="button" disabled={busy} aria-pressed={(rules.sets === 1) === (key === 'one')} onClick={() => ((rules.sets === 1) === (key === 'one') ? undefined : change(key))}>{label}</button>)}</div>}
        <form onSubmit={save} className="mt-6">
          <div className="grid gap-[5px] overflow-hidden rounded-[26px]">
            {([0, 1] as const).map((k) => {
              const entry = k ? match.b : match.a;
              return (
                <div key={k} className={`p-5 ${paint(side(entry))}`}>
                  <p className="mb-3 text-[24px] font-semibold leading-tight tracking-[-.04em]">{entry?.place && <span className="mr-2.5">{entry.place}</span>}{entryShort(entry)}</p>
                  <div className="flex gap-2.5">
                    {scores.slice(0, rules.sets).map((s, i) => <input key={i} autoFocus={!saved && !k && !i} value={s[k]} onChange={(e) => set(i, k, e.target.value)} onFocus={(e) => e.target.select()} inputMode="numeric" autoComplete="off" aria-label={`Set ${i + 1}, ${entryName(entry)}`} placeholder={rules.sets > 1 ? `Set ${i + 1}` : '0'} className="figures h-[84px] w-full min-w-0 rounded-[18px] bg-white text-center text-[44px] font-semibold tracking-[-.05em] text-night shadow-[inset_0_0_0_1.5px_rgb(6_10_9/.18)] placeholder:text-[17px] placeholder:font-medium placeholder:tracking-normal placeholder:text-[#6A736F]" />)}
                  </div>
                </div>
              );
            })}
          </div>
          <p aria-live="polite" className="mt-5 min-h-[28px] text-[20px] font-semibold tracking-[-.02em]">{ready ? <>{entryShort(won)} {won!.players.length > 1 ? 'win' : 'wins'}.{odd && <span className="mt-1 block text-[16px] font-medium tracking-normal text-live">That’s an unusual score. {hint} Save it only if it really ended this way.</span>}</> : enough ? <span className="text-[17px] font-medium">That doesn’t finish the match. {hint}</span> : ''}</p>
          {error && <p role="alert" className="problem mt-2">{error}</p>}
          <button type="submit" disabled={!ready || busy} className="btn btn-main mt-3 w-full">{busy ? 'Saving…' : saved ? 'Save the correction' : 'Save score'}</button>
        </form>
      </main>
    </div>
  );
}
