import Link from 'next/link';
import Avatar from './Avatar';
import Shell from './Shell';
import Trace from './Trace';
import { getContact, getHistory, getMatchesByIds, getRankings } from '@/lib/data';
import { RANKED_AFTER, SETTLED_DEVIATION } from '@/lib/rating/engine';
import { calculateProfileStats } from '@/lib/rating/stats';
import { capital, count, entryName, firstName, inEntry, ordinal, plural, scoreLine, signed } from '@/lib/text';
import type { Player } from '@/lib/types';

export default async function PlayerPage({ subject, viewer }: { subject: Player; viewer: Player }) {
  const own = subject.id === viewer.id;
  const [history, rankings, contact] = await Promise.all([getHistory(subject.id), getRankings(), getContact(subject.id)]);
  const played = await getMatchesByIds(history.map((h) => h.match_id));
  const results = history.flatMap((h) => {
    const found = played.find((p) => p.match.id === h.match_id);
    if (!found) return [];
    const flip = inEntry(found.match.b, subject);
    return [{ ...h, ...found, flip, sets: found.match.sets, opponent: flip ? found.match.a : found.match.b }];
  });
  const stats = calculateProfileStats(results);
  const ranked = rankings.filter((r) => r.rank !== null);
  const place = ranked.findIndex((r) => r.id === subject.id);
  const above = place > 0 ? ranked[place - 1] : null;
  const who = own ? 'You' : firstName(subject.name);

  const lines: string[] = [];
  if (!history.length) lines.push(own ? 'Everyone starts here. Your first ten matches move it fastest.' : 'Yet to play a match.');
  else {
    if (subject.rating >= subject.peak_rating) lines.push(own ? 'Your best yet.' : 'A personal best.');
    if (place >= 0) lines.push(`${capital(ordinal(ranked[place].rank!))} of ${count(ranked.length)}${above && above.rating > subject.rating ? `, ${count(above.rating - subject.rating)} behind ${above.name}` : ''}.`);
    else if (subject.matches_played < RANKED_AFTER) lines.push(`${capital(plural(RANKED_AFTER - subject.matches_played, 'more match', 'more matches'))} and ${own ? 'you’re' : 'they’re'} in the rankings.`);
    else lines.push(`${who} dropped out of the rankings after six months without a match. One match brings ${own ? 'you' : 'them'} back.`);
  }
  const strip = results.slice(-25);
  const phone = contact?.phone && (own || contact.show_phone) ? contact.phone : null;

  return (
    <Shell tone="light" active={own ? 'you' : 'rankings'} player={viewer}>
      <div className="mx-auto max-w-[1440px] px-6 pb-20 pt-4 md:px-14 md:pt-10">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 md:gap-5">
            <Avatar player={subject} size={72} />
            <div>
              <h1 className="text-[34px] md:text-[56px]">{subject.name}</h1>
              <p className="soft mt-1">@{subject.username}{subject.bio && <span className="hidden md:inline"> · {subject.bio}</span>}</p>
            </div>
          </div>
          {own && <Link href="/profile/edit" className="btn btn-quiet btn-small !gap-[.25em]">Edit<span className="hidden md:inline">profile</span></Link>}
        </div>
        {subject.bio && <p className="mt-4 md:hidden">{subject.bio}</p>}

        <div className="mt-10 items-end gap-14 md:mt-14 lg:grid lg:grid-cols-[auto_1fr]">
          <div>
            <p className="big text-[148px] md:text-[clamp(200px,20vw,300px)]" aria-label={`Rating ${subject.rating}`}>{subject.rating}</p>
            <p className="soft mt-7 max-w-[360px] text-[18px]">{lines.join(' ')}</p>
            {history.length > 0 && <p className="soft mt-1 max-w-[360px] text-[15px]">{subject.rating_deviation > SETTLED_DEVIATION ? 'Still settling, so each match moves it further.' : `Settled. Best ever ${subject.peak_rating}.`} <Link href="/ratings" className="whitespace-nowrap underline underline-offset-4">How it works</Link></p>}
          </div>
          <Trace className="mt-8 text-court" height={260} values={history.length ? [history[0].rating_before, ...history.map((h) => h.rating_after)] : []} />
        </div>

        <div className="mt-14 gap-20 lg:grid lg:grid-cols-[5fr_7fr]">
          <div>
            {strip.length > 0 && (
              <div role="img" aria-label={`Last ${strip.length} results: ${strip.filter((r) => r.won).length} won`} className="flex h-[72px] items-end gap-1">
                {strip.map((r) => <span key={r.id} className={`max-w-5 flex-1 rounded-[3px] ${r.won ? 'h-full bg-night' : 'h-1/3 bg-[#AFB2AA]'}`} />)}
              </div>
            )}
            <dl className="figures mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
              {[
                [`${stats.wins}–${stats.losses}`, 'won and lost'],
                [String(Math.abs(stats.streak)), stats.streak < 0 ? 'losses in a row' : 'wins in a row'],
                [String(stats.pointsFor), 'points for'],
                [String(stats.pointsAgainst), 'against'],
              ].map(([value, label]) => (
                <div key={label} className="flex flex-col-reverse"><dt className="soft text-[15px]">{label}</dt><dd className="text-[32px] font-medium leading-tight tracking-[-.04em]">{value}</dd></div>
              ))}
            </dl>
            {phone && !own && (
              <div className="mt-9 flex flex-wrap gap-2">
                <a href={`tel:${phone}`} className="btn btn-main btn-small">Call {firstName(subject.name)}</a>
                <a href={`https://wa.me/${phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="btn btn-quiet btn-small">WhatsApp</a>
              </div>
            )}
          </div>
          <section aria-label="Matches" className="mt-12 lg:mt-0">
            {results.length === 0 && <p className="rule soft pt-5">Matches show up here, with what each one was worth.</p>}
            {results.slice().reverse().slice(0, 30).map((r) => (
              <Link key={r.id} href={`/matches/${r.match.id}`} className="rule flex min-h-[76px] items-center justify-between gap-4 py-3 hover:bg-night/[.03]">
                <span className="min-w-0"><span className="block truncate text-[17px] font-medium">{r.won ? 'Beat' : 'Lost to'} {entryName(r.opponent, 'a past player')}</span><span className="soft figures text-[15px]">{scoreLine(r.match, r.flip)} · {r.tournament.name}</span></span>
                <span className={`figures text-[20px] font-medium ${r.won ? 'text-court' : 'soft'}`}>{signed(r.delta)}</span>
              </Link>
            ))}
          </section>
        </div>
      </div>
    </Shell>
  );
}
