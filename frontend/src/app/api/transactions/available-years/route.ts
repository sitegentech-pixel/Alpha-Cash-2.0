import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
            return NextResponse.json({ years: [new Date().getFullYear()] });
        }

        const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

        const response = await fetch(`${BACKEND_URL}/transactions/available-years`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`
            }
        });

        const data = await response.json();
        return NextResponse.json(data, { status: response.status });
    } catch (error: any) {
        console.error('API Error in /api/transactions/available-years:', error);
        return NextResponse.json({ years: [new Date().getFullYear()] }, { status: 500 });
    }
}
