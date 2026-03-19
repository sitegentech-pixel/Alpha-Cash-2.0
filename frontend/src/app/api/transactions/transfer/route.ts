import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { wouldOverdraw } from '@/lib/api-logic/wallet-balance';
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
        const { amount, date, from_wallet_id, to_wallet_id, description = 'Transferência entre contas' } = body;

        if (!amount || !date || !from_wallet_id || !to_wallet_id) {
            return NextResponse.json(
                { error: 'Campos obrigatórios: amount, date, from_wallet_id, to_wallet_id' },
                { status: 400 }
            );
        }

        if (from_wallet_id === to_wallet_id) {
            return NextResponse.json({ error: 'Conta de origem e destino devem ser diferentes' }, { status: 400 });
        }

        const { overdrawn, currentBalance } = await wouldOverdraw(from_wallet_id, amount, supabase);
        if (overdrawn) {
            return NextResponse.json(
                { error: 'Saldo insuficiente na conta de origem', currentBalance, required: Math.abs(amount) },
                { status: 400 }
            );
        }

        const pairId = randomUUID();
        const debitId = randomUUID();
        const creditId = randomUUID();

        const base = {
            user_id: userId,
            account_id: null,
            amount: Math.abs(Number(amount)),
            date,
            month: date.substring(0, 7),
            bank: 'manual',
            description,
            is_manual: true,
            is_internal_transfer: true,
            created_by: userId,
        };

        const { error: insertError } = await supabase
            .from('transactions')
            .insert([
                { ...base, id: debitId, wallet_id: from_wallet_id, type: 'DEBIT', paired_with: creditId, external_id: `transfer-debit-${pairId}` },
                { ...base, id: creditId, wallet_id: to_wallet_id, type: 'CREDIT', paired_with: debitId, external_id: `transfer-credit-${pairId}` },
            ]);

        if (insertError) throw insertError;

        return NextResponse.json({ success: true, debit_id: debitId, credit_id: creditId }, { status: 201 });
    } catch (error: any) {
        console.error('[POST /api/transactions/transfer]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
