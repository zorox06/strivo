import { redirect } from 'next/navigation';
import { currentUser } from '@clerk/nextjs/server';
import ProfileFields from '@/components/ProfileFields';
import SplitPage from '@/components/SplitPage';
import { getViewer } from '@/lib/viewer';

export const metadata = { title: 'Set up your profile' };

export default async function Page() {
  const viewer = await getViewer();
  if (!viewer) redirect('/sign-in');
  if (viewer.player) redirect('/');
  const user = await currentUser();
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  const username = (user?.username ?? name).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
  return (
    <SplitPage wide image="tube-tall" position="50% 40%" title={<>Let’s get you<br />on court.</>}>
      <ProfileFields isNew initial={{ name, username, level: 'intermediate', bio: '', phone: '', showPhone: false }} />
    </SplitPage>
  );
}
