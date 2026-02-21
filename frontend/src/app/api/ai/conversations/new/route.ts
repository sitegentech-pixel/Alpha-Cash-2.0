import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

        const response = await fetch(`${BACKEND_URL}/ai/conversations/new`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`
            },
            body: JSON.stringify(body)
        });

        const data = await response.json();
        return NextResponse.json(data, { status: response.status });
    } catch (error: any) {
        console.error('API Error in /api/ai/conversations/new:', error);
        return NextResponse.json({ error: 'Failed to proxy request', details: error.message }, { status: 500 });
    }
}
