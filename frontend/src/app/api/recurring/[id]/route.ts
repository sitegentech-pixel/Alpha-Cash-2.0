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

        const updates: Record<string, any> = {};
        if (body.description) updates.description = body.description.trim();
        if (body.amount) updates.amount = Math.abs(Number(body.amount));
        if (body.type) updates.type = body.type;
        if (body.category !== undefined) updates.category = body.category;
        if (body.frequency) updates.frequency = body.frequency;
        if (body.end_date !== undefined) updates.end_date = body.end_date;
        if (body.next_occurrence) updates.next_occurrence = body.next_occurrence;

        const { data, error } = await supabase
            .from('recurring_transactions')
            .update(updates)
            .eq('id', id)
            .eq('user_id', userId)
            .select()
            .single();

        if (error) throw error;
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

        const { error } = await supabase
            .from('recurring_transactions')
            .update({ is_active: false })
            .eq('id', id)
            .eq('user_id', userId);

        if (error) throw error;
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
