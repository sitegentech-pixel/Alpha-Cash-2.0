import { createClient, SupabaseClient } from '@supabase/supabase-js';

function makeClient(): SupabaseClient {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
    // Usa service_role para bypasses RLS em operações server-side (import, admin, etc.)
    // createAuthClient() usa anon + JWT do usuário para operações com RLS
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    return createClient(url, key, { auth: { persistSession: false } });
}

// Proxy lazy: createClient só é chamado quando a primeira property é acessada,
// não no boot do módulo. Evita TypeError se env vars não estiverem prontas.
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
    get(_t, prop: string | symbol) {
        return (makeClient() as any)[prop];
    },
});

/**
 * Cria um cliente Supabase autenticado com o token do usuário.
 * Útil para garantir que o RLS seja aplicado corretamente no backend.
 */
export function createAuthClient(token: string) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
    const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    return createClient(url, key, {
        global: {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
    });
}

// Tipos do banco
export interface Account {
    id: string;
    user_id: string;
    name: string;
    created_at: string;
}

export interface Transaction {
    id?: string;
    account_id: string;
    user_id: string;
    date: string; // YYYY-MM-DD
    description: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT';
    counterparty_name?: string;
    counterparty_document?: string;
    counterparty_bank?: string;
    category?: string;
    is_ignored?: boolean;
    external_id?: string;
}
