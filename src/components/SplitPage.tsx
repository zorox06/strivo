import Image from 'next/image';
import Brand from './Brand';

/** A photograph with a headline on one side, a form on the other. */
export default function SplitPage({ image, position, title, children, wide = false }: { image: string; position?: string; title: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`tone-light min-h-dvh lg:grid ${wide ? 'lg:grid-cols-[42%_1fr]' : 'lg:grid-cols-2'}`}>
      <div className="tone-dark relative isolate flex min-h-[330px] flex-col justify-between overflow-hidden p-6 lg:sticky lg:top-6 lg:m-6 lg:h-[calc(100dvh-48px)] lg:rounded-[36px] lg:p-10">
        <Image src={`/img/${image}.jpg`} alt="" fill priority sizes="(min-width: 1024px) 50vw, 100vw" style={{ objectPosition: position }} className="settle -z-10 object-cover" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-night/80 via-transparent to-night/50" />
        <Brand />
        <h1 className="rise text-[clamp(44px,6vw,84px)] leading-[.95]">{title}</h1>
      </div>
      <main className="flex items-center justify-center px-6 py-12 lg:px-14">{children}</main>
    </div>
  );
}
