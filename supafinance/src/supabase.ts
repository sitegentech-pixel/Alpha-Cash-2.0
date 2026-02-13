import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Variáveis SUPABASE_URL e SUPABASE_ANON_KEY são obrigatórias');
}

export const supabase = createClient(supabaseUrl, supabaseKey);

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
