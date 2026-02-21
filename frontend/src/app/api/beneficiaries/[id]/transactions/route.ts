import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET /api/beneficiaries/[id]/transactions — Transaction history for a beneficiary
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    try {
        const { data, error } = await supabase
            .from('transactions')
            .select('id, date, description, amount, type, category, category_override, is_internal_transfer, accounts(name)')
            .eq('beneficiary_id', id)
            .order('date', { ascending: false })
            .limit(limit);

        if (error) throw error;

        return NextResponse.json({ transactions: data || [] });
    } catch (error: any) {
        console.error('Error fetching beneficiary transactions:', error);
        return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 });
    }
}
