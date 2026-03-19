import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AsyncLocalStorage } from 'async_hooks';
import 'dotenv/config';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey || !serviceKey) {
  throw new Error('Variáveis SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_KEY são obrigatórias');
}

// Armazena o token JWT por requisição
export const asyncLocalStorage = new AsyncLocalStorage<{ token: string }>();

// Cliente anônimo padrão (fallback)
const defaultClient = createClient(supabaseUrl, supabaseKey);

// Cliente que intercepta e aplica o token do usuário logado se existir no contexto
export const supabase = new Proxy(defaultClient, {
  get(target, prop, receiver) {
    const store = asyncLocalStorage.getStore();
    if (store && store.token) {
      // Cria um client com o token da sessão atual *on the fly* apenas se necessário
      const scopedClient = createClient(supabaseUrl, supabaseKey, {
        global: { headers: { Authorization: `Bearer ${store.token}` } }
      });
      const value = Reflect.get(scopedClient, prop, scopedClient);
      return typeof value === 'function' ? value.bind(scopedClient) : value;
    }
    const value = Reflect.get(target, prop, receiver);
    return typeof value === 'function' ? value.bind(target) : value;
  }
}) as SupabaseClient;

// Cliente admin (bypassa RLS) APENAS para middlewares que precisam
export const supabaseAdmin = createClient(supabaseUrl, serviceKey);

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
