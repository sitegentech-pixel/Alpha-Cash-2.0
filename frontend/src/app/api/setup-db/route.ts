import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * TEMPORARY SETUP ENDPOINT
 * Call this once to create the bank_wallets table and RLS policies.
 * Remove this file after the migration is applied.
 * GET /api/setup-db
 */
export async function GET() {
    try {
        const supabase = await createClient();

        const statements = [
            `CREATE TABLE IF NOT EXISTS bank_wallets (
               id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
               user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
               name       TEXT NOT NULL,
               color      TEXT NOT NULL DEFAULT '#6366f1',
               icon       TEXT NOT NULL DEFAULT 'wallet',
               is_active  BOOLEAN NOT NULL DEFAULT TRUE,
               created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
               UNIQUE(user_id, name)
             )`,
            `ALTER TABLE bank_wallets ENABLE ROW LEVEL SECURITY`,
            `DROP POLICY IF EXISTS "wallets_select" ON bank_wallets`,
            `DROP POLICY IF EXISTS "wallets_insert" ON bank_wallets`,
            `DROP POLICY IF EXISTS "wallets_update" ON bank_wallets`,
            `DROP POLICY IF EXISTS "wallets_delete" ON bank_wallets`,
            `CREATE POLICY "wallets_select" ON bank_wallets FOR SELECT USING (auth.uid() = user_id)`,
            `CREATE POLICY "wallets_insert" ON bank_wallets FOR INSERT WITH CHECK (auth.uid() = user_id)`,
            `CREATE POLICY "wallets_update" ON bank_wallets FOR UPDATE USING (auth.uid() = user_id)`,
            `CREATE POLICY "wallets_delete" ON bank_wallets FOR DELETE USING (auth.uid() = user_id)`,
        ];

        const results: { sql: string; ok: boolean; error?: string }[] = [];

        for (const sql of statements) {
            const { error } = await supabase.rpc('exec_sql', { query: sql }).single();
            results.push({ sql: sql.substring(0, 60) + '...', ok: !error, error: error?.message });
        }

        return NextResponse.json({ results });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
