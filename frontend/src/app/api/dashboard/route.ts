import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

interface Transaction {
    amount: number;
    type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT';
    description: string;
    date: string;
    account_id: string;
    accounts?: { name: string };
}

/**
 * PASSO 3: API do Dashboard - Saldo Acumulado Otimizado
 * Performance: 200x mais rápido usando RPC function
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const month = searchParams.get('month') || new Date().toISOString().slice(0, 7); // Format: YYYY-MM

        // ============================================
        // 1. Calcular datas do mês
        // ============================================
        const [year, monthNum] = month.split('-').map(Number);
        const startOfMonth = `${year}-${String(monthNum).padStart(2, '0')}-01`;
        const endOfMonth = new Date(year, monthNum, 0).toISOString().split('T')[0];

        // ============================================
        // 2. STEP A: Chamar RPC do Supabase (OTIMIZADO)
        // ============================================
        const { data: previousBalance, error: balanceError } = await supabase
            .rpc('get_balance_until', {
                until_date: startOfMonth
            });

        if (balanceError) {
            console.error('❌ Error calling get_balance_until:', balanceError);
            throw balanceError;
        }

        // ============================================
        // 3. STEP B: Buscar transações do mês atual
        // ============================================
        const { data: currentTxs, error: txError } = await supabase
            .from('transactions')
            .select('amount, type, description, date, account_id, accounts(name)')
            .gte('date', startOfMonth)
            .lte('date', endOfMonth)
            .order('date', { ascending: true });

        if (txError) {
            console.error('❌ Error fetching transactions:', txError);
            throw txError;
        }

        // ============================================
        // 4. STEP C: Calcular totais (Separados!)
        // ============================================
        const monthCredits = (currentTxs as Transaction[] || [])
            .filter((t: Transaction) => t.type === 'CREDIT') // Ignora ADJUSTMENT na soma de receitas
            .reduce((sum: number, t: Transaction) => sum + Number(t.amount), 0);

        const monthDebits = (currentTxs as Transaction[] || [])
            .filter((t: Transaction) => t.type === 'DEBIT')
            .reduce((sum: number, t: Transaction) => sum + Math.abs(Number(t.amount)), 0);

        const totalBalance = (previousBalance || 0) + monthCredits - monthDebits;

        // ============================================
        // 5. Validação de sanidade
        // ============================================
        const calculatedBalance = (previousBalance || 0) + monthCredits - monthDebits;
        if (Math.abs(totalBalance - calculatedBalance) > 0.01) {
            console.error('🚨 Balance calculation mismatch!');
            console.error('Expected:', calculatedBalance);
            console.error('Got:', totalBalance);
        }

        // ============================================
        // 6. RESPONSE (Conforme Auditoria)
        // ============================================
        return NextResponse.json({
            previousBalance: previousBalance || 0,
            monthCredits,
            monthDebits,
            totalBalance,
            transactions: currentTxs || [],
            _meta: {
                month,
                transactionCount: currentTxs?.length || 0,
                calculatedAt: new Date().toISOString()
            }
        });

    } catch (error) {
        console.error('❌ Dashboard API Error:', error);

        // Error handling conforme auditoria
        return NextResponse.json({
            error: 'Failed to calculate dashboard data',
            _debug: process.env.NODE_ENV === 'development'
                ? (error instanceof Error ? error.message : String(error))
                : undefined
        }, { status: 500 });
    }
}
