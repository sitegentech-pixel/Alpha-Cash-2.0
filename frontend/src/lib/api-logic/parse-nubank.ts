import { parse } from 'csv-parse/sync';

export interface ParsedTransaction {
    date: string;
    description: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT';
    counterparty_name?: string;
    counterparty_document?: string;
    counterparty_bank?: string;
    external_id?: string;
}

// Lista de padrões que indicam transferências internas (NÃO são receita real)
const INTERNAL_TRANSFER_PATTERNS = [
    'pagamento de fatura',
    'pagamento da fatura',
    'resgate',
    'aplicação',
    'transferência enviada',
    'transferência recebida',
    'guardado',
    'rdb',
    'empréstimo',
    'pagamento recebido pix nubank', // Transferências entre contas Nubank
];

function isInternalTransfer(description: string): boolean {
    const lower = description.toLowerCase();
    return INTERNAL_TRANSFER_PATTERNS.some(pattern => lower.includes(pattern));
}

/**
 * Classifica transação baseada em valor E contexto da descrição
 * @param amount - Valor da transação
 * @param desc - Descrição da transação
 * @returns Tipo da transação
 */
function classifyTransaction(amount: number, desc: string): 'CREDIT' | 'DEBIT' | 'ADJUSTMENT' {
    const normalized = desc.toLowerCase().trim();

    // REGRA 1: Negativo é sempre Débito
    if (amount < 0) {
        return 'DEBIT';
    }

    // REGRA 2: Análise de Contexto para Positivos
    if (amount > 0) {
        // Keywords de receita legítima (case-insensitive)
        const incomeKeywords = [
            'transferência recebida',
            'transferencia recebida',  // Sem acento
            'recebimento',
            'crédito',
            'credito',  // Sem acento
            'salário',
            'salario',  // Sem acento
            'pix recebido',
            'ted recebida',
            'doc recebido',
            'depósito',
            'deposito'  // Sem acento
        ];

        // Se for dinheiro novo
        if (incomeKeywords.some(kw => normalized.includes(kw))) {
            return 'CREDIT';
        }

        // Keywords de estorno/ajuste (não conta como receita nova)
        const adjustmentKeywords = [
            'estorno',
            'reembolso',
            'devolução',
            'devolucao',  // Sem acento
            'ajuste',
            'cancelamento',
            'reversão',
            'reversao'  // Sem acento
        ];

        if (adjustmentKeywords.some(kw => normalized.includes(kw))) {
            return 'ADJUSTMENT';
        }

        // Fallback: Valor positivo desconhecido = Crédito
        console.warn(`⚠️ Unclassified positive: R$ ${amount} - "${desc}"`);
        return 'CREDIT';
    }

    // Default safe
    return 'DEBIT';
}

export function parseNubankCSV(fileContent: string): ParsedTransaction[] {
    // Parse CSV
    const records = parse(fileContent, {
        columns: true,
        skip_empty_lines: true,
        delimiter: ',',
    });

    const transactions: ParsedTransaction[] = [];
    let skippedLines = 0;

    for (const record of records as any[]) {
        if (!record.Data || !record.Valor || !record.Descrição) {
            skippedLines++;
            continue;
        }

        try {
            const [day, month, year] = record.Data.split('/');
            const date = `${year}-${month}-${day}`;
            const amount = parseAmount(record.Valor);

            // ============================================
            // CLASSIFICAÇÃO INTELIGENTE (AUDITADA)
            // ============================================
            const type = classifyTransaction(amount, record.Descrição);

            const extracted = extractCounterpartyInfo(record.Descrição);

            transactions.push({
                date,
                description: record.Descrição,
                amount: Math.abs(amount),
                type,
                counterparty_name: extracted.name,
                counterparty_document: extracted.document,
                counterparty_bank: extracted.bank,
                external_id: record.Identificador,
            });
        } catch (error) {
            console.error(`❌ Error parsing line:`, record, error);
            skippedLines++;
        }
    }

    // ============================================
    // VALIDAÇÃO DE INTEGRIDADE
    // ============================================
    const expectedLines = (records as any[]).length;
    const parsedLines = transactions.length;

    if (parsedLines + skippedLines !== expectedLines) {
        console.error(`🚨 DATA LOSS DETECTED!`);
        console.error(`Expected: ${expectedLines}, Parsed: ${parsedLines}, Skipped: ${skippedLines}`);
    }

    // ============================================
    // LOG DE AUDITORIA
    // ============================================
    const credits = transactions.filter(t => t.type === 'CREDIT');
    const debits = transactions.filter(t => t.type === 'DEBIT');
    const adjustments = transactions.filter(t => t.type === 'ADJUSTMENT');

    const totalCredits = credits.reduce((sum, t) => sum + t.amount, 0);
    const totalDebits = debits.reduce((sum, t) => sum + t.amount, 0);
    const totalAdjustments = adjustments.reduce((sum, t) => sum + t.amount, 0);

    console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 NUBANK CSV IMPORT SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📁 Total Lines:     ${expectedLines}
✅ Parsed:          ${parsedLines}
❌ Skipped:         ${skippedLines}

💰 Financial Breakdown:
┌─────────────────────────────────────────────────┐
│ 📈 Credits:       ${String(credits.length).padEnd(5)} → R$ ${totalCredits.toFixed(2).padStart(12)}  │
│ 📉 Debits:        ${String(debits.length).padEnd(5)} → R$ ${totalDebits.toFixed(2).padStart(12)}  │
│ 🔄 Adjustments:   ${String(adjustments.length).padEnd(5)} → R$ ${totalAdjustments.toFixed(2).padStart(12)}  │
└─────────────────────────────────────────────────┘
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    `);

    return transactions;
}

function parseAmount(value: string): number {
    const clean = value.trim();
    const num = parseFloat(clean);
    if (isNaN(num)) throw new Error(`Valor inválido: ${value}`);
    return Math.round(num * 100) / 100;
}

function extractCounterpartyInfo(description: string): {
    name?: string;
    document?: string;
    bank?: string;
} {
    const result: { name?: string; document?: string; bank?: string } = {};
    const nameParts = description.split(' - ');
    if (nameParts.length >= 2) result.name = nameParts[1].trim();
    const docRegex = /(\d{2,3}\.\d{3}\.\d{3}\/\d{4}-\d{2})|([•\d]{3}\.[•\d]{3}\.[•\d]{3}-[•\d]{2})/;
    const docMatch = description.match(docRegex);
    if (docMatch) result.document = docMatch[0];
    const bankRegex = / - ([A-Z\s]+) \(\d{4}\)/;
    const bankMatch = description.match(bankRegex);
    if (bankMatch) result.bank = bankMatch[1].trim();
    return result;
}
