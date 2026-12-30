import 'server-only';

/** Reads a setting. `other` is a second name for it, such as the one an integration uses. */
export function requireEnv(name: string, other?: string): string {
  const value = process.env[name] || (other && process.env[other]);
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Set it in .env.local, or in Vercel under Settings > Environment Variables, then restart or redeploy.`);
  }
  return value;
}
