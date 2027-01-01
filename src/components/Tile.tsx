import type { Side } from '@/lib/board';

/** Group A is white and Group B is green, everywhere. A side that lost goes dim. */
export const paint = (side: Pick<Side, 'group'>, lost = false) =>
  side.group === 'A' ? (lost ? 'bg-[#4B5350] text-feather' : 'bg-feather text-night')
    : side.group === 'B' ? (lost ? 'bg-[#123F31] text-[#E4F3EC]' : 'bg-green text-white')
      : 'bg-[#26302D] text-feather';

/** Two first names on two lines, so they stay large on a phone. */
export function Names({ name }: { name: string }) {
  const [one, two] = name.split(' and ');
  return two ? <><span className="whitespace-nowrap">{one} and</span><br />{two}</> : <>{name}</>;
}

/** The longer of a pair's two names, for sizing. */
export const longest = (name: string) => Math.max(...name.split(' and ').map((w) => w.length));

/** The same pair in a small desktop tile: cut with an ellipsis rather than wrapped, so the tile keeps its height. */
export function TileNames({ name }: { name: string }) {
  const [one, two] = name.split(' and ');
  return two ? <span title={name}><span className="block truncate">{one}<span className="sr-only"> and </span></span><span className="block truncate">{two}</span></span> : <>{name}</>;
}
