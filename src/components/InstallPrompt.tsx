'use client';

import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { installWay, SNOOZE_DAYS, type InstallWay } from '@/lib/install';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
declare global {
  interface Window { strivoInstall?: InstallEvent }
}

const KEY = 'strivo-install';
const remember = (until: number) => { try { localStorage.setItem(KEY, String(until)); } catch { /* private browsing */ } };
const quiet = () => { try { return Number(localStorage.getItem(KEY)) > Date.now(); } catch { return false; } };

const icon = 'inline-block h-[1.25em] w-[1.25em] align-[-.25em]';
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const Share = () => <svg viewBox="0 0 24 24" className={icon} aria-hidden="true" {...line}><path d="M12 15V3m0 0L8 7m4-4 4 4M7 11H5v10h14V11h-2" /></svg>;
const Plus = () => <svg viewBox="0 0 24 24" className={icon} aria-hidden="true" {...line}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8m-4-4h8" /></svg>;
const Dots = () => <svg viewBox="0 0 24 24" className={icon} aria-hidden="true" fill="currentColor"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>;

const STEPS: Record<Exclude<InstallWay, 'button'>, React.ReactNode[]> = {
  iphone: [
    <>Tap Share <Share />. If you can’t see it, tap the ••• button first.</>,
    <>Scroll down and tap <Plus /> Add to Home Screen.</>,
    <>Tap Add, then open Strivo from its icon.</>,
  ],
  menu: [
    <>Tap <Dots /> your browser’s menu.</>,
    <>Tap Add to Home screen, or Install app.</>,
    <>Open Strivo from its icon.</>,
  ],
  inside: [
    <>Tap the menu in the corner of this screen.</>,
    <>Choose Open in browser.</>,
    <>Strivo will show you the rest there.</>,
  ],
};

export default function InstallPrompt() {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [way, setWay] = useState<InstallWay | null>(null);
  // Never cover a live score or a half-filled form.
  const busy = /\/(score|paper|enter|new|edit)$|^\/(onboarding|manage)/.test(path);

  useEffect(() => {
    if (busy || way || quiet()) return;
    const check = (waited: boolean) => setWay(installWay({
      agent: navigator.userAgent,
      touchPoints: navigator.maxTouchPoints,
      installed: matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
      offered: !!window.strivoInstall,
      waited,
    }));
    const offered = () => check(false);
    const first = setTimeout(offered, 600);
    // Chrome may never make the offer, so fall back to showing the steps.
    const later = setTimeout(() => check(true), 4000);
    window.addEventListener('strivo-install', offered);
    return () => { clearTimeout(first); clearTimeout(later); window.removeEventListener('strivo-install', offered); };
  }, [busy, way]);

  useEffect(() => {
    const done = () => { remember(Number.MAX_SAFE_INTEGER); dialog.current?.close(); };
    window.addEventListener('appinstalled', done);
    return () => window.removeEventListener('appinstalled', done);
  }, []);

  useEffect(() => {
    if (way && !busy && !quiet() && !dialog.current?.open) dialog.current?.showModal();
    if (busy) dialog.current?.close();
  }, [way, busy]);

  if (!way) return null;
  const later = () => { if (!quiet()) remember(Date.now() + SNOOZE_DAYS * 86_400_000); dialog.current?.close(); };
  const install = async () => {
    const offer = window.strivoInstall;
    if (!offer) return later();
    window.strivoInstall = undefined;
    await offer.prompt();
    await offer.userChoice;
    later();
  };

  return (
    <dialog ref={dialog} onCancel={later} onClick={(e) => { if (e.target === dialog.current) later(); }} aria-labelledby="install-title" className="sheet tone-light">
      <div className="p-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-4">
          <Image src="/strivo-icon-192.png" alt="" width={60} height={60} className="rounded-[14px]" />
          <h2 id="install-title" className="text-[27px]">Put Strivo on your home screen.</h2>
        </div>
        <p className="soft mt-4">Opens full screen, like an app. No store and nothing to download.</p>
        {way !== 'button' && (
          <ol className="mt-5">
            {STEPS[way].map((step, i) => <li key={i} className="rule flex gap-4 py-3.5 font-medium"><span className="soft figures font-normal">{i + 1}</span><span>{step}</span></li>)}
          </ol>
        )}
        <div className="mt-5 grid gap-2">
          {way === 'button' && <button type="button" onClick={install} className="btn btn-main">Add to home screen</button>}
          <button type="button" onClick={later} className="btn btn-quiet">{way === 'button' ? 'Not now' : 'Close'}</button>
        </div>
      </div>
    </dialog>
  );
}
