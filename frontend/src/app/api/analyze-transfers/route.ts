import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { transferMatcher, ParsedTransaction } from '@/lib/transfer-matcher';

export async function POST(request: Request) {
    const supabase = await createClient();

    try {
        console.log('🔍 Starting automatic transfer detection...');

        // 1. Buscar TODAS as transações não marcadas e sem par
        const { data: transactions, error } = await supabase
            .from('transactions')
            .select('*')
            .eq('is_internal_transfer', false) // Apenas não marcadas
            .is('paired_with', null)           // Apenas sem par
            .order('date', { ascending: true });

        if (error) throw error;

        if (!transactions || transactions.length === 0) {
            return NextResponse.json({
                success: true,
                pairsFound: 0,
                message: 'Nenhuma transação disponível para análise'
            });
        }

        console.log(`📊 Analyzing ${transactions.length} transactions...`);

        // 2. Detectar transferências usando algoritmo existente
        const pairs = transferMatcher.detectInternalTransfers(transactions as ParsedTransaction[]);

        console.log(`✅ Found ${pairs.length} transfer pairs`);

        // 3. Gerar relatório detalhado
        const report = transferMatcher.generateDetectionReport(pairs);

        // 4. Retornar pares para confirmação do usuário
        return NextResponse.json({
            success: true,
            pairsFound: pairs.length,
            pairs: pairs.map(pair => ({
                // Transação de saída (débito)
                source: {
                    id: pair.sourceTransaction.external_id,
                    date: pair.sourceTransaction.date,
                    time: pair.sourceTransaction.time,
                    bank: pair.sourceTransaction.bank,
                    amount: pair.sourceTransaction.amount,
                    description: pair.sourceTransaction.description
                },
                // Transação de entrada (crédito)
                target: {
                    id: pair.targetTransaction.external_id,
                    date: pair.targetTransaction.date,
                    time: pair.targetTransaction.time,
                    bank: pair.targetTransaction.bank,
                    amount: pair.targetTransaction.amount,
                    description: pair.targetTransaction.description
                },
                // Metadados
                confidence: pair.confidence,
                matchedOn: pair.matchedOn
            })),
            report
        });

    } catch (error) {
        console.error('❌ Error analyzing transfers:', error);
        return NextResponse.json(
            {
                success: false,
                error: 'Failed to analyze transfers',
                details: error instanceof Error ? error.message : 'Unknown error'
            },
            { status: 500 }
        );
    }
}
