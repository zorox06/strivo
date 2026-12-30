// Supabase settings come only from environment variables. Never add fallback keys here:
// this module is included in the browser bundle.

export function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. Set it in .env.local (local) or in the Vercel project settings (deployed), then restart or redeploy.`
    );
  }
  return value;
}

// NEXT_PUBLIC_ variables must be referenced by their full name so Next.js can inline them.
export function getSupabaseUrl(): string {
  return requireEnv('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function getSupabaseAnonKey(): string {
  return requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
