import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { wouldOverdraw } from '@/lib/api-logic/wallet-balance';
import { isDuplicate } from '@/lib/api-logic/transaction-similarity';
import { randomUUID } from 'crypto';

export const runtime = 'nodejs';

const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID ?? '';

async function getUserId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id || DEFAULT_USER_ID;
}

export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);
        const body = await request.json();
        const { amount, type, date, description, category, wallet_id } = body;

        if (!amount || !type || !date || !description || !wallet_id) {
            return NextResponse.json(
                { error: 'Campos obrigatórios: amount, type, date, description, wallet_id' },
                { status: 400 }
            );
        }

        if (!['CREDIT', 'DEBIT'].includes(type)) {
            return NextResponse.json({ error: 'Tipo inválido. Use CREDIT ou DEBIT' }, { status: 400 });
        }

        if (type === 'DEBIT') {
            const { overdrawn, currentBalance } = await wouldOverdraw(wallet_id, amount, supabase);
            if (overdrawn) {
                return NextResponse.json(
                    { error: 'Saldo insuficiente', currentBalance, required: Math.abs(amount) },
                    { status: 400 }
                );
            }
        }

        const { data: nearby } = await supabase
            .from('transactions')
            .select('amount, description, date')
            .eq('user_id', userId)
            .gte('date', new Date(new Date(date).getTime() - 86400000).toISOString().split('T')[0])
            .lte('date', new Date(new Date(date).getTime() + 86400000).toISOString().split('T')[0])
            .is('deleted_at', null);

        const duplicate = (nearby ?? []).find(tx =>
            isDuplicate(
                { date, amount: Number(amount), description },
                { date: tx.date, amount: Number(tx.amount), description: tx.description }
            )
        );

        if (duplicate) {
            return NextResponse.json(
                { error: 'Transação similar já existe. Verifique se não está duplicando um lançamento.' },
                { status: 409 }
            );
        }

        // 1. Buscar account_id da wallet
        const { data: wallet, error: walletError } = await supabase
            .from('bank_wallets')
            .select('account_id, name')
            .eq('id', wallet_id)
            .eq('user_id', userId)
            .single();

        if (walletError || !wallet) {
            return NextResponse.json({ error: 'Wallet não encontrada' }, { status: 400 });
        }

        if (!wallet.account_id) {
            return NextResponse.json({ error: 'Wallet não possui account vinculado. Recrie a wallet.' }, { status: 400 });
        }

        console.log('✅ Wallet encontrada:', wallet.name, '| Account:', wallet.account_id);

        const { data, error } = await supabase
            .from('transactions')
            .insert({
                user_id: userId,
                account_id: wallet.account_id,
                wallet_id,
                amount: Math.abs(Number(amount)),
                type,
                date,
                month: date.substring(0, 7),
                bank: 'manual',
                description: description.trim(),
                category: category ?? null,
                is_manual: true,
                created_by: userId,
                external_id: `manual-${randomUUID()}`,
            })
            .select()
            .single();

        if (error) throw error;

        return NextResponse.json({ success: true, transaction: data }, { status: 201 });
    } catch (error: any) {
        console.error('[POST /api/transactions/manual]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
