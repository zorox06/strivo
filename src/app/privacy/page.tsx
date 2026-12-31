import Link from 'next/link';
import Brand from '@/components/Brand';

export const metadata = { title: 'Privacy', description: 'What Strivo keeps about you, who can see it, and how to have it removed.', alternates: { canonical: '/privacy' } };

const EMAIL = 'akshaysekhar.dev@gmail.com';

const PARTS: [string, React.ReactNode][] = [
  ['What we keep', <>
    <p>Your sign-in details: your email address and, if you made one, a password. If you sign in with Google, we receive your name, email address and Google profile picture. We never see your Google password, and we can’t read your Gmail, contacts or files.</p>
    <p>Your profile: name, username, how you play, and anything you choose to add, such as a photo, a line about you, or a phone number.</p>
    <p>Your badminton: the tournaments you enter, your partners, scores, ratings and results.</p>
  </>],
  ['Why we keep it', <><p>To sign you in, run tournaments, and work out ratings and rankings. That’s all. We don’t show adverts, and we don’t sell your details or use them for advertising.</p></>],
  ['Who can see it', <>
    <p>Anyone signed in to Strivo can see your profile, results and rating. Your phone number stays hidden unless you switch on “Show it on my profile”. Your email address isn’t shown to other players.</p>
    <p>A profile photo is stored at a long, random web address. Someone who has that exact address could open the photo without signing in.</p>
  </>],
  ['Who helps us run it', <><p>Clerk handles sign-in. Supabase stores profiles, photos and results, in Mumbai. Vercel runs the website. They process your details only to provide those services, and may keep technical records such as your IP address and browser type to keep them secure. Clerk and Vercel may process details outside India.</p></>],
  ['Google sign-in', <><p>We use what Google gives us only to create your account, sign you in and suggest your name when you set up your profile. We don’t pass it to anyone except the services above. Strivo’s use of information received from Google APIs follows the <a className="link" href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including its Limited Use requirements.</p></>],
  ['Cookies', <><p>Strivo uses cookies only to keep you signed in and secure. Your browser also remembers if you closed the home screen message.</p></>],
  ['Changing or removing it', <>
    <p>You can edit your profile, photo and phone number at any time from your profile page.</p>
    <p>To get a copy of your details, or to have your account deleted, email <a className="link" href={`mailto:${EMAIL}`}>{EMAIL}</a> from the address you signed up with. If you’ve played matches, the scores may stay with your name removed, so your opponents’ ratings still add up.</p>
  </>],
  ['Younger players', <><p>If you’re under 18, ask a parent or guardian before you join.</p></>],
  ['Changes', <><p>If this page changes in a way that matters, we’ll say so on Strivo.</p></>],
];

export default function Page() {
  return (
    <div className="tone-light min-h-dvh">
      <header className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-6 md:px-14"><Brand /><Link href="/" className="font-medium leading-[2.75]">Home</Link></header>
      <main className="mx-auto max-w-[1440px] px-6 pb-24 pt-6 md:px-14 md:pt-14">
        <h1 className="text-[clamp(48px,8vw,112px)] leading-[.95]">Privacy.</h1>
        <p className="soft mt-7 max-w-[600px] text-[20px]">What Strivo keeps about you, who can see it, and how to have it removed. Last updated 31 December 2026.</p>
        <div className="mt-14">
          {PARTS.map(([title, text]) => (
            <section key={title} className="rule grid gap-3 py-8 md:grid-cols-[320px_minmax(0,680px)] md:gap-14">
              <h2 className="text-[26px]">{title}</h2>
              <div className="grid gap-4 text-[17px]">{text}</div>
            </section>
          ))}
          <div className="rule" />
        </div>
        <p className="mt-8">Questions? <a className="link" href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
      </main>
    </div>
  );
}
