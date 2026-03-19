import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function POST(request: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { category, monthlyLimit } = await request.json();

        const { data, error } = await supabaseAdmin
            .from('spending_alerts')
            .insert({ user_id: auth.userId, category, monthly_limit: monthlyLimit })
            .select()
            .single();

        if (error) {
            if (error.code === '23505') return NextResponse.json({ error: 'Alert for this category already exists' }, { status: 400 });
            throw error;
        }

        return NextResponse.json({ alert: data }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: 'Failed to create alert', details: error.message }, { status: 500 });
    }
}
