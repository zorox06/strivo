'use client';

import Brand from '@/components/Brand';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="tone-dark flex min-h-dvh flex-col justify-between p-6 pb-14 md:px-14">
      <Brand />
      <main role="alert">
        <h1 className="text-[clamp(44px,6vw,84px)]">Let. Play it again.</h1>
        <p className="soft mt-5 max-w-md text-[18px]">Something interrupted this page. Your scores and results are safe.</p>
        <button type="button" onClick={reset} className="btn btn-main mt-8">Try again</button>
      </main>
    </div>
  );
}
