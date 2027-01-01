import type { Category, Entry, Match, Player } from './types';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const count = (n: number) => WORDS[n] ?? String(n);
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
export const ordinal = (n: number) => {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${tail}`;
};
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
export const percent = (p: number) => `${Math.round(p * 100)}%`;

/** "Meera". A lone initial in front is skipped and the rest kept: "V Nivas Reddy" is "Nivas Reddy". */
export const firstName = (name: string) => {
  const [first, ...rest] = name.trim().split(/\s+/);
  return /^\p{L}\.?$/u.test(first) && rest.length ? rest.join(' ') : first;
};
export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

/** "Meera Iyer, Kabir Shah" */
export const entryName = (entry: Entry | null, fallback = 'To be decided') =>
  entry ? entry.players.map((p) => p.name).join(', ') : fallback;
/** "Meera" or "Meera and Kabir" */
export const entryShort = (entry: Entry | null, fallback = 'To be decided') =>
  entry ? entry.players.map((p) => firstName(p.name)).join(' and ') : fallback;

const day = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
export const longDate = (date: string) => day(date, { weekday: 'long', day: 'numeric', month: 'long' });
export const dayMonth = (date: string) => day(date, { day: 'numeric', month: 'long' });
export const dayOf = (date: string) => day(date, { day: 'numeric' });
export const monthOf = (date: string) => day(date, { month: 'long' });

const ROUNDS: Record<string, [string, string]> = {
  Final: ['Final', 'final'],
  Semifinals: ['Semi-finals', 'semi-final'],
  Quarterfinals: ['Quarter-finals', 'quarter-final'],
  'Third place': ['Third place', 'third-place match'],
};
export const roundTitle = (name: string) => ROUNDS[name]?.[0] ?? name;
export const roundSingle = (name: string) => ROUNDS[name]?.[1] ?? name.replace(/^Round of/, 'round of').replace(/^Round/, 'round').replace(/^Group/, 'group');

export const scoreLine = (match: Pick<Match, 'sets'>, flip = false) =>
  match.sets.filter((s) => s.side_a || s.side_b).map((s) => (flip ? `${s.side_b}–${s.side_a}` : `${s.side_a}–${s.side_b}`)).join(', ');

export function rulesLine(rules: Match['rules']): string {
  const sets = rules.sets === 1 ? 'One set' : `Best of ${count(rules.sets)}`;
  const decider = rules.sets > 1 && rules.deciding_set_points && rules.deciding_set_points !== rules.points_per_set ? ` The decider goes to ${rules.deciding_set_points}.` : '';
  return `${sets} to ${rules.points_per_set}${rules.win_by_2 ? ', win by two' : ''}${rules.point_cap ? `, capped at ${rules.point_cap}` : ''}.${decider}`;
}

export const inEntry = (entry: Entry | null, player: Pick<Player, 'id'>) => !!entry?.players.some((p) => p.id === player.id);

/** "Two groups. The top four from each go through. There’s a match for third place." */
export function formatLine(c: Pick<Category, 'format' | 'group_count' | 'qualifiers' | 'third_place'>): string {
  const third = c.third_place ? ' There’s a match for third place.' : '';
  if (c.format === 'swiss') return 'Swiss. Everyone plays every round.';
  if (c.format === 'knockout') return `Knockout.${third}`;
  return `${c.group_count ? `${capital(count(c.group_count))} groups` : 'Groups'}, then knockout. ${throughLine(c.qualifiers)}${third}`;
}
export const throughLine = (n: number) => (n === 1 ? 'The winner of each group goes through.' : `The top ${count(n)} from each group go through.`);
