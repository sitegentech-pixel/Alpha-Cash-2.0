/**
 * Transfer Matcher - Detecta transferências internas entre contas
 * Implementado conforme especificação .grav
 * 
 * @author Alpha Cash Team
 * @version 2.0
 */

export interface ParsedTransaction {
    external_id: string;
    date: string;
    time?: string;
    description: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT';
    bank: 'nubank' | 'picpay';
    month: string;
    category?: string;
    is_internal_transfer?: boolean;
    paired_with?: string;
    match_confidence?: number;
}

export interface TransferPair {
    sourceTransaction: ParsedTransaction;
    targetTransaction: ParsedTransaction;
    confidence: number;
    matchedOn: string[];
}

export class TransferMatcher {
    private readonly AMOUNT_TOLERANCE = 0.01;
    private readonly MAX_DATE_DIFF_DAYS = 1;

    private readonly TRANSFER_KEYWORDS = [
        'transferência',
        'transferencia',
        'pix enviado',
        'pix recebido',
        'ted enviada',
        'ted recebida',
        'doc enviado',
        'doc recebido',
        'envio',
        'recebimento',
        'para conta',
        'de conta'
    ];

    /**
     * Detecta pares de transferências internas
     * Implementa a lógica de "Casal de Lançamentos" do .grav
     */
    public detectInternalTransfers(transactions: ParsedTransaction[]): TransferPair[] {
        const pairs: TransferPair[] = [];
        const usedTransactions = new Set<string>();

        // Separar débitos e créditos
        const debits = transactions.filter(t => t.type === 'DEBIT');
        const credits = transactions.filter(t => t.type === 'CREDIT');

        console.log(`[TransferMatcher] Analyzing ${debits.length} debits and ${credits.length} credits`);

        for (const debit of debits) {
            if (usedTransactions.has(debit.external_id)) continue;

            for (const credit of credits) {
                if (usedTransactions.has(credit.external_id)) continue;

                // Não pode ser do mesmo banco (transferência interna é entre bancos diferentes do usuário)
                if (debit.bank === credit.bank) continue;

                const match = this.isTransferPair(debit, credit);

                // Confiança mínima aceitável
                if (match.isMatch && match.confidence >= 70) {
                    pairs.push({
                        sourceTransaction: debit,
                        targetTransaction: credit,
                        confidence: match.confidence,
                        matchedOn: match.matchedOn
                    });

                    usedTransactions.add(debit.external_id);
                    usedTransactions.add(credit.external_id);

                    console.log(`[TransferMatcher] ✓ Transfer pair detected:`);
                    console.log(`  Source: ${debit.bank} - ${debit.date} - ${debit.amount}`);
                    console.log(`  Target: ${credit.bank} - ${credit.date} - ${credit.amount}`);
                    console.log(`  Confidence: ${match.confidence}%`);

                    break; // Encontrou par para este débito, vai para o próximo
                }
            }
        }

        console.log(`[TransferMatcher] Total pairs detected: ${pairs.length}`);
        return pairs;
    }

    /**
     * Verifica se duas transações formam um par de transferência
     */
    private isTransferPair(
        debit: ParsedTransaction,
        credit: ParsedTransaction
    ): { isMatch: boolean; confidence: number; matchedOn: string[] } {
        let confidence = 0;
        const matchedOn: string[] = [];

        // 1. OBRIGATÓRIO: Valores iguais (considerando tolerância de float)
        const amountDiff = Math.abs(Math.abs(debit.amount) - Math.abs(credit.amount));
        if (amountDiff > this.AMOUNT_TOLERANCE) {
            return { isMatch: false, confidence: 0, matchedOn: [] };
        }
        confidence += 50;
        matchedOn.push('amount');

        // 2. OBRIGATÓRIO: Datas próximas (D ou D+1)
        const debitDate = new Date(debit.date);
        const creditDate = new Date(credit.date);
        const daysDiff = Math.abs(
            (creditDate.getTime() - debitDate.getTime()) / (1000 * 60 * 60 * 24)
        );

        // Se a diferença for maior que o permitido, não é par
        if (daysDiff > this.MAX_DATE_DIFF_DAYS) {
            return { isMatch: false, confidence: 0, matchedOn: [] };
        }

        if (daysDiff < 1) { // Mesmo dia ou muito próximo
            confidence += 30;
        } else {
            confidence += 20;
        }
        matchedOn.push('date');

        // 3. OPCIONAL: Palavras-chave na descrição
        const debitDesc = debit.description.toLowerCase();
        const creditDesc = credit.description.toLowerCase();

        const hasKeywords = this.TRANSFER_KEYWORDS.some(keyword =>
            debitDesc.includes(keyword) || creditDesc.includes(keyword)
        );

        if (hasKeywords) {
            confidence += 20;
            matchedOn.push('description');
        }

        // Critério mínimo: Valor e Data
        const isMatch = matchedOn.includes('amount') && matchedOn.includes('date');

        return { isMatch, confidence, matchedOn };
    }

    /**
     * Marca transações como transferências internas (retorna cópia modificada)
     */
    public markTransactions(
        transactions: ParsedTransaction[],
        pairs: TransferPair[]
    ): ParsedTransaction[] {
        // Mapa para acesso rápido aos pares
        const pairMap = new Map<string, { partnerId: string, confidence: number }>();

        pairs.forEach(pair => {
            pairMap.set(pair.sourceTransaction.external_id, {
                partnerId: pair.targetTransaction.external_id,
                confidence: pair.confidence
            });
            pairMap.set(pair.targetTransaction.external_id, {
                partnerId: pair.sourceTransaction.external_id,
                confidence: pair.confidence
            });
        });

        return transactions.map(t => {
            if (pairMap.has(t.external_id)) {
                const info = pairMap.get(t.external_id)!;
                return {
                    ...t,
                    category: 'Transferência Interna', // Categoria especial
                    is_internal_transfer: true,
                    paired_with: info.partnerId,
                    match_confidence: info.confidence
                };
            }
            return t;
        });
    }

    /**
     * Gera relatório de detecção
     */
    public generateDetectionReport(pairs: TransferPair[]): string {
        if (pairs.length === 0) {
            return 'Nenhuma transferência interna detectada.';
        }

        const lines: string[] = [];
        lines.push(`\n🔍 RELATÓRIO DE TRANSFERÊNCIAS INTERNAS`);
        lines.push(`═══════════════════════════════════════\n`);
        lines.push(`Total de pares detectados: ${pairs.length}\n`);

        pairs.forEach((pair, index) => {
            const { sourceTransaction: src, targetTransaction: tgt, confidence } = pair;

            lines.push(`📌 Par ${index + 1}:`);
            lines.push(`   Origem:  ${src.bank.toUpperCase()} - ${src.date} - ${this.formatCurrency(src.amount)}`);
            lines.push(`   Destino: ${tgt.bank.toUpperCase()} - ${tgt.date} - ${this.formatCurrency(tgt.amount)}`);
            lines.push(`   Confiança: ${confidence}%`);
            lines.push('');
        });

        const totalAmount = pairs.reduce(
            (sum, pair) => sum + Math.abs(pair.sourceTransaction.amount),
            0
        );

        lines.push(`💰 Valor total movimentado: ${this.formatCurrency(totalAmount)}`);
        lines.push(`   (Desconsiderado do cálculo de receita)\n`);

        return lines.join('\n');
    }

    private formatCurrency(value: number): string {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(Math.abs(value));
    }
}

// Singleton
export const transferMatcher = new TransferMatcher();
