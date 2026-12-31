import Link from 'next/link';

export default function Brand() {
  return (
    <Link href="/" aria-label="Strivo home" className="inline-flex min-h-11 items-center gap-2 text-[23px] font-semibold leading-none tracking-[-.035em]">
      <svg aria-hidden="true" width="23" height="23" viewBox="0 0 100 100" className="flex-none">
        <path fill="currentColor" d="M15.5 56.3 43.7 5.2Q49 -3.6 56.9 2.5L78.5 18.8L49.9 36.9L61.3 48.4L26.5 67.3L15.5 56.3ZM32.9 73.6 75.3 49.9 62.9 37.6 85.3 24.4 97.5 43.1Q103.6 51 94.8 56.3L43.7 84.5L32.9 73.6ZM8.9 62.9 37.1 91.1 34 94.2C26.2 101.9 13.6 101.9 5.8 94.2C-1.9 86.4 -1.9 73.8 5.8 66L8.9 62.9Z" />
      </svg>
      Strivo
    </Link>
  );
}
