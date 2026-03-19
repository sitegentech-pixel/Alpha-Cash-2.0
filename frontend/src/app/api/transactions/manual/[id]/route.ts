import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const DEFAULT_USER_ID = process.env.DEFAULT_USER_ID ?? '';

async function getUserId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id || DEFAULT_USER_ID;
}

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);
        const { id } = await params;
        const body = await request.json();

        const { data: existing } = await supabase
            .from('transactions')
            .select('id, is_manual')
            .eq('id', id)
            .eq('user_id', userId)
            .is('deleted_at', null)
            .single();

        if (!existing) return NextResponse.json({ error: 'Transação não encontrada' }, { status: 404 });
        if (!existing.is_manual) {
            return NextResponse.json({ error: 'Apenas transações manuais podem ser editadas aqui' }, { status: 403 });
        }

        const updates: Record<string, any> = {
            updated_at: new Date().toISOString(),
            updated_by: userId,
        };
        if (body.description !== undefined) updates.description = body.description;
        if (body.amount !== undefined) updates.amount = Math.abs(Number(body.amount));
        if (body.date !== undefined) updates.date = body.date;
        if (body.category !== undefined) updates.category = body.category;
        if (body.type !== undefined) updates.type = body.type;

        const { data, error } = await supabase
            .from('transactions')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        return NextResponse.json({ success: true, transaction: data });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
    try {
        const supabase = await createClient();
        const userId = await getUserId(supabase);
        const { id } = await params;

        const { data: existing } = await supabase
            .from('transactions')
            .select('id, is_manual')
            .eq('id', id)
            .eq('user_id', userId)
            .is('deleted_at', null)
            .single();

        if (!existing) return NextResponse.json({ error: 'Transação não encontrada' }, { status: 404 });
        if (!existing.is_manual) {
            return NextResponse.json({ error: 'Apenas transações manuais podem ser removidas aqui' }, { status: 403 });
        }

        const { error } = await supabase
            .from('transactions')
            .update({ deleted_at: new Date().toISOString(), updated_by: userId })
            .eq('id', id);

        if (error) throw error;
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
