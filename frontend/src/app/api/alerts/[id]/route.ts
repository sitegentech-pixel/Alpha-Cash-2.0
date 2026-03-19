import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { id } = await params;
        const { monthlyLimit } = await req.json();

        if (typeof monthlyLimit !== 'number' || monthlyLimit <= 0) {
            return NextResponse.json({ error: 'monthlyLimit deve ser um número positivo' }, { status: 400 });
        }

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
        console.error('Error updating alert:', error);
        return NextResponse.json({ error: 'Failed to update alert', details: error.message }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { id } = await params;

        const { error } = await supabaseAdmin
            .from('spending_alerts')
            .delete()
            .eq('id', id)
            .eq('user_id', auth.userId);

        if (error) throw error;

        return new NextResponse(null, { status: 204 });
    } catch (error: any) {
        console.error('Error deleting alert:', error);
        return NextResponse.json({ error: 'Failed to delete alert', details: error.message }, { status: 500 });
    }
}
