import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Durante o build do Next.js (prerendering), os envs podem estar ausentes
// Criamos um cliente dummy ou validamos para evitar crash prematuro
if (!supabaseUrl || !supabaseKey) {
    console.warn('Supabase env variables missing. Using fallback for build time.');
}

export const supabase = createClient(
    supabaseUrl || 'https://placeholder.supabase.co',
    supabaseKey || 'placeholder-key'
);
