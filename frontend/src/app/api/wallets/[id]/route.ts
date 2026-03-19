import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getWalletBalance } from '@/lib/api-logic/wallet-balance';

export const runtime = 'nodejs';

const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID ?? '';

async function getUserId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id || DEFAULT_USER_ID;
}

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);
        const { id } = await params;

        const { data: wallet, error } = await supabase
            .from('bank_wallets')
            .select('*')
            .eq('id', id)
            .eq('user_id', userId)
            .single();

        if (error || !wallet) return NextResponse.json({ error: 'Wallet não encontrada' }, { status: 404 });

        const balance = await getWalletBalance(id, supabase);
        return NextResponse.json({ ...wallet, balance });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function PATCH(request: NextRequest, { params }: Params) {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);
        const { id } = await params;
        const body = await request.json();

        const updates: Record<string, any> = {};
        if (body.name) updates.name = body.name.trim();
        if (body.color) updates.color = body.color;
        if (body.icon) updates.icon = body.icon;

        if (Object.keys(updates).length === 0) {
            return NextResponse.json({ error: 'Nenhum campo para atualizar' }, { status: 400 });
        }

        const { data, error } = await supabase
            .from('bank_wallets')
            .update(updates)
            .eq('id', id)
            .eq('user_id', userId)
            .select()
            .single();

        if (error) throw error;
        if (!data) return NextResponse.json({ error: 'Wallet não encontrada' }, { status: 404 });

        return NextResponse.json(data);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);
        const { id } = await params;

        // Verifica se a wallet pertence ao usuário
        const { data: wallet, error: walletError } = await supabase
            .from('bank_wallets')
            .select('id')
            .eq('id', id)
            .eq('user_id', userId)
            .single();

        if (walletError || !wallet) {
            return NextResponse.json({ error: 'Wallet não encontrada' }, { status: 404 });
        }

        // Cascade: remove todas as transações vinculadas à wallet antes de desativá-la
        const { error: txError } = await supabase
            .from('transactions')
            .delete()
            .eq('wallet_id', id)
            .eq('user_id', userId);

        if (txError) throw txError;

        // Soft-delete da wallet
        const { error } = await supabase
            .from('bank_wallets')
            .update({ is_active: false })
            .eq('id', id)
            .eq('user_id', userId);

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
