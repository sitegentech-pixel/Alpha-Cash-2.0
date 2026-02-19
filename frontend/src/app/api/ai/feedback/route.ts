import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { entryId, rating, feedbackText } = body;

        if (!entryId || !rating) {
            return NextResponse.json({ error: 'entryId and rating required' }, { status: 400 });
        }

        const supabase = await createClient();

        const { error } = await supabase
            .from('ai_feedback')
            .insert({
                conversation_entry_id: entryId,
                rating,
                feedback_text: feedbackText || null,
                created_at: new Date().toISOString()
            });

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error saving feedback:', error);
        return NextResponse.json(
            { error: 'Falha ao salvar feedback', details: error.message },
            { status: 500 }
        );
    }
}
