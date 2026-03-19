import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            console.warn('[Profiles API /me GET] No session found');
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const token = session.access_token;
        const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

        const response = await fetch(`${BACKEND_URL}/api/profiles/me`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();
        return NextResponse.json(data, { status: response.status });
    } catch (error: any) {
        console.error('API Error in /api/profiles/me (GET):', error);
        return NextResponse.json({ error: 'Failed to proxy request', details: error.message }, { status: 500 });
    }
}

export async function PATCH(req: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            console.warn('[Profiles API /me PATCH] No session found');
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const token = session.access_token;
        const body = await req.json();
        const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

        const response = await fetch(`${BACKEND_URL}/api/profiles/me`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(body)
        });

        const data = await response.json();
        return NextResponse.json(data, { status: response.status });
    } catch (error: any) {
        console.error('API Error in /api/profiles/me (PATCH):', error);
        return NextResponse.json({ error: 'Failed to proxy request', details: error.message }, { status: 500 });
    }
}
