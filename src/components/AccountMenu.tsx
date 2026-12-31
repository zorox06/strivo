'use client';

import { useClerk } from '@clerk/nextjs';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar';
import type { Player } from '@/lib/types';

const LINKS = [['/profile', 'Your profile'], ['/profile/edit', 'Edit profile'], ['/ratings', 'How ratings work'], ['/privacy', 'Privacy']];

export default function AccountMenu({ player }: { player: Player }) {
  const { signOut, openUserProfile } = useClerk();
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  // Remembering the page it opened on closes the menu whenever the page changes.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const open = openOn === path;

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpenOn(null); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpenOn(null); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside); document.removeEventListener('keydown', escape); };
  }, [open]);

  const item = 'flex min-h-12 w-full items-center rounded-xl px-3 text-left font-medium hover:bg-night/[.05]';
  return (
    <div ref={box} className="relative justify-self-end">
      <button ref={trigger} type="button" aria-label="Your account" aria-expanded={open} aria-controls="account" onClick={() => setOpenOn(open ? null : path)} className="flex min-h-11 items-center gap-1.5 rounded-full">
        <Avatar player={player} />
        <svg viewBox="0 0 12 12" aria-hidden="true" className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg>
      </button>
      {open && (
        <div id="account" className="menu panel absolute right-0 top-full z-40 mt-2 w-[270px] !rounded-[24px] p-2">
          <p className="px-3 pb-3 pt-2"><span className="block truncate text-[18px] font-semibold tracking-[-.02em]">{player.name}</span><span className="soft block truncate text-[15px]">@{player.username}</span></p>
          <div className="rule py-2">
            {LINKS.map(([href, label]) => <Link key={href} href={href} onClick={() => setOpenOn(null)} className={item}>{label}</Link>)}
            <button type="button" onClick={() => { setOpenOn(null); openUserProfile(); }} className={item}>Sign-in details</button>
          </div>
          <div className="rule pt-2"><button type="button" disabled={leaving} onClick={() => { setLeaving(true); void signOut({ redirectUrl: '/' }).catch(() => setLeaving(false)); }} className={`${item} text-out`}>{leaving ? 'Signing out…' : 'Sign out'}</button></div>
        </div>
      )}
    </div>
  );
}
