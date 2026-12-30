import Link from 'next/link';
import Avatar from './Avatar';
import Brand from './Brand';
import type { Player } from '@/lib/types';

const LINKS = [
  { key: 'home', href: '/', label: 'Home' },
  { key: 'tournaments', href: '/tournaments', label: 'Tournaments' },
  { key: 'rankings', href: '/rankings', label: 'Rankings' },
  { key: 'you', href: '/profile', label: 'You' },
] as const;

export default function Shell({ tone, active, player, children }: {
  tone: 'dark' | 'light';
  active?: (typeof LINKS)[number]['key'];
  player: Player;
  children: React.ReactNode;
}) {
  const link = (key: string) => (key === active ? { 'aria-current': 'page' as const } : {});
  return (
    <div className={`tone-${tone} relative isolate flex min-h-dvh flex-col`}>
      <a href="#main" className="btn btn-main btn-small absolute left-4 top-3 z-50 -translate-y-24 focus:translate-y-0">Skip to content</a>
      <header className="relative z-20 mx-auto grid h-20 w-full max-w-[1440px] grid-cols-[1fr_auto] items-center px-6 md:grid-cols-[1fr_auto_1fr] md:px-14">
        <span><Brand /></span>
        <nav aria-label="Main" className="hidden gap-9 md:flex">
          {LINKS.map((l) => (
            <Link key={l.key} href={l.href} {...link(l.key)} className={`leading-[2.75] ${l.key === active ? 'font-semibold' : 'soft hover:text-inherit'}`}>{l.label}</Link>
          ))}
        </nav>
        <Link href="/profile" aria-label="Your profile" className="flex min-h-11 items-center justify-self-end"><Avatar player={player} /></Link>
      </header>
      <main id="main" className="relative flex-1 pb-24 md:pb-0">{children}</main>
      <nav aria-label="Main" className={`tone-${tone} rule fixed inset-x-0 bottom-0 z-30 flex justify-between px-6 pb-[max(10px,env(safe-area-inset-bottom))] pt-1 md:hidden`}>
        {LINKS.map((l) => (
          <Link key={l.key} href={l.href} {...link(l.key)} className={`flex min-h-12 items-center px-0.5 text-[15px] ${l.key === active ? 'font-semibold' : 'soft'}`}>{l.label}</Link>
        ))}
      </nav>
    </div>
  );
}
