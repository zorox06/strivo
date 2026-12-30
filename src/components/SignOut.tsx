'use client';

import { useClerk } from '@clerk/nextjs';

export default function SignOut() {
  const { signOut, openUserProfile } = useClerk();
  return (
    <div className="flex flex-wrap gap-x-7">
      <button type="button" onClick={() => openUserProfile()} className="min-h-11 font-semibold">Email and password</button>
      <button type="button" onClick={() => void signOut({ redirectUrl: '/' })} className="min-h-11 font-semibold text-out">Sign out</button>
    </div>
  );
}
