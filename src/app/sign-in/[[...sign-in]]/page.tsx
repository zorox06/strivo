import { SignIn } from '@clerk/nextjs';
import SplitPage from '@/components/SplitPage';

export const metadata = { title: 'Sign in', robots: { index: false } };

export default function Page() {
  return <SplitPage image="hero-tall" position="50% 0%" title={<>Make every<br />rally count.</>}><SignIn /></SplitPage>;
}
