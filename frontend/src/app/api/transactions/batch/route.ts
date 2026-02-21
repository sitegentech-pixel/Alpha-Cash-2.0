import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function PATCH(request: NextRequest) {
    try {
        const supabase = await createClient();
        const { ids, updates } = await request.json();

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return NextResponse.json({ error: 'Nenhum ID fornecido' }, { status: 400 });
        }

        const { error } = await supabase
            .from('transactions')
            .update(updates)
            .in('id', ids);

        if (error) throw error;

        return NextResponse.json({ success: true, updatedCount: ids.length });
    } catch (error: any) {
        console.error('Error in batch update:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
