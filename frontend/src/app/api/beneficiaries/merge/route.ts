import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// POST /api/beneficiaries/merge — Merge duplicate beneficiaries (atomic RPC)
export async function POST(request: Request) {
    const supabase = await createClient();
    const { sourceId, targetId } = await request.json();

    if (!sourceId || !targetId) {
        return NextResponse.json({ error: 'sourceId and targetId are required' }, { status: 400 });
    }

    if (sourceId === targetId) {
        return NextResponse.json({ error: 'Cannot merge beneficiary into itself' }, { status: 400 });
    }

    try {
        const { data, error } = await supabase.rpc('merge_beneficiaries', {
            p_source_id: sourceId,
            p_target_id: targetId,
        });

        if (error) throw error;

        return NextResponse.json({ success: true, result: data });
    } catch (error: any) {
        console.error('Error merging beneficiaries:', error);
        return NextResponse.json(
            { error: 'Failed to merge beneficiaries', details: error.message },
            { status: 500 }
        );
    }
}
