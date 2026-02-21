import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error('Variáveis SUPABASE_URL e SUPABASE_ANON_KEY são obrigatórias');
}

/**
 * Cliente admin/service-role (privado) ou cliente padrão.
 * No ambiente atual, estamos usando a anon key para respeitar as permissões RLS.
 */
export const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Cria um cliente Supabase autenticado com o token do usuário.
 * Útil para garantir que o RLS seja aplicado corretamente no backend.
 */
export function createAuthClient(token: string) {
    const headers: Record<string, string> = {};
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return createClient(supabaseUrl!, supabaseKey!, {
        global: {
            headers,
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
