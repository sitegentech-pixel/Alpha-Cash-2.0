import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
    try {
        const supabase = await createClient();
        const { data: { session } } = await supabase.auth.getSession();

        let userId: string;

        if (session) {
            userId = session.user.id;
        } else {
            console.warn('[AI API /clear] No session found, using fallback user ID');
            const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';
            const { data: existingAccounts } = await supabase.from('accounts').select('user_id').limit(1);
            userId = existingAccounts && existingAccounts.length > 0 ? existingAccounts[0].user_id : DEFAULT_USER_ID;
        }

        // Delete all conversation entries for this user
        const { error } = await supabase
            .from('ai_conversations')
            .delete()
            .eq('user_id', userId);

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
