'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Pair } from './Avatar';
import { longest, Names, paint, TileNames } from './Tile';
import { buildBoard, fullName, has, journeyOf, loserOf, scoresOf, winnerOf, type Board, type Fixture, type Group, type GroupName, type Journey, type Node, type NodeKey } from '@/lib/board';
import { firstName, signed } from '@/lib/text';
import type { Category, Entry, Match } from '@/lib/types';

type Tab = 'You' | 'Teams' | 'Groups' | 'Knockout';

function Scores({ fixture, side, className = '' }: { fixture: Fixture; side: 'a' | 'b'; className?: string }) {
  const list = scoresOf(fixture, side);
  return list.length ? <span className={`figures flex flex-none ${className}`}>{list.map((n, i) => <span key={i} className="text-right">{n}</span>)}</span> : null;
}

/** The player's own match, drawn as a court: them at the far end, you at the near one. */
function CourtHero({ journey, partner }: { journey: Journey; partner?: string }) {
  const { hero, me } = journey;
  if (!hero) return null;
  const { fixture, mine, label } = hero;
  const theirs = mine === 'a' ? 'b' : 'a';
  const done = fixture.match?.status === 'completed';
  const lost = loserOf(fixture);
  const halves = [{ key: 'far', side: fixture[theirs], at: theirs, lines: fixture[theirs].name.split(' and ') }, { key: 'near', side: me, at: mine, lines: ['You', partner ? `and ${partner}` : ''] }] as const;
  const body = halves.map(({ key, side, at, lines }) => {
    const far = key === 'far';
    const room = Math.max(...lines.map((l) => l.length));
    // Only names too long for a phone shrink. Everyone else stays at full size.
    const size = room > 12 ? { fontSize: `clamp(20px, ${Math.round(1300 / room) / 10}vw, 72px)` } : undefined;
    const dim = done && lost?.tag === side.tag;
    const stroke = side.group === 'A' ? (dim ? '#7B8481' : '#C9C9C0') : side.group === 'B' ? (dim ? '#3E7461' : '#5FA98E') : '#4B5350';
    return (
      <div key={key} className={`relative h-[208px] md:h-[250px] ${paint(side, dim)} ${far ? '' : 'mt-[7px]'}`}>
        <span aria-hidden="true" className={`absolute inset-x-5 border-x-2 ${far ? 'bottom-0 top-3.5 border-t-2' : 'bottom-3.5 top-0 border-b-2'}`} style={{ borderColor: stroke }} />
        <span aria-hidden="true" className={`absolute inset-x-5 h-0.5 ${far ? 'bottom-9' : 'top-9'}`} style={{ background: stroke }} />
        <div className={`absolute inset-x-[34px] flex items-start justify-between gap-4 text-[clamp(38px,13.4vw,54px)] font-semibold leading-[.92] tracking-[-.055em] md:text-[72px] ${far ? 'top-[54px]' : 'top-[58px]'}`} style={size}>
          <p className="min-w-0">{lines[0]}{lines[1] && <><br />{lines[1]}</>}</p>
          <Scores fixture={fixture} side={at} className={`flex-col tracking-[-.05em] ${scoresOf(fixture, at).length > 2 ? 'md:text-[46px]' : ''}`} />
        </div>
        <p className={`absolute inset-x-[34px] flex justify-between text-[16px] font-semibold ${far ? 'top-6' : 'bottom-6'}`}><span>{far ? label : done ? (winnerOf(fixture)?.tag === me.tag ? 'You won' : 'Good game') : 'Up next'}</span><span>{side.tag}</span></p>
      </div>
    );
  });
  const shape = 'block overflow-hidden max-md:-mx-6 md:rounded-[32px]';
  return fixture.match ? <Link href={`/matches/${fixture.match.id}`} className={shape}>{body}</Link> : <div className={shape}>{body}</div>;
}

function Road({ journey }: { journey: Journey }) {
  return (
    <section>
      <h2 className="mb-5 text-[32px] !font-semibold">{journey.title}</h2>
      <ol>
        {journey.steps.map((s, i) => (
          <li key={s.title} className="flex min-h-[66px] gap-4">
            <span aria-hidden="true" className="flex w-[22px] flex-none flex-col items-center"><span className={`size-[22px] flex-none rounded-full ${s.state === 'done' ? 'bg-live' : s.state === 'now' ? 'border-[3px] border-live' : 'border-2 border-[#6B7672]'}`} />{i < journey.steps.length - 1 && <span className={`w-[3px] flex-1 ${s.state === 'done' ? 'bg-live' : 'bg-[#343E3A]'}`} />}</span>
            <p className={`pb-4 ${s.state === 'later' ? 'soft' : ''}`}><span className="block text-[19px] font-semibold leading-tight tracking-[-.025em]">{s.title}</span><span className="figures mt-0.5 block">{s.text}</span></p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Teams({ board, me }: { board: Board; me: string }) {
  return (
    <div className="grid gap-x-10 gap-y-10 lg:grid-cols-2">
      {(['A', 'B'] as const).map((g) => (
        <section key={g}>
          <h2 className="mb-4 text-[32px] !font-semibold">Group {g}</h2>
          <ul className="grid gap-1.5">
            {board.places.filter((p) => p.group === g).map((p) => (
              <li key={p.tag} className={`flex min-h-[72px] items-center gap-3.5 rounded-[20px] pr-4 ${p.entry ? 'bg-white/[.07]' : 'ring-1 ring-inset ring-white/20'}`}>
                <span className={`flex w-[58px] flex-none items-center justify-center self-stretch rounded-[20px] text-[21px] font-bold tracking-[-.03em] ${paint(p)} ${p.entry ? '' : 'opacity-55'}`}>{p.tag}</span>
                {p.entry ? (
                  <><span className="flex [--fill:#2C3633] [--ring:#171D1B]"><Pair players={p.entry.players} size={38} /></span><span className="min-w-0 flex-1 text-[17px] font-semibold leading-[1.2] tracking-[-.02em]">{p.entry.players.map((x) => <Link key={x.id} href={`/players/${x.username}`} className="block truncate">{x.name}{x.id === me && <span className="ml-1.5 text-[14px] font-medium text-live">You</span>}</Link>)}</span><span className="figures text-[22px] font-semibold tracking-[-.04em]">{p.entry.rating}</span></>
                ) : <span className="soft">Team to be added</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function GroupTable({ group, me, tight }: { group: Group; me: string; tight?: boolean }) {
  const rule = group.name === 'A' ? 'border-[#C6C6BD]' : 'border-[#6FB39A]';
  const edge = group.name === 'A' ? 'border-night' : 'border-white';
  const filled = group.name === 'A' ? 'bg-night border-night' : 'bg-white border-white';
  return (
    <>
      <table className="figures w-full border-separate border-spacing-0">
        <thead><tr className="text-[15px]"><th scope="col" className="py-2 text-left font-medium">Team</th><th scope="col" className="py-2 text-left font-medium">Results</th><th scope="col" className="py-2 text-right font-medium">Points</th></tr></thead>
        <tbody>
          {group.rows.map((r, i) => {
            const line = `${i === 4 ? `border-t-[5px] ${edge}` : `border-t ${rule}`}`;
            return (
              <tr key={r.side.tag}>
                <th scope="row" className={`h-[62px] text-left font-semibold ${tight ? 'w-full max-w-0 pr-3' : ''} ${line}`}>
                  <span className={`flex items-center ${tight ? 'gap-2.5' : 'gap-3'}`}><span className="w-5 flex-none text-[32px] leading-none tracking-[-.05em]">{r.rank}</span><span className={`tracking-[-.025em] ${tight ? `min-w-0 leading-[1.2] ${longest(r.side.name) > 9 ? 'text-[14px]' : 'text-[17px]'}` : 'text-[18px] leading-[1.12]'}`}>{r.side.entry ? (tight ? <TileNames name={r.side.name} /> : <Names name={r.side.name} />) : <span className="font-medium">To be added</span>}<span className="mt-0.5 block text-[13px] font-bold tracking-normal">{r.side.tag}{has(r.side, me) && ', you'}</span></span></span>
                </th>
                <td className={line}><span role="img" aria-label={`${r.won} won, ${r.lost} lost`} className={`flex ${tight ? 'gap-[3px]' : 'gap-[5px]'}`}>{r.form.map((w, k) => <span key={k} className={`${tight ? 'size-[13px]' : 'size-[15px]'} rounded-full border-2 ${w ? filled : w === false ? edge : `${edge} opacity-30`}`} />)}</span></td>
                <td className={`text-right text-[18px] font-semibold ${line}`}>{signed(r.points)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[15px]">Four go through, above the thick line. A filled dot is a win. Level on wins, points decide.</p>
    </>
  );
}

function Rounds({ group }: { group: Group }) {
  const rule = group.name === 'A' ? 'border-[#C6C6BD]' : 'border-[#6FB39A]';
  return group.rounds.map((r) => (
    <section key={r.n} className="mt-9">
      <h3 className="text-[26px] !font-semibold">Round {r.n}</h3>
      <p className="mb-3 mt-1.5">{r.rest ? `${r.rest.entry ? r.rest.name : r.rest.tag} rest${r.rest.entry && r.rest.entry.players.length < 2 ? 's' : ''}.` : 'Everyone plays.'}</p>
      {r.fixtures.map((f) => {
        const won = winnerOf(f);
        const body = (['a', 'b'] as const).map((k) => (
          <span key={k} className={`flex min-h-[30px] items-center justify-between gap-3 text-[18px] tracking-[-.02em] ${won && won !== f[k] ? 'font-normal' : 'font-semibold'}`}><span className="flex min-w-0 gap-2.5"><span className="w-7 flex-none font-bold">{f[k].tag}</span><span className="truncate">{f[k].entry ? f[k].name : 'To be added'}</span></span><Scores fixture={f} side={k} className="gap-3.5" /></span>
        ));
        const shape = `block border-t py-2.5 ${rule}`;
        return f.match ? <Link key={f.id} href={`/matches/${f.match.id}`} className={shape}>{body}</Link> : <div key={f.id} className={shape}>{body}</div>;
      })}
    </section>
  ));
}

const flood = (g: GroupName) => (g === 'A' ? 'bg-feather text-night' : 'bg-green text-white');

function GroupsPhone({ board, me, first }: { board: Board; me: string; first: GroupName }) {
  const [name, setName] = useState<GroupName>(first);
  const group = board.groups.find((g) => g.name === name)!;
  return (
    <div className={`-mx-6 -mb-20 min-h-[70dvh] px-5 pb-28 pt-6 ${flood(name)}`}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[46px] !font-semibold !tracking-[-.055em]">Group {name}</h2>
        <span className="flex gap-1.5">{(['A', 'B'] as const).map((g) => <button key={g} type="button" aria-label={`Group ${g}`} aria-pressed={g === name} onClick={() => setName(g)} className={`size-14 rounded-[18px] border-2 border-current text-[28px] font-bold ${g === name ? (name === 'A' ? '!border-night bg-night text-feather' : '!border-white bg-white text-green') : ''}`}>{g}</button>)}</span>
      </div>
      <GroupTable group={group} me={me} />
      <Rounds group={group} />
    </div>
  );
}

const SPOTS: Record<NodeKey, [number, number, number, number]> = {
  f: [120, 0, 110, 84], t: [270, 0, 80, 66], s1: [45, 128, 80, 66], s2: [225, 128, 80, 66], q1: [0, 242, 80, 66], q4: [90, 242, 80, 66], q3: [180, 242, 80, 66], q2: [270, 242, 80, 66],
};
const LINES = 'M40 243V232Q40 221 51 221H119Q130 221 130 232V243 M220 243V232Q220 221 231 221H299Q310 221 310 232V243 M85 221V194 M265 221V194 M85 134V120Q85 109 96 109H254Q265 109 265 120V134 M175 109V84';

/** The whole knockout on one phone screen. Tap a match to see it large. */
function KnockoutPhone({ board, me }: { board: Board; me: string }) {
  const start = board.nodes.find((n) => n.match?.status !== 'completed' && (has(n.a, me) || has(n.b, me))) ?? board.nodes.find((n) => n.match && n.match.status !== 'completed') ?? (board.stage === 'finished' ? board.nodes.find((n) => n.key === 'f')! : board.nodes[0]);
  const [key, setKey] = useState<NodeKey>(start.key);
  const chosen = board.nodes.find((n) => n.key === key)!;
  const label = 'absolute text-center text-[14px] soft';
  return (
    <div className="mx-auto w-full max-w-[430px]">
      <div className="relative w-full" style={{ aspectRatio: '350 / 338' }}>
          <svg aria-hidden="true" className="absolute inset-0 size-full" viewBox="0 0 350 338" fill="none" stroke="#6B7672" strokeWidth="2"><path d={LINES} /></svg>
          <p className="absolute left-0 top-1 text-[26px] font-semibold leading-none tracking-[-.04em]">Final</p>
          <p className={`${label} left-[74.5%] top-[20.7%] w-[28%]`}>Third place</p><p className={`${label} left-[36%] top-[44.6%] w-[28%]`}>Semi-finals</p><p className={`${label} inset-x-0 top-[93%]`}>Quarter-finals</p>
          {board.nodes.map((n) => {
            const [left, top, width, height] = SPOTS[n.key];
            const lost = loserOf(n);
            return (
              <button key={n.key} type="button" aria-label={`${n.title}: ${n.a.name} against ${n.b.name}`} aria-pressed={n.key === key} onClick={() => setKey(n.key)} style={{ left: `${left / 3.5}%`, top: `${top / 3.38}%`, width: `${width / 3.5}%`, height: `${height / 3.38}%`, fontSize: n.key === 'f' ? 25 : n.a.entry || !n.a.group ? 19 : 16 }} className={`absolute flex gap-[3px] overflow-hidden rounded-[15px] bg-night font-bold tracking-[-.03em] ${n.key === key ? 'shadow-[0_0_0_3px_#060A09,0_0_0_6px_#BFE8D6]' : ''}`}>
                {[n.a, n.b].map((s, i) => <span key={i} className={`flex flex-1 items-center justify-center self-stretch ${paint(s, lost === s)}`}>{s.tag}</span>)}
              </button>
            );
          })}
      </div>
      <Chosen node={chosen} />
    </div>
  );
}

function Chosen({ node }: { node: Node }) {
  const lost = loserOf(node);
  const body = (['a', 'b'] as const).map((k) => (
    <span key={k} className={`flex min-h-[96px] items-center justify-between gap-3 px-5 py-3 ${paint(node[k], lost === node[k])}`}>
      <span className="min-w-0 text-[27px] font-semibold leading-none tracking-[-.045em]">{node[k].entry ? <Names name={node[k].name} /> : node[k].name}{node[k].entry && <span className="mt-1.5 block text-[14px] font-bold tracking-normal">{node[k].tag}</span>}</span>
      <Scores fixture={node} side={k} className="gap-3 text-[clamp(30px,10vw,42px)] font-semibold leading-none tracking-[-.05em]" />
    </span>
  ));
  const shape = 'grid gap-[5px] overflow-hidden rounded-[24px]';
  return (
    <section aria-live="polite" className="mt-6">
      <h2 className="mb-3 text-[32px] !font-semibold">{node.title}</h2>
      {node.match?.status && node.a.entry && node.b.entry ? <Link href={`/matches/${node.match.id}`} className={shape}>{body}</Link> : <div className={shape}>{body}</div>}
      <p className="soft mt-3.5 text-[17px]">{node.key === 'f' && winnerOf(node) ? `${winnerOf(node)!.name} are champions.` : node.note}</p>
    </section>
  );
}

/** "Winner of quarter-final 1", broken before the match so its number never drops to a line alone. */
function Waiting({ name, split }: { name: string; split: boolean }) {
  const [what, match] = name.split(/ of (?=quarter)/);
  return split && match ? <>{what} of<br /><span className="whitespace-nowrap">{match}</span></> : <>{name}</>;
}

function WideMatch({ node, x, y, big }: { node: Node; x: number; y: number; big?: boolean }) {
  const lost = loserOf(node);
  const small = node.key === 't';
  const body = (['a', 'b'] as const).map((k) => (
    <span key={k} style={{ height: big ? 92 : small ? 58 : 80 }} className={`flex items-center justify-between gap-1.5 ${big ? 'px-4' : 'px-3'} ${paint(node[k], lost === node[k])}`}>
      <span className={`min-w-0 font-semibold leading-[1.2] tracking-[-.035em] ${!node[k].entry ? (big ? 'text-[25px]' : 'text-[15px]') : big ? (longest(node[k].name) > 8 ? 'text-[19px]' : 'text-[25px]') : longest(node[k].name) > 11 ? 'text-[12.5px]' : longest(node[k].name) > 8 ? 'text-[14px]' : 'text-[16px]'}`}>{node[k].entry ? <TileNames name={node[k].name} /> : <Waiting name={node[k].name} split={!big && !small} />}{!small && node[k].entry && <span className="mt-1 block text-[13px] font-bold tracking-normal">{node[k].tag}</span>}</span>
      <Scores fixture={node} side={k} className={`font-semibold tracking-[-.04em] ${big ? 'gap-2.5 text-[34px]' : scoresOf(node, k).length > 2 ? 'gap-1 text-[16px]' : 'gap-1.5 text-[21px]'}`} />
    </span>
  ));
  const shape = 'grid grid-cols-[minmax(0,1fr)] gap-1 overflow-hidden rounded-[18px]';
  return (
    <div className="absolute" style={{ left: x, top: y, width: big ? 282 : 174 }}>
      <p className={`mb-1.5 font-semibold tracking-[-.015em] ${big ? 'text-[20px]' : 'text-[15px]'}`}>{node.title}</p>
      {node.match && node.a.entry && node.b.entry ? <Link href={`/matches/${node.match.id}`} className={shape}>{body}</Link> : <div className={shape}>{body}</div>}
    </div>
  );
}

/** The knockout as a wide tree, quarter-finals at the foot and the final at the top. */
function KnockoutTree({ board }: { board: Board }) {
  const at = (key: NodeKey) => board.nodes.find((n) => n.key === key)!;
  return (
    <div className="relative mx-auto h-[752px] w-[744px]">
      <svg aria-hidden="true" className="absolute inset-0" width="744" height="752" fill="none" stroke="#6B7672" strokeWidth="2"><path d="M87 548V533Q87 521 99 521H265Q277 521 277 533V548 M467 548V533Q467 521 479 521H645Q657 521 657 533V548 M183 521V484 M563 521V484 M183 288V272Q183 260 195 260H551Q563 260 563 272V288 M373 260V222" /></svg>
      <WideMatch node={at('f')} x={232} y={0} big /><WideMatch node={at('t')} x={570} y={0} />
      <WideMatch node={at('s1')} x={96} y={290} /><WideMatch node={at('s2')} x={476} y={290} />
      <WideMatch node={at('q1')} x={0} y={550} /><WideMatch node={at('q4')} x={190} y={550} /><WideMatch node={at('q3')} x={380} y={550} /><WideMatch node={at('q2')} x={570} y={550} />
    </div>
  );
}

function GroupMatches({ board }: { board: Board }) {
  return (
    <>
      <h2 className="mb-6 mt-16 text-[46px] !font-semibold">Group matches</h2>
      <div className="grid grid-cols-2 gap-8">{board.groups.map((g) => <section key={g.name} aria-label={`Group ${g.name} matches`} className={`rounded-[32px] px-7 pb-8 ${flood(g.name)}`}><Rounds group={g} /></section>)}</div>
    </>
  );
}

/** On a computer before the draw: who is playing, who they meet, and the road to the final. */
function Upcoming({ board, me }: { board: Board; me: string }) {
  return (
    <>
      <Teams board={board} me={me} />
      <GroupMatches board={board} />
      <h2 className="mb-8 mt-16 text-[46px] !font-semibold">Knockout</h2>
      <div role="region" aria-label="Knockout"><KnockoutTree board={board} /></div>
    </>
  );
}

/** On a computer: Group A on the left, Group B on the right, and the knockout climbing between them. */
function Overview({ board, me }: { board: Board; me: string }) {
  const [a, b] = board.groups;
  const panel = (g: Group) => <section aria-label={`Group ${g.name}`} className={`min-w-0 rounded-[32px] p-6 ${flood(g.name)}`}><h2 className="mb-9 text-[170px] !font-semibold !leading-[.74] !tracking-[-.07em]"><span className="mb-7 block text-[20px] leading-none tracking-[-.02em]">Group</span>{g.name}</h2><GroupTable group={g} me={me} tight /></section>;
  return (
    <>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_744px_minmax(0,1fr)]">
        <div className="contents max-xl:[&>*]:order-2">{panel(a)}</div>
        <div className="min-w-0 max-xl:order-1" role="region" aria-label="Knockout">
          <KnockoutTree board={board} />
        </div>
        <div className="contents max-xl:[&>*]:order-3">{panel(b)}</div>
      </div>
      <GroupMatches board={board} />
    </>
  );
}

export default function TournamentView({ category, entries, matches, me }: { category: Category; entries: Entry[]; matches: Match[]; me: string }) {
  const board = buildBoard(category, entries, matches);
  const journey = journeyOf(board, me);
  const mate = journey?.me.entry?.players.find((p) => p.id !== me);
  const partner = mate && firstName(mate.name);
  const tabs: Tab[] = journey ? ['You', 'Teams', 'Groups', 'Knockout'] : ['Teams', 'Groups', 'Knockout'];
  const [tab, setTab] = useState<Tab>(journey ? 'You' : board.stage === 'teams' ? 'Teams' : board.stage === 'groups' ? 'Groups' : 'Knockout');
  return (
    <>
      {board.champion && <p className="mb-8 text-[clamp(38px,6vw,84px)] font-semibold leading-[.95] tracking-[-.055em]">{fullName(board.champion)}.<span className="block text-live">Champions.</span></p>}
      <div className="lg:hidden">
        <nav aria-label="Tournament" className="-mx-1 mb-5 flex justify-between gap-1">{tabs.map((t) => <button key={t} type="button" aria-pressed={t === tab} onClick={() => setTab(t)} className={`min-h-11 flex-auto rounded-full px-3 text-[16px] font-semibold tracking-[-.015em] ${t === tab ? 'bg-feather text-night' : ''}`}>{t}</button>)}</nav>
        {tab === 'You' && journey && <><CourtHero journey={journey} partner={partner} /><div className="mt-7"><Road journey={journey} /></div></>}
        {tab === 'Teams' && <Teams board={board} me={me} />}
        {tab === 'Groups' && <GroupsPhone board={board} me={me} first={journey?.me.group ?? 'A'} />}
        {tab === 'Knockout' && <KnockoutPhone board={board} me={me} />}
      </div>
      <div className="hidden lg:block">
        {journey && <div className="mb-14 grid grid-cols-[minmax(0,1fr)_400px] gap-14"><CourtHero journey={journey} partner={partner} /><Road journey={journey} /></div>}
        {board.stage === 'teams' ? <Upcoming board={board} me={me} /> : <Overview board={board} me={me} />}
      </div>
    </>
  );
}
