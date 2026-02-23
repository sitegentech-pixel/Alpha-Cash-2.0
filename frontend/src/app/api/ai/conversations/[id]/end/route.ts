import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> | { id: string } }) {
    try {
        const resolvedParams = await params;
        const id = resolvedParams.id;
        const supabase = await createClient();
        const { data: { session } } = await supabase.auth.getSession();

        let userId: string;
        let token: string | undefined;

        if (session) {
            userId = session.user.id;
            token = session.access_token;
        } else {
            console.warn('[AI API /end] No session found, using fallback user ID');
            const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';
            const { data: existingAccounts } = await supabase.from('accounts').select('user_id').limit(1);
            userId = existingAccounts && existingAccounts.length > 0 ? existingAccounts[0].user_id : DEFAULT_USER_ID;
            token = '';
        }

        const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'x-user-id': userId
        };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(`${BACKEND_URL}/ai/conversations/${id}/end`, {
            method: 'POST',
            headers
        });

        const data = await response.json();
        return NextResponse.json(data, { status: response.status });
    } catch (error: any) {
        console.error('API Error in /api/ai/conversations/[id]/end:', error);
        return NextResponse.json({ error: 'Failed to proxy request', details: error.message }, { status: 500 });
    }
}
