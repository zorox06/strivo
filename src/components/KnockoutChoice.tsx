'use client';

import { useState } from 'react';
import Act from './Act';
import { publishDraw } from '@/app/actions/tournament';
import type { KnockoutStyle } from '@/lib/board';

const CHOICES: [KnockoutStyle, string, string][] = [
  ['all', 'Every match, best of 3 to 15', 'Quarter-finals, semi-finals, third place and the final.'],
  ['final', 'Only the final, best of 3 to 15', 'Everything before it is one set to 21.'],
];

export default function KnockoutChoice({ categoryId }: { categoryId: string }) {
  const [style, setStyle] = useState<KnockoutStyle | null>(null);
  return (
    <section className="panel mt-8 p-6 md:p-8">
      <h2 className="text-[30px] !font-semibold">How is the knockout played?</h2>
      <div role="radiogroup" aria-label="Knockout format" className="mt-5 grid gap-2.5 md:grid-cols-2">
        {CHOICES.map(([key, title, text]) => (
          <label key={key} className={`relative block rounded-[20px] p-5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${style === key ? 'bg-green text-white' : 'bg-well'}`}>
            <input type="radio" name="style" checked={style === key} onChange={() => setStyle(key)} className="sr-only" />
            <span className="block text-[19px] font-semibold leading-tight tracking-[-.025em]">{title}</span><span className="mt-1.5 block text-[15px]">{text}</span>
          </label>
        ))}
      </div>
      <p className="soft mb-5 mt-4 text-[15px]">You can still change a single match when you put its score in.</p>
      <Act key={style} action={() => publishDraw(categoryId, style ?? undefined)} disabled={!style}>Make the knockout</Act>
    </section>
  );
}
