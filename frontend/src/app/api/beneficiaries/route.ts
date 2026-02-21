import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);

        const search = searchParams.get('search') || '';
        const type = searchParams.get('type') || 'all';
        const category = searchParams.get('category') || 'all';
        const sort = searchParams.get('sort') || 'amount';

        let query = supabase
            .from('beneficiaries')
            .select('*')
            .eq('is_merged', false);

        if (search) {
            query = query.ilike('name', `%${search}%`);
        }

        if (type !== 'all') {
            query = query.eq('type', type);
        }

        if (category !== 'all') {
            query = query.eq('default_category', category);
        }

        switch (sort) {
            case 'name':
                query = query.order('is_favorite', { ascending: false }).order('name', { ascending: true });
                break;
            case 'frequency':
                query = query.order('is_favorite', { ascending: false }).order('total_transactions', { ascending: false });
                break;
            case 'amount':
            default:
                query = query.order('is_favorite', { ascending: false }).order('total_amount', { ascending: false });
                break;
        }

        const { data, error } = await query;

        if (error) throw error;

        return NextResponse.json({ beneficiaries: data || [] });
    } catch (error: any) {
        console.error('Error fetching beneficiaries:', error);
        return NextResponse.json({ error: 'Failed to fetch beneficiaries' }, { status: 500 });
    }
}
