import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

/**
 * PATCH /api/transactions/[id]/mark-internal
 * Marca ou desmarca uma transação como transferência interna.
 */
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { isInternal } = await request.json();
        const { id } = await params;
        const supabase = await createClient();

        console.log(`[API] Marking transaction ${id} as internal: ${isInternal}`);

        if (!id) {
            return NextResponse.json({ error: 'ID da transação não fornecido' }, { status: 400 });
        }

        const { data: updatedTx, error } = await supabase
            .from('transactions')
            .update({
                is_internal_transfer: isInternal,
                match_confidence: isInternal ? 100 : null,
                category: isInternal ? 'Transferência Interna' : null,
            })
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('Error updating transaction:', error);
            throw error;
        }

        if (!updatedTx) {
            console.warn(`[API] No transaction found with id ${id} or permission denied.`);
            return NextResponse.json({
                error: 'Transação não encontrada ou permissão negada',
                details: 'A transação não foi atualizada. Verifique se você é o dono desta transação.'
            }, { status: 404 });
        }

        // ============================================
        // Lógica de Pareamento Automático
        // ============================================
        if (isInternal) {
            const amount = Number(updatedTx.amount);
            const targetAmount = -amount;
            const txDate = new Date(updatedTx.date);

            // Buscar "espelho" +/- 1 dia
            const startDate = new Date(txDate);
            startDate.setDate(startDate.getDate() - 1);
            const endDate = new Date(txDate);
            endDate.setDate(endDate.getDate() + 1);

            console.log(`[API] Buscando espelho: valor=${targetAmount}, janelas=${startDate.toISOString()} até ${endDate.toISOString()}`);

            const { data: pair, error: pairError } = await supabase
                .from('transactions')
                .select('id')
                .eq('amount', targetAmount)
                .gte('date', startDate.toISOString().split('T')[0])
                .lte('date', endDate.toISOString().split('T')[0])
                .neq('id', id)
                .is('is_internal_transfer', false) // Só pareia se não estiver marcado
                .limit(1)
                .single();

            if (pair && !pairError) {
                console.log(`[API] Espelho encontrado! ID: ${pair.id}. Vinculando...`);

                // Atualizar o par
                await supabase
                    .from('transactions')
                    .update({
                        is_internal_transfer: true,
                        match_confidence: 100,
                        category: 'Transferência Interna',
                        paired_with: id // O par aponta para esta
                    })
                    .eq('id', pair.id);

                // Atualizar esta transação com o ID do par
                await supabase
                    .from('transactions')
                    .update({ paired_with: pair.id })
                    .eq('id', id);
            } else {
                console.log(`[API] Nenhum espelho automático encontrado.`);
            }
        } else {
            // Se desmarcar, desmarca o par também se existir
            if (updatedTx.paired_with) {
                console.log(`[API] Desmarcando par: ${updatedTx.paired_with}`);
                await supabase
                    .from('transactions')
                    .update({
                        is_internal_transfer: false,
                        match_confidence: null,
                        category: null,
                        paired_with: null
                    })
                    .eq('id', updatedTx.paired_with);

                // Limpa o vínculo nesta também
                await supabase
                    .from('transactions')
                    .update({ paired_with: null })
                    .eq('id', id);
            }
        }

        console.log(`[API] Successfully updated 1 transaction(s)`);

        return NextResponse.json({ success: true, updated: 1 });
    } catch (error: any) {
        console.error('Error marking transaction:', error);
        return NextResponse.json(
            {
                error: 'Failed to update transaction',
                message: error.message,
                details: error.code || error.toString()
            },
            { status: 500 }
        );
    }
}
