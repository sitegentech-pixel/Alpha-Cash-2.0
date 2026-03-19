import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

export async function POST(req: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { category, monthlyLimit } = await req.json();

        if (!category || typeof monthlyLimit !== 'number' || monthlyLimit <= 0) {
            return NextResponse.json({ error: 'Dados inválidos: category e monthlyLimit (> 0) são obrigatórios' }, { status: 400 });
        }

        const { data, error } = await supabaseAdmin
            .from('spending_alerts')
            .insert({
                user_id: auth.userId,
                category,
                monthly_limit: monthlyLimit
            })
            .select()
            .single();

        if (error) {
            if (error.code === '23505') {
                return NextResponse.json({ error: 'Alerta para essa categoria já existe' }, { status: 400 });
            }
            throw error;
        }

        return NextResponse.json({ alert: data }, { status: 201 });
    } catch (error: any) {
        console.error('Error creating alert:', error);
        return NextResponse.json({ error: 'Failed to create alert', details: error.message }, { status: 500 });
    }
}
