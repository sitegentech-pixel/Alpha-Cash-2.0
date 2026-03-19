
import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { createAuthClient } from '@/lib/api-logic/supabase-admin';

export const runtime = 'nodejs';

interface MonthlyData {
    month: number;
    credits: number;
    debits: number;
    surplus: number;
    count: number;
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const yearParam = searchParams.get('year') || new Date().getFullYear().toString();
        const year = parseInt(yearParam);

        const session = await getSessionToken();
        if (!session) {
            return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
        }

        const startDate = `${year}-01-01`;
        const endDate = `${year}-12-31`;

        const authClient = createAuthClient(session.token);

        const { data: transactions, error } = await authClient
            .from('transactions')
            .select('id, amount, type, date, account_id, is_internal_transfer')
            .eq('user_id', session.userId)
            .gte('date', startDate)
            .lte('date', endDate)
            .order('date', { ascending: true });

        if (error) throw error;

        // Initialize 12 months
        const monthsData = Array.from({ length: 12 }, (_, i) => ({
            month: i + 1,
            credits: 0,
            debits: 0,
            surplus: 0,
            count: 0
        }));

        let yearAccumulator = 0;
        let totalTransactionCount = 0;
        const dailyActivity: Record<string, { count: number; value: number }> = {};

        transactions?.forEach(tx => {
            // Skip explicitly marked internal transfers
            if (tx.is_internal_transfer) return;
            // Skip TRANSFER type
            if (tx.type === 'TRANSFER') return;

            const dateStr = tx.date;
            const date = new Date(tx.date);
            const monthIndex = date.getMonth(); // 0-11

            let val = Number(tx.amount);

            // CREDIT and ADJUSTMENT are income; DEBIT is expense
            if (tx.type === 'CREDIT' || tx.type === 'ADJUSTMENT') {
                // Ensure positive
                if (val < 0) val = Math.abs(val);
                monthsData[monthIndex].credits += val;
                monthsData[monthIndex].surplus += val;
            } else if (tx.type === 'DEBIT') {
                const absVal = Math.abs(val);
                monthsData[monthIndex].debits += absVal;
                monthsData[monthIndex].surplus -= absVal;
            } else {
                return; // Unknown type, skip
            }

            monthsData[monthIndex].count += 1;
            yearAccumulator += monthsData[monthIndex].surplus - (monthsData[monthIndex].surplus - (tx.type === 'DEBIT' ? -Math.abs(val) : Math.abs(val)));
            totalTransactionCount += 1;

            // Daily Activity for Heatmap
            if (!dailyActivity[dateStr]) {
                dailyActivity[dateStr] = { count: 0, value: 0 };
            }
            dailyActivity[dateStr].count += 1;
            dailyActivity[dateStr].value += Math.abs(val);
        });

        // Recalculate yearAccumulator from monthsData (more reliable)
        yearAccumulator = monthsData.reduce((sum, m) => sum + m.surplus, 0);

        const days = Object.entries(dailyActivity).map(([date, data]) => ({
            date,
            count: data.count,
            value: data.value
        }));

        return NextResponse.json({
            year,
            months: monthsData,
            days,
            totalResult: yearAccumulator,
            totalCount: totalTransactionCount
        });

    } catch (error: any) {
        console.error('[/api/dashboard/annual]', error);
        return NextResponse.json({
            error: error.message,
            details: JSON.stringify(error)
        }, { status: 500 });
    }
}
