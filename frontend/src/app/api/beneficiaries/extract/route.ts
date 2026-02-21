import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const BATCH_SIZE = 500;

export async function POST() {
    const supabase = await createClient();

    try {
        let offset = 0;
        let totalProcessed = 0;
        let created = 0;
        let updated = 0;
        const beneficiaryMap = new Map<string, {
            name: string;
            normalizedName: string;
            type: 'person' | 'business' | 'government' | 'unknown';
            category: string;
            transactionIds: string[];
            amounts: number[];
            dates: string[];
        }>();

        // Paginated fetch — process in batches
        while (true) {
            const { data: transactions, error } = await supabase
                .from('transactions')
                .select('id, description, amount, type, date, counterparty_name, counterparty_document')
                .is('beneficiary_id', null)
                .order('date', { ascending: false })
                .range(offset, offset + BATCH_SIZE - 1);

            if (error) throw error;
            if (!transactions || transactions.length === 0) break;

            for (const tx of transactions) {
                const extractedName = extractBeneficiaryName(tx);
                if (!extractedName || extractedName.length < 3) continue;

                const normalized = normalizeName(extractedName);
                if (!normalized) continue;

                if (!beneficiaryMap.has(normalized)) {
                    beneficiaryMap.set(normalized, {
                        name: extractedName,
                        normalizedName: normalized,
                        type: detectType(extractedName, tx),
                        category: inferCategory(tx.description),
                        transactionIds: [],
                        amounts: [],
                        dates: [],
                    });
                }

                const entry = beneficiaryMap.get(normalized)!;
                entry.transactionIds.push(tx.id);
                entry.amounts.push(Math.abs(Number(tx.amount)));
                entry.dates.push(tx.date);
            }

            totalProcessed += transactions.length;
            offset += BATCH_SIZE;

            // Safety: stop after 10k transactions
            if (totalProcessed >= 10000) break;
        }

        if (beneficiaryMap.size === 0) {
            return NextResponse.json({
                message: 'Nenhuma transação para processar',
                extracted: 0, created: 0, updated: 0, processed: totalProcessed,
            });
        }

        // Fetch all existing beneficiaries for dedup
        const { data: existingBeneficiaries } = await supabase
            .from('beneficiaries')
            .select('id, normalized_name')
            .eq('is_merged', false);

        const existingMap = new Map(
            (existingBeneficiaries || []).map(b => [b.normalized_name, b.id])
        );

        // Insert or link
        for (const [normalized, data] of beneficiaryMap) {
            const existingId = existingMap.get(normalized);

            if (existingId) {
                // Update stats
                await supabase
                    .from('beneficiaries')
                    .update({
                        total_transactions: data.transactionIds.length,
                        total_amount: data.amounts.reduce((a, b) => a + b, 0),
                        last_transaction_date: data.dates.sort().reverse()[0],
                    })
                    .eq('id', existingId);

                // Link transactions and inherit category
                await supabase
                    .from('transactions')
                    .update({
                        beneficiary_id: existingId,
                        category: (await supabase.from('beneficiaries').select('default_category').eq('id', existingId).single()).data?.default_category
                    })
                    .in('id', data.transactionIds);

                updated++;
            } else {
                const sortedDates = data.dates.sort();

                const { data: newBeneficiary, error: insertError } = await supabase
                    .from('beneficiaries')
                    .insert({
                        name: data.name,
                        normalized_name: normalized,
                        type: data.type,
                        default_category: data.category,
                        total_transactions: data.transactionIds.length,
                        total_amount: data.amounts.reduce((a, b) => a + b, 0),
                        first_transaction_date: sortedDates[0],
                        last_transaction_date: sortedDates[sortedDates.length - 1],
                    })
                    .select('id')
                    .single();

                if (insertError) {
                    console.error(`Failed to insert beneficiary ${data.name}:`, insertError);
                    continue;
                }

                if (newBeneficiary) {
                    // Link transactions
                    await supabase
                        .from('transactions')
                        .update({
                            beneficiary_id: newBeneficiary.id,
                            category: data.category,
                        })
                        .in('id', data.transactionIds);

                    existingMap.set(normalized, newBeneficiary.id);
                    created++;
                }
            }
        }

        return NextResponse.json({
            success: true,
            extracted: beneficiaryMap.size,
            created,
            updated,
            processed: totalProcessed,
        });
    } catch (error: any) {
        console.error('Error extracting beneficiaries:', error);
        return NextResponse.json(
            { error: 'Failed to extract beneficiaries', details: error.message },
            { status: 500 }
        );
    }
}

// ──────── Helper Functions ────────

function extractBeneficiaryName(tx: any): string | null {
    const desc = (tx.description || '').trim();

    // Expanded regex patterns
    const patterns: RegExp[] = [
        // PIX
        /pix (?:enviado|recebido) (?:para|de|-)[\s]*(.+)/i,
        /pix -[\s]*(.+)/i,
        // Compras
        /compra (?:em|no|na|-)[\s]*(.+)/i,
        /d[eé]bito (?:em|no|na|-)[\s]*(.+)/i,
        /cart[aã]o -[\s]*(.+)/i,
        // Pagamentos
        /pag(?:to|amento) (?:de|da|do|para)[\s]*(.+)/i,
        /fatura[\s]*(.+)/i,
        /boleto[\s]*(.+)/i,
        // Transferências
        /transf(?:er[eê]ncia)? (?:para|de|recebida de)[\s]*(.+)/i,
        /ted (?:para|de)[\s]*(.+)/i,
        /doc (?:para|de)[\s]*(.+)/i,
        // Recargas
        /recarga (?:de )?(.+)/i,
        // Assinaturas
        /(?:assinatura|mensalidade) (.+)/i,
        // Known brands
        /(uber|99|ifood|rappi|netflix|spotify|amazon|mercado livre|magazine luiza|shopee)/i,
        // Generic "- NAME" pattern
        /\s-\s(.+?)(?:\s-\s|$)/i,
    ];

    for (const pattern of patterns) {
        const match = desc.match(pattern);
        if (match?.[1]) {
            const name = match[1].trim();
            // Remove trailing transaction IDs, dates, numbers
            const cleaned = name.replace(/\s+\d{2}\/\d{2}.*$/, '').replace(/\s+E2E.*$/i, '').trim();
            return cleaned.length > 2 ? cleaned : null;
        }
    }

    // Fallback: counterparty_name
    if (tx.counterparty_name && tx.counterparty_name.length > 2) {
        return tx.counterparty_name;
    }

    // Last resort: first 4 meaningful words
    const words = desc.split(/\s+/).filter((w: string) => w.length > 2).slice(0, 4).join(' ');
    return words.length > 3 ? words : null;
}

function normalizeName(name: string): string {
    return name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function detectType(name: string, tx: any): 'person' | 'business' | 'government' | 'unknown' {
    const lower = name.toLowerCase();

    // Government keywords
    const govKeywords = ['prefeitura', 'governo', 'receita', 'inss', 'fgts', 'darf', 'gps'];
    if (govKeywords.some(k => lower.includes(k))) return 'government';

    // Business keywords
    const bizKeywords = [
        'uber', '99', 'ifood', 'rappi', 'netflix', 'spotify', 'amazon',
        'mercado', 'magazine', 'farmacia', 'drogaria', 'posto', 'ltda',
        'sa', 'eireli', 'me', 'epp', 'lojas', 'supermercado', 'padaria',
        'shopee', 'nubank', 'picpay', 'pagbank', 'inter', 'claro', 'vivo', 'tim',
    ];
    if (bizKeywords.some(k => lower.includes(k))) return 'business';

    // Person heuristic — has CNPJ-like document → business
    if (tx.counterparty_document && tx.counterparty_document.length > 11) return 'business';

    // Person — 2+ words that look like a name
    const words = name.split(' ');
    if (words.length >= 2 && words[0].length > 2 && words[1].length > 2) {
        return 'person';
    }

    return 'unknown';
}

function inferCategory(description: string): string {
    const lower = description.toLowerCase();

    const map: Record<string, string[]> = {
        'Alimentação': ['restaurante', 'lanchonete', 'padaria', 'mercado', 'supermercado', 'ifood', 'rappi', 'delivery', 'aliment', 'food', 'burger', 'pizza', 'sushi', 'acougue', 'hortifruti'],
        'Transporte': ['uber', '99', 'taxi', 'gasolina', 'posto', 'onibus', 'metro', 'pedagio', 'estacionamento', 'combustivel'],
        'Lazer': ['cinema', 'show', 'netflix', 'spotify', 'youtube', 'prime', 'jogo', 'disney', 'hbo', 'game', 'steam', 'ingresso'],
        'Saúde': ['farmacia', 'drogaria', 'clinica', 'hospital', 'consulta', 'exame', 'dentista', 'laboratorio', 'pague menos', 'raia'],
        'Vestuário': ['loja', 'roupa', 'calcado', 'sapato', 'renner', 'zara', 'cea', 'marisa', 'riachuelo'],
        'Moradia': ['aluguel', 'condominio', 'luz', 'agua', 'internet', 'gas', 'iptu', 'energia', 'eletric'],
        'Telefonia': ['claro', 'vivo', 'tim', 'oi', 'recarga'],
        'Assinaturas': ['assinatura', 'mensalidade', 'plano', 'premium'],
        'Educação': ['escola', 'faculdade', 'curso', 'livro', 'udemy', 'alura', 'university'],
        'Investimentos': ['investimento', 'cdb', 'tesouro', 'acoes', 'fundo', 'renda fixa'],
        'Salário': ['salario', 'pagamento ref', 'folha', 'holerite'],
        'Freelance': ['freelance', 'servico prestado', 'nota fiscal'],
    };

    for (const [category, keywords] of Object.entries(map)) {
        if (keywords.some(k => lower.includes(k))) return category;
    }

    return 'Outros';
}
