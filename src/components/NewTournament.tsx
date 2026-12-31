'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createTournament } from '@/app/actions/tournament';
import { capital, count } from '@/lib/text';
import type { Format } from '@/lib/types';
import type { MatchRules } from '@/lib/match/rules';

const FORMATS: [Format, string][] = [['knockout', 'Knockout'], ['groups_knockout', 'Groups, then knockout'], ['swiss', 'Swiss']];
const NAMES = ['Singles', 'Doubles'];
interface Shape { groups: number | null; qualifiers: number; third: boolean; size: number | null }
const PLAIN: Shape = { groups: null, qualifiers: 2, third: false, size: null };

function Word({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="word">{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>;
}
const numbers = (list: number[]): [string, string][] => list.map((n) => [String(n), String(n)]);

export default function NewTournament({ today }: { today: string }) {
  const router = useRouter();
  const [rules, setRules] = useState<MatchRules>({ sets: 3, points_per_set: 21, win_by_2: true, point_cap: 30, deciding_set_points: null });
  const [formats, setFormats] = useState<Record<string, Format | null>>({ Singles: 'knockout' });
  const [shapes, setShapes] = useState<Record<string, Shape>>({});
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const set = (patch: Partial<MatchRules>) => setRules((r) => {
    const next = { ...r, ...patch };
    // A longer set needs a higher cap.
    const top = Math.max(next.points_per_set, next.deciding_set_points ?? 0);
    return next.point_cap && next.point_cap < top ? { ...next, point_cap: top === 21 ? 30 : top + 4 } : next;
  });
  const p = rules.points_per_set;
  const caps = [...new Set([p, p + 2, p + 4, 15, 17, 21, 25, 30, 35, rules.point_cap ?? 30])].filter((n) => n >= Math.max(p, rules.deciding_set_points ?? 0)).sort((a, b) => a - b);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError('');
    start(async () => {
      const result = await createTournament({
        name: String(data.get('name')), date: String(data.get('date')), courts: Number(data.get('courts')), rules,
        categories: NAMES.filter((n) => formats[n]).map((name) => ({ name, format: formats[name]!, ...(shapes[name] ?? PLAIN) })),
      });
      if (result.ok) router.push(`/manage/${result.id}`);
      else setError(result.error);
    });
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-[1440px] px-6 pb-20 pt-4 md:px-14 md:pt-10">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-20">
        <div>
          <h1 className="soft text-[17px] font-normal tracking-normal">New tournament</h1>
          <p className="mt-7 text-[clamp(38px,5.6vw,80px)] font-medium leading-[1.22] tracking-[-.045em] text-[#6E7974]">
            {rules.sets === 1 ? '' : 'Best of '}<Word label="Sets" value={String(rules.sets)} options={[['1', 'One set'], ['3', 'three'], ['5', 'five']]} onChange={(v) => set({ sets: Number(v) as MatchRules['sets'] })} /> to <Word label="Points in a set" value={String(p)} options={numbers([11, 15, 21, 25, 30])} onChange={(v) => set({ points_per_set: Number(v) })} />, win by <Word label="Win by" value={rules.win_by_2 ? '2' : '1'} options={[['2', 'two'], ['1', 'one']]} onChange={(v) => set({ win_by_2: v === '2' })} />, <Word label="Cap" value={String(rules.point_cap ?? 0)} options={[['0', 'no cap'], ...caps.map((n) => [String(n), `capped at ${n}`] as [string, string])]} onChange={(v) => set({ point_cap: Number(v) || null })} />.
            {rules.sets > 1 && <> The decider goes to <Word label="Points in the decider" value={String(rules.deciding_set_points ?? p)} options={numbers([...new Set([11, 15, 21, p])].sort((a, b) => a - b))} onChange={(v) => set({ deciding_set_points: Number(v) === p ? null : Number(v) })} />.</>}
          </p>
          <p className="soft mt-6">Tap an underlined word to change it. Each match keeps the rules it started with.</p>
        </div>
        <div className="panel grid content-start gap-5 self-start p-7">
          <label className="field">Name<input name="name" required maxLength={80} placeholder="Winter Doubles" /></label>
          <label className="field">Date<input name="date" type="date" required defaultValue={today} /></label>
          <label className="field">Courts<input name="courts" type="number" min={1} max={20} required defaultValue={2} /></label>
        </div>
      </div>
      <fieldset className="mt-20">
        <legend className="mb-9 text-[clamp(38px,5vw,72px)] font-medium leading-none tracking-[-.04em]">What are you hosting?</legend>
        {NAMES.map((name) => {
          const format = formats[name];
          const shape = shapes[name] ?? PLAIN;
          const reshape = (patch: Partial<Shape>) => setShapes((s) => ({ ...s, [name]: { ...shape, ...patch } }));
          return (
            <div key={name} className="rule grid min-h-[84px] grid-cols-[1fr_auto] items-center gap-x-5 gap-y-3 py-4 md:grid-cols-[280px_1fr_auto]">
              <span className={`text-[26px] tracking-[-.03em] ${format ? 'font-medium' : 'soft'}`}>{name}</span>
              <span className="max-md:order-3 max-md:col-span-2">
                {format && <span role="group" aria-label={`${name} format`} className="seg max-md:w-full max-md:[&>*]:px-2.5 max-md:[&>*]:text-[14px]">{FORMATS.map(([key, label]) => <button key={key} type="button" aria-pressed={format === key} onClick={() => setFormats((f) => ({ ...f, [name]: key }))}>{label}</button>)}</span>}
              </span>
              <label className="relative flex min-h-11 items-center"><input type="checkbox" aria-label={`Host ${name.toLowerCase()}`} checked={!!format} onChange={(e) => setFormats((f) => ({ ...f, [name]: e.target.checked ? 'knockout' : null }))} className="sr-only" /><span className="switch" /></label>
              {format && format !== 'swiss' && (
                <p className="order-4 col-span-full pb-3 text-[clamp(20px,2.2vw,28px)] font-medium leading-[1.6] tracking-[-.03em] text-[#6E7974] md:col-start-2 [&_.word]:border-b-2">
                  {format === 'groups_knockout' && <>
                    <Word label={`${name} groups`} value={String(shape.groups ?? 0)} options={[['0', 'As many groups as fit'], ...[2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), `${capital(count(n))} groups`] as [string, string])]} onChange={(v) => reshape({ groups: Number(v) || null })} />.{' '}
                    <Word label={`${name} places in the knockout`} value={String(shape.qualifiers)} options={[['1', 'The winner'], ['2', 'The top two'], ['3', 'The top three'], ['4', 'The top four']]} onChange={(v) => reshape({ qualifiers: Number(v) })} /> of each {shape.qualifiers === 1 ? 'goes' : 'go'} through.{' '}
                  </>}
                  <Word label={`${name} third place`} value={shape.third ? '1' : '0'} options={[['0', 'No match'], ['1', 'A match']]} onChange={(v) => reshape({ third: v === '1' })} /> for third place.
                  {format === 'groups_knockout' && shape.groups === 2 && shape.qualifiers === 4 && <>{' '}
                    <Word label={`${name} teams`} value={String(shape.size ?? 0)} options={[['0', 'Players enter themselves'], ...[4, 5, 6, 7, 8].map((n) => [String(n), `I’ll put the teams in, A1 to B${n}`] as [string, string])]} onChange={(v) => reshape({ size: Number(v) || null })} />.
                  </>}
                </p>
              )}
            </div>
          );
        })}
        <div className="rule" />
      </fieldset>
      <p className="soft mt-6 max-w-[560px]">Groups give everyone more than one match. Knockout is quickest. Swiss keeps scores close, with everyone playing every round.</p>
      {error && <p role="alert" className="problem mt-6">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-main mt-8 w-full sm:w-auto">{busy ? 'Creating…' : `Create with ${count(NAMES.filter((n) => formats[n]).length)} ${NAMES.filter((n) => formats[n]).length === 1 ? 'category' : 'categories'}`}</button>
    </form>
  );
}
