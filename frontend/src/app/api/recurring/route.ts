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
            .from('recurring_transactions')
            .select('*, bank_wallets(name, color, icon)')
            .eq('user_id', userId)
            .eq('is_active', true)
            .order('next_occurrence', { ascending: true });

        if (error) throw error;
        return NextResponse.json(data ?? []);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);
        const body = await request.json();
        const { description, amount, type, category, frequency, start_date, end_date, wallet_id } = body;

        if (!description || !amount || !type || !frequency || !start_date || !wallet_id) {
            return NextResponse.json(
                { error: 'Campos obrigatórios: description, amount, type, frequency, start_date, wallet_id' },
                { status: 400 }
            );
        }

        const { data, error } = await supabase
            .from('recurring_transactions')
            .insert({
                user_id: userId,
                wallet_id,
                description: description.trim(),
                amount: Math.abs(Number(amount)),
                type,
                category: category ?? null,
                frequency,
                start_date,
                end_date: end_date ?? null,
                next_occurrence: start_date,
            })
            .select()
            .single();

        if (error) throw error;
        return NextResponse.json(data, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
