export default function Waiting({ tone }: { tone: 'dark' | 'light' }) {
  return (
    <div role="status" className={`tone-${tone} min-h-dvh px-6 pt-28 md:px-14`}>
      <span className="sr-only">Loading</span>
      <div className="waiting h-5 w-56" />
      <div className="mt-8 flex gap-6"><div className="waiting h-48 w-40 md:h-72 md:w-72" /><div className="waiting h-48 w-40 md:h-72 md:w-72" /></div>
      <div className="waiting mt-12 h-14 w-44 !rounded-full" />
    </div>
  );
}
