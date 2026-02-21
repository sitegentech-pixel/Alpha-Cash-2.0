import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// POST /api/beneficiaries/[id]/favorite — Toggle favorite
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const supabase = await createClient();
    const { id } = await params;

    try {
        // Get current state
        const { data: current, error: fetchError } = await supabase
            .from('beneficiaries')
            .select('is_favorite')
            .eq('id', id)
            .single();

        if (fetchError) throw fetchError;

        // Toggle
        const { error } = await supabase
            .from('beneficiaries')
            .update({ is_favorite: !current.is_favorite })
            .eq('id', id);

        if (error) throw error;

        return NextResponse.json({
            success: true,
            is_favorite: !current.is_favorite,
        });
    } catch (error: any) {
        console.error('Error toggling favorite:', error);
        return NextResponse.json({ error: 'Failed to toggle favorite' }, { status: 500 });
    }
}
