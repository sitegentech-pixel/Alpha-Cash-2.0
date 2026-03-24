import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Force Node.js runtime if needed
export const runtime = 'nodejs';

interface BankSummary {
    transactionCount: number;
    totalAmount: number; // Accumulated Balance up to end of month
    credits: number;     // Credits WITHIN the month
    debits: number;      // Debits WITHIN the month
    is_internal_transfer?: boolean;
    monthlyBreakdown: Record<string, number>;
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const monthParam = searchParams.get('month'); // YYYY-MM
        const supabase = await createClient();

        let endOfMonthDate: string | null = null;
        let startOfMonthDate: string | null = null;

        if (monthParam) {
            const [year, month] = monthParam.split('-').map(Number);
            // End of selected month (e.g. 2025-02-28)
            const lastDay = new Date(year, month, 0);
            endOfMonthDate = lastDay.toISOString().split('T')[0];

            // Start of selected month (e.g. 2025-02-01)
            startOfMonthDate = `${year}-${String(month).padStart(2, '0')}-01`;
        }

        // Fetch all transactions with bank info, ordered by date
        // Note: For large datasets, this SHOULD be optimized with SQL/RPC like '/api/dashboard'
        // But for < 10k items, memory aggregation is fine for now
        // Fetch all transactions with bank info, ordered by date
        // Note: For large datasets, this SHOULD be optimized with SQL/RPC like '/api/dashboard'
        // But for < 10k items, memory aggregation is fine for now
        const { data: transactions, error } = await supabase
            .from('transactions')
            .select('id, amount, type, date, bank, account_id, wallet_id, is_internal_transfer, accounts(name), bank_wallets(name)')
            .order('date', { ascending: false });

        if (error) {
            throw error;
        }

        const summary: Record<string, BankSummary> = {};

        const initBank = (name: string) => {
            if (!summary[name]) {
                summary[name] = {
                    transactionCount: 0,
                    totalAmount: 0,
                    credits: 0,
                    debits: 0,
                    monthlyBreakdown: {}
                };
            }
        };

        const normalizeBankName = (raw: string) => {
            const lower = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            if (lower.includes('nubank')) return 'nubank';
            if (lower.includes('picpay')) return 'picpay';
            if (lower.includes('inter')) return 'inter';
            if (lower.includes('pluxee')) return 'pluxee';
            if (lower.includes('banco do brasil') || lower === 'bb') return 'bb';
            if (lower.includes('caixa')) return 'caixa';
            // Bancos via OFX
            if (lower === 'itau') return 'itau';
            if (lower === 'bradesco') return 'bradesco';
            if (lower === 'santander') return 'santander';
            if (lower === 'sicredi') return 'sicredi';
            if (lower === 'sicoob') return 'sicoob';
            if (lower === 'ofx') return 'ofx';
            return 'custom';
        };

        // --- INTERNAL TRANSFER DETECTION LOGIC ---
        // We will try to find matching pairs in memory (since dataset is small per month)
        // A transfer is: OUT from Bank A, IN to Bank B, same amount, adjacent dates/times.

        const potentialTransfers = new Set<string>(); // IDs of detected transfers

        // Group by amount for quick matching
        const txByAmount: Record<number, any[]> = {};

        transactions?.forEach(tx => {
            const amt = Math.abs(Number(tx.amount));
            if (!txByAmount[amt]) txByAmount[amt] = [];
            txByAmount[amt].push(tx);
        });

        // Find pairs
        Object.values(txByAmount).forEach(group => {
            if (group.length < 2) return;

            // Simple N^2 check within same amount group - ok for small < 50 items per amount
            for (let i = 0; i < group.length; i++) {
                for (let j = i + 1; j < group.length; j++) {
                    const t1 = group[i];
                    const t2 = group[j];

                    // Must be opposite types (Credit vs Debit) or signs
                    // And different banks ideally (or same bank transfer out/in)
                    const b1 = normalizeBankName(t1.bank || (t1.bank_wallets as any)?.name || (t1.accounts as any)?.name || '');
                    const b2 = normalizeBankName(t2.bank || (t2.bank_wallets as any)?.name || (t2.accounts as any)?.name || '');

                    // Check if opposite direction
                    const t1Val = Number(t1.amount);
                    const t2Val = Number(t2.amount);
                    const isOpposite = (t1.type !== t2.type) || (t1Val * t2Val < 0);

                    if (isOpposite && b1 !== b2) {
                        // Check date proximity (same day or adjacent)
                        const d1 = new Date(t1.date).getTime();
                        const d2 = new Date(t2.date).getTime();
                        const diffHours = Math.abs(d1 - d2) / 36e5;

                        if (diffHours < 24) { // Allow 24h window
                            potentialTransfers.add(t1.id);
                            potentialTransfers.add(t2.id);
                        }
                    }
                }
            }
        });

        // Mapa auxiliar: account_id → bankKey (para cruzar com snapshots)
        const accountIdToBankKey: Record<string, string> = {};

        transactions?.forEach(tx => {
            const bankRaw = tx.bank_wallets ? (tx.bank_wallets as any).name : (tx.accounts ? (tx.accounts as any).name : tx.bank);
            const bank = bankRaw ? normalizeBankName(bankRaw) : 'custom';

            // Allow dynamic bank mapping using the actual names for custom wallets
            const bankKey = bank === 'custom' && tx.bank_wallets ? (tx.bank_wallets as any).name : bank;

            if (tx.account_id) accountIdToBankKey[tx.account_id] = bankKey;

            initBank(bankKey);
            const s = summary[bankKey];

            // Parse amount
            let val = Number(tx.amount);

            // Normalize sign
            if (tx.type === 'DEBIT' && val > 0) val = -val;
            if (tx.type === 'CREDIT' && val < 0) val = -val;

            // Logic for "Balance": Accumulate ALL transactions (transfers affect balance!)
            let includeInBalance = true;
            if (endOfMonthDate && tx.date > endOfMonthDate) {
                includeInBalance = false;
            }

            if (includeInBalance) {
                s.totalAmount += val;
            }

            // Logic for "Credits/Debits" (Account Flow): INCLUDE ALL (transfers show up in bank cards)
            // Count if WITHIN the selected month
            let includeInFlow = true;
            if (startOfMonthDate && endOfMonthDate) {
                if (tx.date < startOfMonthDate || tx.date > endOfMonthDate) {
                    includeInFlow = false;
                }
            }

            // Check db flag or heuristic
            const isTransfer = tx.is_internal_transfer || tx.type === 'INTERNAL_TRANSFER' || potentialTransfers.has(tx.id);

            if (includeInFlow) {
                s.transactionCount++;
                // ATENÇÃO: Transações internas NÃO devem entrar no cálculo de entradas/saídas
                if (!isTransfer) {
                    if (tx.type === 'CREDIT' || val > 0) s.credits += Math.abs(val);
                    if (tx.type === 'DEBIT' || val < 0) s.debits += Math.abs(val);
                }
            }

            const txMonth = tx.date.substring(0, 7);
            s.monthlyBreakdown[txMonth] = (s.monthlyBreakdown[txMonth] || 0) + 1;
        });

        // ── Correção de saldo via snapshots ──────────────────────────────────
        // Para contas com "Saldo ao final do dia" importado (ex: PicPay),
        // substitui o totalAmount acumulado pelo valor real do extrato + delta.
        const accountIds = Object.keys(accountIdToBankKey);

        if (accountIds.length > 0) {
            let snapshotQuery = supabase
                .from('account_balance_snapshots')
                .select('account_id, snapshot_date, balance')
                .in('account_id', accountIds)
                .order('snapshot_date', { ascending: false });

            if (endOfMonthDate) {
                snapshotQuery = snapshotQuery.lte('snapshot_date', endOfMonthDate);
            }

            const { data: snapshots } = await snapshotQuery;

            // Último snapshot por conta (order é DESC, então o primeiro já é o mais recente)
            const latestSnap: Record<string, { date: string; balance: number }> = {};
            snapshots?.forEach(s => {
                if (!latestSnap[s.account_id]) {
                    latestSnap[s.account_id] = { date: s.snapshot_date, balance: Number(s.balance) };
                }
            });

            // Para cada conta com snapshot, recalcula totalAmount = snapshot + delta
            Object.entries(latestSnap).forEach(([accountId, snap]) => {
                const bankKey = accountIdToBankKey[accountId];
                if (!bankKey || !summary[bankKey]) return;

                // Delta: soma das transações APÓS snap.date até endOfMonthDate
                let delta = 0;
                transactions?.forEach(tx => {
                    if (tx.account_id !== accountId) return;
                    if (tx.date <= snap.date) return;
                    if (endOfMonthDate && tx.date > endOfMonthDate) return;

                    let val = Number(tx.amount);
                    if (tx.type === 'DEBIT' && val > 0) val = -val;
                    if (tx.type === 'CREDIT' && val < 0) val = -val;
                    delta += val;
                });

                summary[bankKey].totalAmount = snap.balance + delta;
            });
        }

        return NextResponse.json(summary);

    } catch (error: any) {
        console.error('Error in summary-by-bank:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
