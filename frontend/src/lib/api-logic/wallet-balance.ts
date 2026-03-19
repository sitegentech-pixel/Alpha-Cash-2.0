import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Calculates the current balance of a wallet by summing all
 * non-deleted transactions associated with it.
 *
 * Only applies to manual transactions (is_manual = true).
 * Import-based transactions are NOT validated against balance.
 */
export async function getWalletBalance(
    walletId: string,
    supabase: SupabaseClient
): Promise<number> {
    const { data, error } = await supabase
        .from('transactions')
        .select('amount, type')
        .eq('wallet_id', walletId)
        .is('deleted_at', null);

    if (error) {
        throw new Error(`Failed to calculate wallet balance: ${error.message}`);
    }

    if (!data || data.length === 0) return 0;

    return data.reduce((balance, tx) => {
        const val = Number(tx.amount);
        if (tx.type === 'CREDIT') return balance + Math.abs(val);
        if (tx.type === 'DEBIT') return balance - Math.abs(val);
        return balance;
    }, 0);
}

/**
 * Returns true if adding a debit would overdraw the wallet.
 */
export async function wouldOverdraw(
    walletId: string,
    debitAmount: number,
    supabase: SupabaseClient
): Promise<{ overdrawn: boolean; currentBalance: number }> {
    const currentBalance = await getWalletBalance(walletId, supabase);
    return {
        overdrawn: currentBalance < Math.abs(debitAmount),
        currentBalance,
    };
}
