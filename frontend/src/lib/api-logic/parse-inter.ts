import crypto from 'crypto';

export interface ParsedTransaction {
    date: string;
    description: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT' | 'INTERNAL_TRANSFER';
    counterparty_name?: string;
    counterparty_bank?: string;
    category?: string;
    external_id: string;
    bank: 'inter';
    month: string;
    is_internal_transfer?: boolean;
}

/**
 * Mapa de Histórico do Inter → tipo e categoria
 */
function classifyHistorico(historico: string): {
    type: 'CREDIT' | 'DEBIT' | 'ADJUSTMENT' | 'INTERNAL_TRANSFER';
    category?: string;
    is_internal_transfer?: boolean;
} {
    const h = historico.toLowerCase().trim();

    if (h.includes('pix recebido') || h.includes('ted recebida') || h.includes('doc recebido')) {
        return { type: 'CREDIT', category: 'TRANSFERENCIA' };
    }
    if (h.includes('pix enviado') || h.includes('ted enviada') || h.includes('transferência enviada')) {
        return { type: 'DEBIT', category: 'TRANSFERENCIA' };
    }
    if (h.includes('aplicação') || h.includes('aplicacao')) {
        return { type: 'DEBIT', category: 'INVESTIMENTO', is_internal_transfer: true };
    }
    if (h.includes('resgate')) {
        return { type: 'CREDIT', category: 'INVESTIMENTO', is_internal_transfer: true };
    }
    if (h.includes('estorno') || h.includes('devolução') || h.includes('devolucao')) {
        return { type: 'ADJUSTMENT' };
    }
    if (h.includes('salário') || h.includes('salario') || h.includes('folha')) {
        return { type: 'CREDIT', category: 'SALARIO' };
    }
    if (h.includes('tarifa') || h.includes('taxa') || h.includes('anuidade')) {
        return { type: 'DEBIT', category: 'TARIFA_BANCARIA' };
    }
    if (h.includes('saque') || h.includes('saques')) {
        return { type: 'DEBIT', category: 'SAQUE' };
    }
    if (h.includes('compra') || h.includes('débito')) {
        return { type: 'DEBIT', category: 'COMPRAS_ONLINE' };
    }

    return { type: 'DEBIT' };
}

function parseAmount(value: string): number {
    // Formato brasileiro: "200,00" ou "-200,00"
    const cleaned = value.trim().replace(/\./g, '').replace(',', '.');
    const num = parseFloat(cleaned);
    if (isNaN(num)) throw new Error(`Valor inválido: ${value}`);
    return Math.round(num * 100) / 100;
}

function convertDate(dateStr: string): string {
    // DD/MM/YYYY → YYYY-MM-DD
    const [day, month, year] = dateStr.trim().split('/');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

function generateExternalId(date: string, historico: string, descricao: string, amount: number): string {
    const raw = `${date}_${historico}_${descricao}_${amount.toFixed(2)}`;
    const hash = crypto.createHash('md5').update(raw).digest('hex').substring(0, 12);
    return `inter_${date.replace(/-/g, '')}_${hash}`;
}

export function parseInterCSV(fileContent: string): ParsedTransaction[] {
    const lines = fileContent
        .split('\n')
        .map(l => l.trim())
        .filter(l => l.length > 0);

    const transactions: ParsedTransaction[] = [];

    // Encontra a linha de cabeçalho real (contém "Valor" e "Saldo")
    let headerIndex = -1;
    for (let i = 0; i < lines.length; i++) {
        const lowerLine = lines[i].toLowerCase();
        if (lowerLine.includes('valor') && lowerLine.includes('saldo') && lowerLine.includes('data')) {
            headerIndex = i;
            break;
        }
    }

    if (headerIndex === -1) {
        throw new Error('Cabeçalho do extrato Inter não encontrado. Verifique o formato do arquivo.');
    }

    // Processa linhas de dados a partir do cabeçalho
    for (let i = headerIndex + 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;

        const parts = line.split(';');
        // Esperado: Data Lançamento;Histórico;Descrição;Valor;Saldo
        if (parts.length < 4) continue;

        const [rawDate, historico, descricao, rawValor] = parts;

        if (!rawDate || !rawValor) continue;

        try {
            const date = convertDate(rawDate);
            const rawAmount = parseAmount(rawValor);
            const absAmount = Math.abs(rawAmount);
            const { type: classifiedType, category, is_internal_transfer } = classifyHistorico(historico);

            // Se valor for positivo → CREDIT, negativo → DEBIT (confirma/sobrepõe classificação)
            let type = classifiedType;
            if (rawAmount > 0 && type === 'DEBIT') type = 'CREDIT';
            if (rawAmount < 0 && type === 'CREDIT') type = 'DEBIT';

            transactions.push({
                date,
                description: historico.trim() + (descricao ? ` - ${descricao.trim()}` : ''),
                amount: absAmount,
                type,
                counterparty_name: descricao?.trim() || undefined,
                counterparty_bank: undefined,
                category,
                external_id: generateExternalId(date, historico, descricao || '', absAmount),
                bank: 'inter',
                month: date.substring(0, 7),
                is_internal_transfer: is_internal_transfer ?? false,
            });
        } catch (err) {
            console.warn(`⚠️ [Inter] Linha ignorada (${i}): ${line}`);
        }
    }

    return transactions;
}
