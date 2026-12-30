import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseUrl, requireEnv } from './config';

export function createAdminClient() {
  const serviceRoleKey = requireEnv(
    'SUPABASE_SERVICE_ROLE_KEY',
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  return createClient(getSupabaseUrl(), serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
