import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
export default function NotFound() {
  return <div className="court-card p-10 text-center space-y-4"><p className="eyebrow">404</p><h1 className="text-2xl font-extrabold">Page not found</h1><p className="text-sm text-[var(--text-muted)]">The page may have moved or the link may be incorrect.</p><Link href="/" className="btn-lime tap-target px-5 gap-2 text-sm"><ArrowLeft className="w-4 h-4" />Back to home</Link></div>;
}
