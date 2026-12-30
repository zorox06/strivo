/** A rating over time: faint at the start, bright where it stands now. */
export default function Trace({ values, height = 140, className = '', next }: { values: number[]; height?: number; className?: string; next?: { win: number; loss: number } }) {
  if (values.length < 2) return null;
  const width = 600;
  const now = values[values.length - 1];
  const all = next ? [...values, now + next.win, now + next.loss] : values;
  const low = Math.min(...all);
  const span = Math.max(20, Math.max(...all) - low);
  const pad = 16;
  const right = next ? width - 110 : width - pad;
  const x = (i: number) => (i / (values.length - 1)) * right;
  const y = (v: number) => pad + (1 - (v - low) / span) * (height - pad * 2);
  const id = `trace-${values.length}-${now}-${height}`;
  return (
    <div className={`relative ${className}`}>
      <svg role="img" aria-label={`Rating, from ${values[0]} to ${now}`} viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full overflow-visible">
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2={right} y1="0" y2="0">
            <stop offset="0" stopColor="currentColor" stopOpacity=".12" />
            <stop offset=".45" stopColor="currentColor" />
          </linearGradient>
        </defs>
        {next && [next.win, next.loss].map((d) => (
          <g key={d}>
            <path d={`M${right} ${y(now)}C${right + 30} ${y(now)} ${right + 30} ${y(now + d)} ${right + 58} ${y(now + d)}`} fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
            <text x={right + 68} y={y(now + d) + 7} fill="currentColor" fontSize="21" fontWeight="500">{d > 0 ? `+${d}` : `−${Math.abs(d)}`}</text>
          </g>
        ))}
        <polyline pathLength="1" className="traced" points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={`url(#${id})`} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={right} cy={y(now)} r="15" fill="currentColor" fillOpacity=".16" />
        <circle cx={right} cy={y(now)} r="7" fill="currentColor" />
      </svg>
    </div>
  );
}
