import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

const DEFAULT_CONFIG = { personality: 'pure', capabilities: [], autoAnalyze: true };

export async function GET(req: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { data, error } = await supabaseAdmin
            .from('user_profiles')
            .select('chat_config')
            .eq('user_id', auth.userId)
            .single();

        if (error) return NextResponse.json(DEFAULT_CONFIG);

        return NextResponse.json(data?.chat_config || DEFAULT_CONFIG);
    } catch (error) {
        console.error('Error fetching chat config:', error);
        return NextResponse.json(DEFAULT_CONFIG);
    }
}

export async function POST(req: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const config = await req.json();

        const { error } = await supabaseAdmin
            .from('user_profiles')
            .update({ chat_config: config })
            .eq('user_id', auth.userId);

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error saving chat config:', error);
        return NextResponse.json({ error: 'Failed to save config', details: error.message }, { status: 500 });
    }
}
