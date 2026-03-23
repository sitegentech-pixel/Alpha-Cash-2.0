import { createClient } from '@supabase/supabase-js';

const supabaseUrl = "https://rujcrrqbxjpkyikfgzid.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ1amNycnFieGpwa3lpa2ZnemlkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MDA0NDM1MiwiZXhwIjoyMDg1NjIwMzUyfQ.-97cdK1SvVEGAMTlTN6Nb4Nt0CLz4PpWdHiXqdxMeWc";

const supabase = createClient(supabaseUrl, supabaseKey);

async function applyMigration() {
  console.log('Applying migration to add has_seen_tour column...');
  
  // Try to use a simple table modification if we have permission
  // Since we are using service_role, we have full power.
  // But supabase-js doesn't have a direct "run sql" unless there is an RPC.
  // We'll check if the column exists first by trying to update a non-existent user
  
  const { data, error } = await supabase
    .from('user_profiles')
    .select('has_seen_tour')
    .limit(1);

  if (!error) {
    console.log('Column has_seen_tour already exists.');
    return;
  }

  console.log('Column does not exist or error occurred. Please run this in SQL Editor:');
  console.log('ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS has_seen_tour BOOLEAN DEFAULT FALSE;');
  
  // Let's try to find if there's an existing rpc for executing sql
  const { error: rpcError } = await supabase.rpc('execute_sql', {
    query: 'ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS has_seen_tour BOOLEAN DEFAULT FALSE;'
  });

  if (rpcError) {
    console.error('Migration failed. You must run the SQL manually in Supabase Dashboard.');
    console.error(rpcError);
    process.exit(1);
  } else {
    console.log('Column added successfully via RPC!');
  }
}

applyMigration();
