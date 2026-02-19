
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const runtime = 'nodejs';

interface MonthlyData {
    month: number;
    credits: number;
    debits: number;
    surplus: number;
    accumulator: number; // Running balance context
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const yearParam = searchParams.get('year') || new Date().getFullYear().toString();
        const year = parseInt(yearParam);

        // Fetch transactions for the entire year
        const startDate = `${year}-01-01`;
        const endDate = `${year}-12-31`;

        const { data: transactions, error } = await supabase
            .from('transactions')
            .select('id, amount, type, date, bank, account_id, is_internal_transfer')
            .gte('date', startDate)
            .lte('date', endDate)
            .order('date', { ascending: true });

        if (error) throw error;

        // Reuse Transfer Detection Logic (Simplified for Annual Scope)
        // Ideally this logic should be a shared utility function, but for now we duplicate
        // the lightweight heuristic for identifying untagged transfers.
        const potentialTransfers = new Set<string>();
        const txByAmount: Record<number, any[]> = {};

        transactions?.forEach((tx: any) => {
            const amt = Math.abs(Number(tx.amount));
            if (!txByAmount[amt]) txByAmount[amt] = [];
            txByAmount[amt].push(tx);
        });

        Object.values(txByAmount).forEach(group => {
            if (group.length < 2) return;
            for (let i = 0; i < group.length; i++) {
                for (let j = i + 1; j < group.length; j++) {
                    const t1 = group[i];
                    const t2 = group[j];
                    const t1Val = Number(t1.amount);
                    const t2Val = Number(t2.amount);
                    // Check opposite signs/types
                    const isOpposite = (t1.type !== t2.type) || (t1Val * t2Val < 0);

                    if (isOpposite) {
                        const d1 = new Date(t1.date).getTime();
                        const d2 = new Date(t2.date).getTime();
                        if (Math.abs(d1 - d2) / 36e5 < 24) {
                            potentialTransfers.add(t1.id);
                            potentialTransfers.add(t2.id);
                        }
                    }
                }
            }
        });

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
            if (tx.is_internal_transfer) return; // Skip explicitly marked transfers

            const dateStr = tx.date; // already YYYY-MM-DD
            const date = new Date(tx.date);
            const monthIndex = date.getMonth(); // 0-11

            let val = Number(tx.amount);

            // Normalize signs based on type
            if (tx.type === 'DEBIT' && val > 0) val = -val;
            if (tx.type === 'CREDIT' && val < 0) val = -val;

            // Check for potential unmarked transfers (heuristics)
            const isPotentialTransfer = tx.type === 'TRANSFER' || potentialTransfers.has(tx.id);

            if (!isPotentialTransfer) {
                if (val > 0) monthsData[monthIndex].credits += val;
                if (val < 0) monthsData[monthIndex].debits += Math.abs(val);
                monthsData[monthIndex].surplus += val;
                monthsData[monthIndex].count += 1;

                yearAccumulator += val;
                totalTransactionCount += 1;

                // Daily Activity for Heatmap
                if (!dailyActivity[dateStr]) {
                    dailyActivity[dateStr] = { count: 0, value: 0 };
                }
                dailyActivity[dateStr].count += 1;
                dailyActivity[dateStr].value += Math.abs(val); // Heatmap intensity usually based on volume or count
            }
        });

        // Convert dailyActivity map to array
        const days = Object.entries(dailyActivity).map(([date, data]) => ({
            date,
            count: data.count,
            value: data.value
        }));

        return NextResponse.json({
            year,
            months: monthsData,
            days, // New field for Heatmap
            totalResult: yearAccumulator,
            totalCount: totalTransactionCount
        });

    } catch (error: any) {
        console.error('Error in annual-summary:', error);
        return NextResponse.json({
            error: error.message,
            details: JSON.stringify(error)
        }, { status: 500 });
    }
}
