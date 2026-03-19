import cron from 'node-cron';
import { supabase } from '../supabase';

/**
 * Calculates the next occurrence date based on frequency.
 */
function calculateNextOccurrence(currentDate: string, frequency: string): string {
    const date = new Date(currentDate);

    switch (frequency) {
        case 'monthly':
            date.setUTCMonth(date.getUTCMonth() + 1);
            break;
        case 'weekly':
            date.setUTCDate(date.getUTCDate() + 7);
            break;
        case 'yearly':
            date.setUTCFullYear(date.getUTCFullYear() + 1);
            break;
        case 'once':
            // One-time: deactivate after processing
            return '';
    }

    return date.toISOString().split('T')[0];
}

/**
 * Processes a single recurring rule:
 * - Creates the transaction
 * - Updates next_occurrence
 * - Deactivates if end_date passed or frequency=once
 */
async function processRecurring(rec: {
    id: string;
    user_id: string;
    wallet_id: string | null;
    description: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT';
    category: string | null;
    frequency: string;
    end_date: string | null;
    next_occurrence: string;
}) {
    try {
        // Create transaction
        const { error: txError } = await supabase
            .from('transactions')
            .insert({
                user_id: rec.user_id,
                wallet_id: rec.wallet_id,
                account_id: null,
                amount: Math.abs(rec.amount),
                type: rec.type,
                date: rec.next_occurrence,
                month: rec.next_occurrence.substring(0, 7),
                bank: 'recurring',
                description: rec.description,
                category: rec.category,
                is_manual: true,
                recurring_id: rec.id,
                external_id: `recurring-${rec.id}-${rec.next_occurrence}`,
            });

        if (txError) {
            // Duplicate key = already inserted, skip silently
            if (txError.code !== '23505') throw txError;
        }

        // Calculate next occurrence
        const nextDate = calculateNextOccurrence(rec.next_occurrence, rec.frequency);

        const shouldDeactivate =
            rec.frequency === 'once' ||
            !nextDate ||
            (rec.end_date && nextDate > rec.end_date);

        if (shouldDeactivate) {
            await supabase
                .from('recurring_transactions')
                .update({ is_active: false })
                .eq('id', rec.id);
        } else {
            await supabase
                .from('recurring_transactions')
                .update({ next_occurrence: nextDate })
                .eq('id', rec.id);
        }

        console.log(`✅ [Cron] Recorrência processada: ${rec.description} (${rec.next_occurrence})`);
    } catch (error) {
        console.error(`❌ [Cron] Erro ao processar recorrência ${rec.id}:`, error);
    }
}

/**
 * Processes all recurring rules due today.
 */
async function processDueRecurrences() {
    const today = new Date().toISOString().split('T')[0];

    const { data: due, error } = await supabase
        .from('recurring_transactions')
        .select('*')
        .eq('is_active', true)
        .lte('next_occurrence', today);

    if (error) {
        console.error('[Cron] Erro ao buscar recorrências:', error);
        return;
    }

    console.log(`[Cron] ${due?.length ?? 0} recorrência(s) para processar em ${today}`);

    for (const rec of due ?? []) {
        await processRecurring(rec);
    }
}

/**
 * Recovers recurring transactions that were missed because
 * the server was down on their scheduled day.
 * Called at server startup.
 */
export async function processBacklogRecurrences() {
    console.log('🔄 [Startup] Verificando recorrências pendentes...');

    const today = new Date().toISOString().split('T')[0];

    const { data: backlog, error } = await supabase
        .from('recurring_transactions')
        .select('*')
        .eq('is_active', true)
        .lt('next_occurrence', today); // strictly before today = missed

    if (error) {
        console.error('[Startup] Erro ao buscar recorrências pendentes:', error);
        return;
    }

    if (!backlog || backlog.length === 0) {
        console.log('[Startup] Nenhuma recorrência pendente.');
        return;
    }

    console.log(`[Startup] ${backlog.length} recorrência(s) pendente(s). Processando...`);

    for (const rec of backlog) {
        await processRecurring(rec);
    }

    console.log('[Startup] ✅ Backlog de recorrências processado.');
}

/**
 * Starts the daily cron scheduler.
 * Runs every day at midnight (00:00).
 */
export function startRecurringCron() {
    cron.schedule('0 0 * * *', async () => {
        console.log('[Cron] 🕛 Executando processamento de recorrências diárias...');
        await processDueRecurrences();
    }, {
        timezone: 'America/Sao_Paulo',
    });

    console.log('[Cron] ✅ Agendador de recorrências iniciado (00:00 BRT diariamente)');
}
