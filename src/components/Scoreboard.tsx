'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { saveRallies, saveResult } from '@/app/actions/match';
import { callFor, replay, type Side } from '@/lib/match/log';
import { getTargetPointsForSet } from '@/lib/match/rules';
import { entryName, entryShort, plural } from '@/lib/text';
import type { Match } from '@/lib/types';

const weight = (x: number, y: number) => (x > y ? 600 : x === y ? 420 : 250);

export default function Scoreboard({ match, back }: { match: Match; back: string }) {
  const router = useRouter();
  const [log, setLog] = useState(match.log);
  const [saved, setSaved] = useState<'yes' | 'waiting' | 'failed'>('yes');
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const rules = match.rules;
  const state = useMemo(() => replay(rules, log), [rules, log]);
  const { side_a: a, side_b: b, set } = state.current;
  const names = { a: entryName(match.a), b: entryName(match.b) };

  // Save the newest score, one request at a time, and keep trying until it lands.
  const wanted = useRef(match.log);
  const sending = useRef(false);
  const alive = useRef(true);
  const closing = useRef(false);
  const push = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    let sent: string | null = null;
    while (alive.current && !closing.current && sent !== wanted.current) {
      const next: string = wanted.current;
      const result = await saveRallies(match.id, next).catch(() => null);
      if (result?.ok) { sent = next; if (wanted.current === next) setSaved('yes'); }
      else {
        setSaved('failed');
        if (result) { setError(result.error); break; }
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
    sending.current = false;
  }, [match.id]);

  const change = useCallback((next: string) => {
    wanted.current = next;
    setLog(next);
    setError('');
    setSaved((s) => (s === 'failed' ? s : 'waiting'));
    void push();
  }, [push]);
  const point = useCallback((side: Side) => { if (!state.finished && !busy) change(state.log + side); }, [state, busy, change]);
  const undo = useCallback(() => { if (state.log && !busy) change(state.log.slice(0, -1)); }, [state.log, busy, change]);

  useEffect(() => {
    alive.current = true;
    let lock: { release: () => Promise<void> } | undefined;
    const wake = () => { if (document.visibilityState === 'visible') void navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {}); };
    wake();
    document.addEventListener('visibilitychange', wake);
    return () => { alive.current = false; document.removeEventListener('visibilitychange', wake); void lock?.release().catch(() => {}); };
  }, []);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'a') point('a');
      else if (key === 'l') point('b');
      else if (key === 'z') undo();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [point, undo]);

  const dialog = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (state.finished) dialog.current?.focus(); }, [state.finished]);

  const finish = () => start(async () => {
    setError('');
    closing.current = true;
    const result = await saveResult(match.id, { log: state.log }).catch(() => ({ ok: false as const, error: 'No connection. Your score is safe here. Try again.' }));
    if (!result.ok) { closing.current = false; setError(result.error); return; }
    router.replace(`/matches/${match.id}`);
  });

  const rallies = state.rallies[state.rallies.length - 1];
  const server = state.log[state.log.length - 1];
  const spread = Math.max(44, rallies.length + 3);
  let lead = 0;
  const path = [[0, 0], ...[...rallies].map((side, i) => [(i + 1) / spread, (lead += side === 'a' ? 1 : -1)])];
  const end = path[path.length - 1];
  const done = state.sets.slice(0, -1).map((s) => `${s.side_a}–${s.side_b}`).join('   ');
  const won = state.winner === 'sideA' ? match.a : match.b;
  const under = (side: Side) => {
    const sets = state.setsWon[side] ? plural(state.setsWon[side], 'set') : '';
    const text = server === side ? (sets ? `serving, ${sets}` : 'serving') : sets;
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  const half = 'relative flex items-center justify-center overflow-hidden text-left outline-offset-[-10px] select-none';
  const number = 'figures leading-[.8] tracking-[-.065em] transition-[font-weight] duration-300 text-[min(68vw,33dvh)] md:text-[min(37vw,66dvh)]';

  return (
    <main className="fixed inset-0 bg-night text-feather">
      <h1 className="sr-only">{names.a} against {names.b}</h1>
      <div className="grid h-full grid-rows-2 md:grid-cols-2 md:grid-rows-1" inert={state.finished}>
        <button type="button" onClick={() => point('a')} aria-label={`Point to ${names.a}, now ${a}`} className={`${half} order-2 bg-feather text-night md:order-1`}>
          <span className={`${number} max-md:mt-10`} style={{ fontWeight: weight(a, b) }}>{a}</span>
          <span className="absolute left-6 top-7 right-6 text-[17px] font-medium leading-snug md:bottom-14 md:left-14 md:top-auto md:text-[28px] md:tracking-[-.025em]">{names.a}<span className="block text-[15px] font-normal text-quiet md:text-[18px] md:tracking-normal">{under('a')}</span></span>
          <span className="figures absolute inset-x-6 bottom-[max(28px,env(safe-area-inset-bottom))] flex justify-between whitespace-pre text-[15px] font-medium md:hidden"><span>{done}</span><span className="font-normal text-quiet">First to {getTargetPointsForSet(rules, set)}</span></span>
        </button>
        <button type="button" onClick={() => point('b')} aria-label={`Point to ${names.b}, now ${b}`} className={`${half} order-1 bg-night text-feather md:order-2`}>
          <span className={`${number} max-md:mt-4`} style={{ fontWeight: weight(b, a) }}>{b}</span>
          <span className="absolute bottom-7 left-6 right-6 text-[17px] font-medium leading-snug md:bottom-14 md:left-auto md:right-14 md:text-right md:text-[28px] md:tracking-[-.025em]">{names.b}<span className="block text-[15px] font-normal text-mist md:text-[18px] md:tracking-normal">{under('b')}</span></span>
        </button>
      </div>

      <svg aria-hidden="true" viewBox="0 0 390 80" preserveAspectRatio="none" className="pointer-events-none absolute left-0 top-1/2 h-20 w-full -translate-y-1/2 md:hidden">
        <polyline points={path.map(([x, y]) => `${x * 390},${40 + Math.max(-7, Math.min(7, y)) * 5}`).join(' ')} fill="none" stroke="#2F9C78" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 200 900" className="pointer-events-none absolute left-1/2 top-0 hidden h-full -translate-x-1/2 md:block">
        <polyline points={path.map(([x, y]) => `${100 - Math.max(-8, Math.min(8, y)) * 11},${x * 860}`).join(' ')} fill="none" stroke="#2F9C78" strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx={100 - Math.max(-8, Math.min(8, end[1])) * 11} cy={end[0] * 860} r="7" fill="#2F9C78" />
      </svg>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-6 pt-[max(12px,env(safe-area-inset-top))] md:px-14 md:pt-6">
        <div className="flex items-center gap-8 md:text-night"><Link href={back} className="pointer-events-auto flex min-h-11 items-center">Close</Link><span className="figures hidden whitespace-pre font-medium md:inline">{done}</span></div>
        <b aria-live="polite" className="font-semibold md:absolute md:left-1/2 md:-translate-x-[calc(100%+72px)] md:text-night">{callFor(rules, state)}</b>
        <div className="flex items-center gap-7">
          {[['A', entryShort(match.a)], ['L', entryShort(match.b)]].map(([key, label]) => <span key={key} className="hidden items-center gap-2.5 xl:flex"><kbd className="inline-flex size-[30px] items-center justify-center rounded-lg border border-current/60 font-sans">{key}</kbd>{label}</span>)}
          <button type="button" onClick={undo} disabled={!state.log} className="pointer-events-auto flex min-h-11 items-center gap-2.5 disabled:opacity-40"><kbd className="hidden size-[30px] items-center justify-center rounded-lg border border-current/60 font-sans xl:inline-flex">Z</kbd>Undo</button>
        </div>
      </div>
      {(saved === 'failed' || (error && !state.finished)) && <p role="status" className="absolute left-1/2 top-16 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#FFB4A3] px-5 py-2 text-[15px] font-medium text-night">{error || 'No connection. Keep scoring, it will catch up.'}</p>}

      {state.finished && (
        <div className="absolute inset-0 flex items-end justify-center bg-night/60 p-2 md:p-6">
          <section role="dialog" aria-modal="true" aria-labelledby="winner" className="tone-light rise w-full max-w-[600px] rounded-[36px] p-6 pt-8">
            <h2 id="winner" className="text-[40px]">{entryShort(won)} {won && won.players.length > 1 ? 'win' : 'wins'}.</h2>
            <p className="figures mt-6 flex flex-wrap justify-between gap-x-5 text-[clamp(28px,8vw,40px)] tracking-[-.05em]">{state.sets.map((s) => <span key={s.set} className={(s.side_a > s.side_b) === (state.winner === 'sideA') ? 'font-medium' : 'soft font-light'}>{s.side_a}–{s.side_b}</span>)}</p>
            <p className="soft mt-5">Saving settles {match.a!.players.length > 1 ? 'all four' : 'both'} ratings{match.nextMatchId ? ` and sends ${entryShort(won)} through` : ''}.</p>
            {error && <p role="alert" className="problem mt-4">{error}</p>}
            <div className="mt-7 grid gap-2">
              <button ref={dialog} type="button" onClick={finish} disabled={busy} className="btn btn-main">{busy ? 'Saving…' : 'Save result'}</button>
              <button type="button" onClick={undo} disabled={busy} className="btn btn-quiet">Undo last point</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
