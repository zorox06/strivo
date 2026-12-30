import Image from 'next/image';
import { initials } from '@/lib/text';

/** A player's photo, or their initials until they add one. */
export default function Avatar({ player, size = 40, className = '' }: { player: { name: string; avatar_url: string | null }; size?: number; className?: string }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.36) };
  return player.avatar_url ? (
    <Image src={player.avatar_url} alt="" width={size * 2} height={size * 2} style={style} className={`flex-none rounded-full object-cover ${className}`} />
  ) : (
    <span aria-hidden="true" style={style} className={`inline-flex flex-none items-center justify-center rounded-full bg-[var(--fill)] font-semibold leading-none tracking-[-.01em] ${className}`}>
      {initials(player.name)}
    </span>
  );
}

export function Pair({ players, size = 40 }: { players: { id: string; name: string; avatar_url: string | null }[]; size?: number }) {
  return (
    <span className="flex flex-none">
      {players.map((p, i) => <Avatar key={p.id} player={p} size={size} className={i ? '-ml-3 ring-2 ring-[var(--ring,var(--color-feather))]' : ''} />)}
    </span>
  );
}
