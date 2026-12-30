const weight = (mine: number, theirs: number) => (mine > theirs ? 600 : mine === theirs ? 420 : 250);

/** Two scores side by side. The leader is heavy, the trailer is light. */
export default function BigScore({ a, b, className = '' }: { a: number; b: number; className?: string }) {
  return (
    <p className={`flex gap-[.14em] leading-[.8] tracking-[-.06em] figures ${className}`} aria-label={`${a} to ${b}`}>
      <span style={{ fontWeight: weight(a, b) }}>{a}</span>
      <span style={{ fontWeight: weight(b, a) }}>{b}</span>
    </p>
  );
}
