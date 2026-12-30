import Link from 'next/link';
import PhotoPicker from '@/components/PhotoPicker';
import ProfileFields from '@/components/ProfileFields';
import Shell from '@/components/Shell';
import SignOut from '@/components/SignOut';
import { getContact } from '@/lib/data';
import { indianPhoneDigits } from '@/lib/profile/phone';
import { requirePlayer } from '@/lib/viewer';

export const metadata = { title: 'Edit your profile' };

export default async function Page() {
  const player = await requirePlayer();
  const contact = await getContact(player.id);
  return (
    <Shell tone="light" active="you" player={player}>
      <div className="mx-auto max-w-[1440px] gap-20 px-6 pb-20 pt-4 md:px-14 md:pt-12 lg:grid lg:grid-cols-[1fr_640px]">
        <div>
          <Link href="/profile" className="soft leading-[2.75]">Back</Link>
          <h1 className="text-[clamp(40px,5.4vw,72px)]">Your profile</h1>
          <div className="mt-8"><PhotoPicker player={player} /></div>
          <div className="mt-10 hidden lg:block"><SignOut /></div>
        </div>
        <div className="mt-10 lg:mt-14">
          <ProfileFields isNew={false} initial={{ name: player.name, username: player.username, level: player.level, bio: player.bio, phone: indianPhoneDigits(contact?.phone ?? ''), showPhone: contact?.show_phone ?? false }} />
          <div className="rule mt-10 pt-4 lg:hidden"><SignOut /></div>
        </div>
      </div>
    </Shell>
  );
}
