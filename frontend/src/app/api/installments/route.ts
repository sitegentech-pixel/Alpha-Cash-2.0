import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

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
        const { description, total_amount, num_installments, first_due_date, wallet_id, category } = body;

        if (!description || !total_amount || !num_installments || !first_due_date || !wallet_id) {
            return NextResponse.json(
                { error: 'Campos obrigatórios: description, total_amount, num_installments, first_due_date, wallet_id' },
                { status: 400 }
            );
        }

        if (num_installments < 1 || num_installments > 60) {
            return NextResponse.json({ error: 'Número de parcelas deve ser entre 1 e 60' }, { status: 400 });
        }

        const installmentAmount = parseFloat((Number(total_amount) / num_installments).toFixed(2));

        const { data: installment, error: instError } = await supabase
            .from('installments')
            .insert({ user_id: userId, wallet_id, description: description.trim(), total_amount: Number(total_amount), num_installments, first_due_date, category: category ?? null })
            .select()
            .single();

        if (instError) throw instError;

        const transactionsToInsert = Array.from({ length: num_installments }, (_, i) => {
            const dueDate = new Date(first_due_date);
            dueDate.setMonth(dueDate.getMonth() + i);
            const dueDateStr = dueDate.toISOString().split('T')[0];
            return {
                user_id: userId,
                wallet_id,
                account_id: null,
                amount: installmentAmount,
                type: 'DEBIT' as const,
                date: dueDateStr,
                month: dueDateStr.substring(0, 7),
                bank: 'manual',
                description: `${description.trim()} (${i + 1}/${num_installments})`,
                category: category ?? null,
                is_manual: true,
                created_by: userId,
                external_id: `installment-${installment.id}-${i + 1}`,
            };
        });

        const { data: inserted, error: txError } = await supabase
            .from('transactions')
            .insert(transactionsToInsert)
            .select('id, date, amount');

        if (txError) throw txError;

        const links = (inserted ?? []).map((tx, i) => ({
            installment_id: installment.id,
            transaction_id: tx.id,
            installment_number: i + 1,
            amount: installmentAmount,
            due_date: tx.date,
            status: 'pending',
        }));

        await supabase.from('installment_transactions').insert(links);

        return NextResponse.json({ success: true, installment_id: installment.id, transactions_created: inserted?.length ?? 0 }, { status: 201 });
    } catch (error: any) {
        console.error('[POST /api/installments]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function GET() {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);

        const { data, error } = await supabase
            .from('installments')
            .select('*, bank_wallets(name, color)')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        return NextResponse.json(data ?? []);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
