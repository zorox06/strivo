'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Result } from '@/lib/types';

/** A button that runs an action, asks first when it matters, and says what went wrong. */
export default function Act({ action, children, confirm, className = 'btn btn-main', then, disabled }: {
  action: () => Promise<Result>; children: React.ReactNode; confirm?: string; className?: string; then?: string; disabled?: boolean;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const go = () => {
    setAsking(false);
    setError('');
    start(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
      else if (then) router.push(then);
      else router.refresh();
    });
  };
  if (asking) {
    return (
      <span role="group" aria-label="Confirm" className="flex flex-wrap items-center gap-2">
        <span className="basis-full text-[15px] font-medium">{confirm}</span>
        <button type="button" autoFocus onClick={go} className="btn btn-main btn-small">Yes, go ahead</button>
        <button type="button" onClick={() => setAsking(false)} className="btn btn-quiet btn-small">Cancel</button>
      </span>
    );
  }
  return (
    <span className="inline-flex flex-col items-start gap-2">
      <button type="button" disabled={busy || disabled} onClick={() => (confirm ? setAsking(true) : go())} className={className}>{busy ? 'Saving…' : children}</button>
      {error && <span role="alert" className="problem max-w-xs whitespace-normal text-[15px]">{error}</span>}
    </span>
  );
}
