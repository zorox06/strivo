import 'server-only';

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Set it in .env.local, or in Vercel under Settings > Environment Variables, then restart or redeploy.`);
  }
  return value;
}
