import Link from 'next/link';
import Backdrop from '@/components/Backdrop';
import Brand from '@/components/Brand';

export default function NotFound() {
  return (
    <div className="tone-dark relative isolate flex min-h-dvh flex-col justify-between p-6 md:px-14">
      <Backdrop wide="line" tall="line-tall"><div className="absolute inset-0 bg-gradient-to-t from-night/90 to-night/10 md:bg-gradient-to-l md:from-night/50" /><div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-night/70 to-transparent" /></Backdrop>
      <Brand />
      <main className="md:mb-[20vh] md:self-end md:pr-[4vw]">
        <h1 className="text-[clamp(44px,6vw,84px)]">That one’s out.</h1>
        <p className="mt-5 text-[18px]">This page has moved, or never landed.</p>
        <Link href="/" className="btn btn-main mt-8 w-full md:w-auto">Back to Home</Link>
      </main>
    </div>
  );
}
