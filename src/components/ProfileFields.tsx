'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createProfile, updateProfile } from '@/app/actions/profile';
import { SKILL_LEVELS } from '@/lib/profile/levels';
import { sanitizePhoneInput } from '@/lib/profile/phone';

export interface ProfileValues { name: string; username: string; level: string; bio: string; phone: string; showPhone: boolean }

export default function ProfileFields({ initial, isNew }: { initial: ProfileValues; isNew: boolean }) {
  const router = useRouter();
  const [phone, setPhone] = useState(initial.phone);
  const [error, setError] = useState('');
  const [busy, start] = useTransition();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? '');
    const form = { name: text('name'), username: text('username'), gender: text('gender'), level: text('level'), bio: text('bio'), phone, showPhone: data.has('showPhone') };
    setError('');
    start(async () => {
      const result = await (isNew ? createProfile(form) : updateProfile(form));
      if (!result.ok) { setError(result.error); return; }
      router.push(isNew ? '/' : '/profile');
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="w-full max-w-[640px]">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="field">Full name<input name="name" defaultValue={initial.name} autoComplete="name" required maxLength={60} /></label>
        <label className="field">Username<input name="username" defaultValue={initial.username} autoComplete="off" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]{3,20}" title="3 to 20 letters, numbers or underscores" /></label>
      </div>
      {isNew ? (
        <fieldset className="mt-7">
          <legend className="font-medium">Which draws do you enter?</legend>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-[310px]">
            {[['boys', 'Boys'], ['girls', 'Girls']].map(([value, label]) => (
              <label key={value} className="choice"><input type="radio" name="gender" value={value} required className="sr-only" />{label}</label>
            ))}
          </div>
        </fieldset>
      ) : (
        <label className="field mt-5">About you<input name="bio" defaultValue={initial.bio} maxLength={160} placeholder="Net player. Late to every warm-up." /></label>
      )}
      <fieldset className="mt-7">
        <legend className="mb-3 font-medium">How do you play?</legend>
        {SKILL_LEVELS.map((level) => (
          <label key={level.key} className="rule relative flex min-h-[68px] items-center justify-between gap-4">
            <span className="font-medium">{level.label}<span className="soft block text-[15px] font-normal">{level.description}</span></span>
            <input type="radio" name="level" value={level.key} defaultChecked={level.key === initial.level} className="sr-only" />
            <span className="dot" />
          </label>
        ))}
        <div className="rule" />
      </fieldset>
      <label className="field mt-6">Phone, if you want to be reachable
        <span className="box flex items-center gap-2 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-court">
          <span>+91</span>
          <input value={phone} onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))} type="tel" inputMode="numeric" autoComplete="tel-national" className="min-h-[52px] w-full min-w-0 bg-transparent outline-none" />
        </span>
      </label>
      <label className="relative mt-4 flex min-h-[64px] items-center justify-between gap-4">
        <span className="font-medium">Show it on my profile<span className="soft block text-[15px] font-normal">Signed-in players can call or message you</span></span>
        <input type="checkbox" name="showPhone" defaultChecked={initial.showPhone} className="sr-only" />
        <span className="switch" />
      </label>
      {error && <p role="alert" className="problem mt-4">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-main mt-6 w-full sm:w-auto">{busy ? 'Saving…' : isNew ? 'Join Strivo' : 'Save'}</button>
    </form>
  );
}
