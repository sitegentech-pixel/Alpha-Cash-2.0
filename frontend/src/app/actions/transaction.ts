'use server'

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function markAsInternalTransfer(transactionId: string, isInternal: boolean) {
    const supabase = await createClient();

    try {
        // 1. Get current transaction details for pairing search
        const { data: tx, error: fetchError } = await supabase
            .from('transactions')
            .select('*')
            .eq('id', transactionId)
            .single();

        if (fetchError || !tx) {
            console.error('Error fetching transaction:', fetchError);
            return { success: false, error: 'Transação não encontrada' };
        }

        // 2. Identify pair if marking as internal
        let pairedId: string | null = null;
        let pairedDescription: string | null = null;

        if (isInternal) {
            // Calculate date range for mirroring (+/- 1 day)
            const txDate = new Date(tx.date);
            const startDate = new Date(txDate);
            startDate.setDate(txDate.getDate() - 1);
            const endDate = new Date(txDate);
            endDate.setDate(txDate.getDate() + 1);

            const formatDate = (d: Date) => d.toISOString().split('T')[0];

            // Search for mirror: same amount, opposite type, different bank
            const { data: mirrorTx, error: mirrorError } = await supabase
                .from('transactions')
                .select('id, description, bank')
                .eq('amount', -tx.amount) // Opposite amount
                .neq('bank', tx.bank)    // Different bank
                .gte('date', formatDate(startDate))
                .lte('date', formatDate(endDate))
                .eq('is_internal_transfer', false) // Not already marked
                .limit(1)
                .maybeSingle();

            if (!mirrorError && mirrorTx) {
                pairedId = mirrorTx.id;
                pairedDescription = mirrorTx.description;
            }
        }

        // 3. Update current transaction
        const { error: updateError } = await supabase
            .from('transactions')
            .update({
                is_internal_transfer: isInternal,
                paired_with: isInternal ? pairedId : null,
                match_confidence: isInternal ? (pairedId ? 100 : 0) : null
            })
            .eq('id', transactionId);

        if (updateError) throw updateError;

        // 4. Update paired transaction if found
        if (pairedId) {
            await supabase
                .from('transactions')
                .update({
                    is_internal_transfer: isInternal,
                    paired_with: transactionId,
                    match_confidence: 100
                })
                .eq('id', pairedId);
        }

        // 5. Handle unmarking cleanup (if previously paired)
        if (!isInternal && tx.paired_with) {
            // Find the previously paired transaction by ID (not external_id)
            const { data: prevPair } = await supabase
                .from('transactions')
                .select('id')
                .eq('id', tx.paired_with) // assuming paired_with stores the internal DB ID for now for simplicity in this action
                .maybeSingle();

            if (prevPair) {
                await supabase
                    .from('transactions')
                    .update({
                        is_internal_transfer: false,
                        paired_with: null,
                        match_confidence: null
                    })
                    .eq('id', prevPair.id);
            }
        }

        revalidatePath('/dashboard');
        revalidatePath('/transactions');

        return {
            success: true,
            pairedWith: pairedDescription
        };
    } catch (error: any) {
        console.error('Unexpected error:', error);
        return { success: false, error: 'Falha ao processar transferência interna' };
    }
}
