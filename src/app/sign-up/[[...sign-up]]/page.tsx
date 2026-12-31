import { SignUp } from '@clerk/nextjs';
import SplitPage from '@/components/SplitPage';

export const metadata = { title: 'Join', robots: { index: false } };

export default function Page() {
  return <SplitPage image="tube-tall" position="50% 40%" title={<>Let’s get you<br />on court.</>}><SignUp /></SplitPage>;
}
