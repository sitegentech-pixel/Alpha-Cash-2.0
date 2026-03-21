import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID ?? '';

async function getUserId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id || DEFAULT_USER_ID;
}

type Params = { params: Promise<{ name: string }> };

/**
 * DELETE /api/banks/[name]
 * Deletes a fixed bank account (inter, picpay, nubank, pluxee) and ALL its transactions.
 * The [name] is the bank identifier used in the `bank` column of transactions.
 */
export async function DELETE(_req: NextRequest, { params }: Params) {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);
        const { name } = await params;

        if (!name) {
            return NextResponse.json({ error: 'Bank name is required' }, { status: 400 });
        }

        // Normaliza: remove acentos e converte para minúsculas (ex: "Itaú" → "itau")
        const bankName = decodeURIComponent(name)
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');

        // Step 1: Find the account(s) for this bank + user
        const { data: accounts, error: accErr } = await supabase
            .from('accounts')
            .select('id')
            .eq('user_id', userId)
            .ilike('name', `%${bankName}%`);

        if (accErr) throw accErr;

        const accountIds = (accounts ?? []).map((a: { id: string }) => a.id);

        // Step 2: Delete all transactions linked to this bank name OR account_ids
        let txQuery = supabase
            .from('transactions')
            .delete()
            .eq('user_id', userId)
            .ilike('bank', bankName);

        const { error: txErr } = await txQuery;
        if (txErr) throw txErr;

        // Also delete by account_id if found
        if (accountIds.length > 0) {
            const { error: txErr2 } = await supabase
                .from('transactions')
                .delete()
                .eq('user_id', userId)
                .in('account_id', accountIds);
            if (txErr2) throw txErr2;
        }

        // Step 3: Delete the account records
        if (accountIds.length > 0) {
            const { error: accDelErr } = await supabase
                .from('accounts')
                .delete()
                .in('id', accountIds)
                .eq('user_id', userId);
            if (accDelErr) throw accDelErr;
        }

        return NextResponse.json({ success: true, deletedAccounts: accountIds.length });
    } catch (error: any) {
        console.error('[DELETE /api/banks/[name]]', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
