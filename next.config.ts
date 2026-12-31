import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

// The second name of a pair also works.
const REQUIRED = ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY', 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', 'CLERK_SECRET_KEY'];

export default function config(phase: string): NextConfig {
  // Fail the build, not the live site, when a key is missing.
  if (phase === PHASE_PRODUCTION_BUILD) {
    const missing = REQUIRED.filter((names) => !names.split('|').some((name) => process.env[name])).map((names) => names.split('|')[0]);
    if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}. Add them in Vercel under Settings > Environment Variables, then redeploy.`);
  }
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
  return {
    turbopack: { root: process.cwd() },
    experimental: { serverActions: { bodySizeLimit: '2mb' } },
    images: {
      remotePatterns: supabase
        ? [{ protocol: supabase.protocol === 'http:' ? 'http' : 'https', hostname: supabase.hostname, port: supabase.port, pathname: '/storage/v1/object/public/avatars/**' }]
        : [],
    },
    async redirects() {
      return [
        // Sign-in only works on the real domain, so the old address forwards there.
        { source: '/:path*', has: [{ type: 'host', value: 'striv0.vercel.app' }], destination: 'https://strivo.win/:path*', permanent: false },
        { source: '/leaderboard', destination: '/rankings', permanent: true },
        { source: '/login', destination: '/sign-in', permanent: true },
        { source: '/profile/:username((?!edit$).+)', destination: '/players/:username', permanent: true },
        { source: '/manage', destination: '/tournaments', permanent: false },
      ];
    },
  };
}
