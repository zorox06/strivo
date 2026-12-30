import Link from 'next/link';

export default function Brand() {
  return (
    <Link href="/" aria-label="Strivo home" className="inline-flex min-h-11 items-center gap-2 text-[23px] font-semibold leading-none tracking-[-.035em]">
      <svg aria-hidden="true" width="18" height="21" viewBox="126 122 232 268" className="flex-none">
        <path fill="currentColor" d="M352 128H235L128 267h139l-96 117h117l107-139H256l96-117Z" />
      </svg>
      Strivo
    </Link>
  );
}
