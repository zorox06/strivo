'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Keeps a live page current while someone is looking at it. */
export default function Refresh({ every }: { every: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') router.refresh(); };
    const timer = setInterval(tick, every);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [router, every]);
  return null;
}
