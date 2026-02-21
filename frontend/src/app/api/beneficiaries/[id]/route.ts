import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// PATCH /api/beneficiaries/[id] — Update beneficiary (uses RPC for atomic category change)
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
    const { id } = await params;
    const body = await request.json();

    try {
        // If changing default_category → use atomic RPC
        if (body.default_category !== undefined) {
            const { data, error } = await supabase.rpc('update_beneficiary_category', {
                target_beneficiary_id: id,
                new_default_category: body.default_category,
                force_update: body.force_update || false
            });

            if (error) throw error;

            return NextResponse.json({
                success: true,
                result: data,
            });
        }

        // Otherwise, standard field update
        const updates: Record<string, any> = {};
        if (body.display_name !== undefined) updates.display_name = body.display_name;
        if (body.type !== undefined) updates.type = body.type;
        if (body.notes !== undefined) updates.notes = body.notes;
        if (body.tags !== undefined) updates.tags = body.tags;

        if (Object.keys(updates).length === 0) {
            return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
        }

        const { data, error } = await supabase
            .from('beneficiaries')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;

        return NextResponse.json({ success: true, beneficiary: data });
    } catch (error: any) {
        console.error('Error updating beneficiary:', error);
        return NextResponse.json(
            { error: 'Failed to update beneficiary', details: error.message },
            { status: 500 }
        );
    }
}

// GET /api/beneficiaries/[id] — Get single beneficiary with stats
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
    const { id } = await params;

    try {
        const { data, error } = await supabase
            .from('beneficiaries')
            .select('*')
            .eq('id', id)
            .single();

        if (error) throw error;

        return NextResponse.json({ beneficiary: data });
    } catch (error: any) {
        return NextResponse.json({ error: 'Beneficiary not found' }, { status: 404 });
    }
}
