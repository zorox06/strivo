'use client';

import { useState } from 'react';
import { MIN_DEVIATION, rateMatch, START_DEVIATION } from '@/lib/rating/engine';
import { percent, signed } from '@/lib/text';

const SCORES = [
  { label: 'Close', sets: [[21, 19], [19, 21], [21, 19]] },
  { label: 'Clear', sets: [[21, 15], [21, 16]] },
  { label: 'Crushing', sets: [[21, 7], [21, 8]] },
];

/** Try the real engine: the same function that rates every match. */
export default function RatingCalculator() {
  const [mine, setMine] = useState(500);
  const [theirs, setTheirs] = useState(560);
  const [score, setScore] = useState(1);
  const [fresh, setFresh] = useState(false);
  const run = (won: boolean) =>
    rateMatch({
      sideA: [{ id: 'me', rating: mine, deviation: fresh ? START_DEVIATION : MIN_DEVIATION }],
      sideB: [{ id: 'them', rating: theirs, deviation: MIN_DEVIATION }],
      winner: won ? 'sideA' : 'sideB',
      sets: SCORES[score].sets.map(([w, l], i) => ({ set: i + 1, side_a: won ? w : l, side_b: won ? l : w })),
    })[0];
  const win = run(true);
  const loss = run(false);
  const slider = (label: string, value: number, set: (n: number) => void) => (
    <label className="field">{label} <b className="figures float-right text-[20px] font-medium text-night">{value}</b>
      <input type="range" min={200} max={1000} step={10} value={value} onChange={(e) => set(Number(e.target.value))} className="!min-h-11 !border-0 !p-0 accent-court" />
    </label>
  );
  return (
    <div className="panel grid gap-10 p-6 md:grid-cols-2 md:p-10">
      <div className="grid content-start gap-5">
        {slider('Your rating', mine, setMine)}
        {slider('Theirs', theirs, setTheirs)}
        <div role="group" aria-label="Scoreline" className="seg w-full">{SCORES.map((s, i) => <button key={s.label} type="button" aria-pressed={score === i} onClick={() => setScore(i)} className="!px-3">{s.label}</button>)}</div>
        <label className="relative flex min-h-12 items-center justify-between gap-4 font-medium">You’re new here<input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} className="sr-only" /><span className="switch" /></label>
      </div>
      <div aria-live="polite" className="figures flex items-end justify-between gap-3 md:self-center">
        {[[percent(win.expected), 'to win'], [signed(win.delta), 'if you do'], [signed(loss.delta), 'if you don’t']].map(([value, label], i) => (
          <p key={label} className={i === 1 ? 'text-court' : ''}><span className="block text-[clamp(38px,5vw,64px)] font-medium leading-none tracking-[-.05em]">{value}</span><span className="soft mt-3 block">{label}</span></p>
        ))}
      </div>
    </div>
  );
}
