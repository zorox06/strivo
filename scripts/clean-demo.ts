import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

import { getSupabaseUrl, requireEnv } from '../src/lib/supabase/config';

const serviceRoleKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY);

const supabase = createClient(getSupabaseUrl(), serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function cleanDemoData() {
  console.log('🧹 Cleaning Demo / Sample Data for Production Shipping...\n');

  // 1. Identify Demo Tournaments (e.g., 'Metropolitan Spring Open 2026')
  const { data: demoTourneys, error: tErr } = await supabase
    .from('tournaments')
    .select('id, name')
    .eq('name', 'Metropolitan Spring Open 2026');

  if (tErr) {
    console.error('Error fetching demo tournaments:', tErr.message);
  } else if (demoTourneys && demoTourneys.length > 0) {
    for (const dt of demoTourneys) {
      console.log(`Deleting demo tournament: "${dt.name}" (${dt.id})...`);

      // Delete matches in this tournament
      const { data: cats } = await supabase
        .from('categories')
        .select('id')
        .eq('tournament_id', dt.id);

      const catIds = (cats || []).map((c) => c.id);

      if (catIds.length > 0) {
        await supabase.from('matches').delete().in('category_id', catIds);
        await supabase.from('entries').delete().in('category_id', catIds);
        await supabase.from('categories').delete().in('id', catIds);
      }

      await supabase.from('tournaments').delete().eq('id', dt.id);
      console.log(`✔ Demo tournament "${dt.name}" deleted.`);
    }
  } else {
    console.log('No demo tournaments found to delete.');
  }

  // 2. Identify 24 Sample Players
  const { data: sampleProfiles, error: pErr } = await supabase
    .from('profiles')
    .select('id, username, email')
    .ilike('email', '%@sample.badminton.app');

  if (pErr) {
    console.error('Error fetching sample profiles:', pErr.message);
  } else if (sampleProfiles && sampleProfiles.length > 0) {
    console.log(`Found ${sampleProfiles.length} sample player profiles to delete...`);
    const sampleIds = sampleProfiles.map((p) => p.id);

    // Delete related records for sample players
    await supabase.from('audit_log').delete().in('actor_id', sampleIds);
    await supabase.from('audit_log').delete().in('target_id', sampleIds);
    await supabase.from('tournament_managers').delete().in('player_id', sampleIds);
    await supabase.from('rating_history').delete().in('player_id', sampleIds);
    await supabase.from('player_contacts').delete().in('player_id', sampleIds);
    await supabase.from('entries').delete().in('player1_id', sampleIds);
    await supabase.from('entries').delete().in('player2_id', sampleIds);
    await supabase.from('profiles').delete().in('id', sampleIds);

    // Delete from Supabase Auth
    for (const sp of sampleProfiles) {
      try {
        await supabase.auth.admin.deleteUser(sp.id);
      } catch (err) {
        console.warn(`Could not delete auth user ${sp.email}:`, err);
      }
    }

    console.log(`✔ Successfully removed ${sampleProfiles.length} sample player accounts.`);
  } else {
    console.log('No sample player profiles found.');
  }

  // 3. Reset Owner matches_played if it was set to dummy 15 during seeding
  const { data: owner } = await supabase
    .from('profiles')
    .select('id, username, matches_played')
    .eq('username', 'akshayx06')
    .maybeSingle();

  if (owner) {
    // Count real matches played by owner
    const { count: realMatchesCount } = await supabase
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'completed');

    const actualCount = realMatchesCount || 0;
    if (owner.matches_played !== actualCount) {
      await supabase
        .from('profiles')
        .update({ matches_played: actualCount })
        .eq('id', owner.id);
      console.log(`✔ Updated @akshayx06 matches_played to actual count (${actualCount}).`);
    }
  }

  console.log('\n✨ All demo and seed data successfully removed!');
}

cleanDemoData().catch(console.error);
