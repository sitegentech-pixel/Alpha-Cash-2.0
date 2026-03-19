import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
    const { id } = await props.params;
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { monthlyLimit } = await request.json();

        const { data, error } = await supabaseAdmin
            .from('spending_alerts')
            .update({ monthly_limit: monthlyLimit })
            .eq('id', id)
            .eq('user_id', auth.userId)
            .select()
            .single();

        if (error) throw error;
        return NextResponse.json({ alert: data });
    } catch (error: any) {
        return NextResponse.json({ error: 'Failed to update alert', details: error.message }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
    const { id } = await props.params;
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { error } = await supabaseAdmin
            .from('spending_alerts')
            .delete()
            .eq('id', id)
            .eq('user_id', auth.userId);

        if (error) throw error;
        return new NextResponse(null, { status: 204 });
    } catch (error: any) {
        return NextResponse.json({ error: 'Failed to delete alert', details: error.message }, { status: 500 });
    }
}
