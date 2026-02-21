import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET() {
    const supabase = await createClient();

    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return NextResponse.json({ years: [] });
        }

        const { data: transactions } = await supabase
            .from('transactions')
            .select('date')
            .eq('user_id', user.id)
            .order('date', { ascending: true });

        if (!transactions || transactions.length === 0) {
            return NextResponse.json({ years: [new Date().getFullYear()] });
        }

        // Extrair anos únicos
        const years = [...new Set(
            transactions.map(t => parseInt(t.date.substring(0, 4)))
        )].sort((a, b) => b - a); // Ordem decrescente

        return NextResponse.json({ years });

    } catch (error) {
        console.error('Error fetching years:', error);
        return NextResponse.json({ years: [new Date().getFullYear()] });
    }
}
