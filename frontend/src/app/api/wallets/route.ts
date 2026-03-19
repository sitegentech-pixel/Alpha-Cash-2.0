import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID ?? '';

async function getUserId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id || DEFAULT_USER_ID;
}

export async function GET() {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);

        const { data, error } = await supabase
            .from('bank_wallets')
            .select('id, name, color, icon, created_at')
            .eq('user_id', userId)
            .eq('is_active', true)
            .order('created_at', { ascending: true });

        if (error) throw error;

        return NextResponse.json(data ?? []);
    } catch (error: any) {
        console.error('[GET /api/wallets]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);

        if (!userId) {
            return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
        }

        const body = await request.json();
        const { name, color = '#6366f1', icon = 'wallet' } = body;

        if (!name || typeof name !== 'string' || name.trim().length === 0) {
            return NextResponse.json({ error: 'Nome do banco é obrigatório' }, { status: 400 });
        }

        // 1. Criar account correspondente
        const { data: account, error: accountError } = await supabase
            .from('accounts')
            .insert({
                user_id: userId,
                name: name.trim()
            })
            .select()
            .single();

        if (accountError) throw accountError;

        console.log('✅ Account criado:', account.id);

        // 2. Criar wallet vinculada
        const { data, error } = await supabase
            .from('bank_wallets')
            .insert({ user_id: userId, name: name.trim(), color, icon, account_id: account.id })
            .select()
            .single();

        console.log('✅ Wallet criada:', data?.id);

        if (error) {
            if (error.code === '23505') {
                return NextResponse.json({ error: 'Já existe um banco com esse nome' }, { status: 409 });
            }
            throw error;
        }

        return NextResponse.json(data, { status: 201 });
    } catch (error: any) {
        console.error('[POST /api/wallets]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
