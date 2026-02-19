import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
    try {
        const supabase = await createClient();

        // Delete all conversation entries
        const { error } = await supabase
            .from('ai_conversations')
            .delete()
            .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all rows

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('Error clearing conversations:', error);
        return NextResponse.json(
            { error: 'Falha ao limpar conversas', details: error.message },
            { status: 500 }
        );
    }
}
