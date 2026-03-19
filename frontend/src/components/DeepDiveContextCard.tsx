'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, DollarSign, Repeat, Clock } from 'lucide-react';

interface Transaction {
    id: string;
    date: string;
    description: string;
    amount: number;
    beneficiary?: string | null;
    category?: string | null;
}

interface ContextCardProps {
    type: 'recurring_charge' | 'incomplete_pix' | 'high_spending' | 'specific_amount' | 'uncategorized' | 'unusual_amount';
    transactions: Transaction[];
    summary: {
        total_amount?: number;
        total?: number;
        count: number;
        months: string[];
        avg_amount?: number | null;
        avgAmount?: number | null;
    };
}

export function DeepDiveContextCard({ type, transactions, summary }: ContextCardProps) {
    // ✅ VALIDAÇÃO: Garantir que dados existem
    if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
        console.warn('⚠️ DeepDiveContextCard: transactions inválido', transactions);
        return null;
    }

    if (!summary || typeof summary !== 'object') {
        console.warn('⚠️ DeepDiveContextCard: summary inválido', summary);
        return null;
    }

    // ✅ GARANTIR que months é array
    const months = Array.isArray(summary.months) ? summary.months : [];
    const safeTransactions = transactions.filter(t => t && t.id && t.date);

    if (safeTransactions.length === 0) {
        console.warn('⚠️ Nenhuma transação válida após filtro');
        return null;
    }

    const config = getCardConfig(type);
    const totalAmount = summary.total_amount ?? summary.total ?? 0;

    return (
        <motion.div
            initial={{ opacity: 0, x: 20, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -20, scale: 0.95 }}
            transition={{
                type: "spring",
                stiffness: 300,
                damping: 30
            }}
            className="mt-4 bg-[#8B5CF6]/5 border border-[#8B5CF6]/20 rounded-2xl p-5 shadow-sm"
        >
            {/* Header */}
            <motion.div
                className="flex items-center gap-3 mb-4"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
            >
                <motion.div
                    className="w-12 h-12 bg-[#8B5CF6] text-white rounded-xl flex items-center justify-center shadow-md"
                    whileHover={{ scale: 1.1, rotate: 5 }}
                    transition={{ type: "spring", stiffness: 400 }}
                >
                    {config.icon}
                </motion.div>
                <div className="flex-1">
                    <h4 className="font-bold text-gray-900 text-base">
                        {config.title}
                    </h4>
                    <p className="text-[13px] text-gray-500 font-medium">
                        {summary.count} {summary.count === 1 ? 'transação' : 'transações'} · R$ {totalAmount.toFixed(2)}
                    </p>
                </div>
            </motion.div>

            {/* Timeline de Meses */}
            {months.length > 1 && (
                <motion.div
                    className="mb-4 p-3 bg-white/60 rounded-xl border border-gray-100/50"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                >
                    <div className="flex items-center gap-1.5 mb-2">
                        <Clock size={14} className="text-[#8B5CF6]" />
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                            Ocorreu em {months.length} meses:
                        </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {months.map((month, index) => (
                            <motion.span
                                key={month}
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.3 + (index * 0.05) }}
                                className="px-2.5 py-1 bg-[#8B5CF6]/10 text-[#8B5CF6] rounded-md text-xs font-semibold"
                            >
                                {formatMonth(month)}
                            </motion.span>
                        ))}
                    </div>
                </motion.div>
            )}

            {/* Lista de Transações */}
            <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar">
                <AnimatePresence>
                    {safeTransactions.map((transaction, index) => (
                        <TransactionRow
                            key={transaction.id}
                            transaction={transaction}
                            index={index}
                            type={type}
                        />
                    ))}
                </AnimatePresence>
            </div>

            {/* Footer */}
            {config.suggestion && (
                <motion.div
                    className="mt-4 pt-4 border-t border-gray-200/50"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.4 }}
                >
                    <p className="text-[13px] text-gray-600 font-medium flex items-start gap-2.5 leading-relaxed">
                        <span className="text-base bg-[#8B5CF6]/10 w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-[#8B5CF6]">💡</span>
                        <span className="flex-1 pt-0.5">{config.suggestion}</span>
                    </p>
                </motion.div>
            )}
        </motion.div>
    );
}

function TransactionRow({ transaction, index, type }: {
    transaction: Transaction;
    index: number;
    type: string;
}) {
    return (
        <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ delay: index * 0.05 }}
            whileHover={{ scale: 1.02, x: 4 }}
            className="flex items-center gap-3 p-3 bg-white rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer border border-transparent hover:border-[#8B5CF6]/30 group"
        >
            {/* Data */}
            <div className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium min-w-[70px]">
                <Calendar size={12} className="text-gray-400 group-hover:text-[#8B5CF6] transition-colors" />
                <span>{formatDate(transaction.date)}</span>
            </div>

            {/* Descrição */}
            <div className="flex-1 min-w-0">
                <p className="font-semibold text-[13px] text-gray-900 truncate">
                    {transaction.description}
                </p>
                {transaction.beneficiary && (
                    <p className="text-[11px] text-gray-500 truncate flex items-center gap-1 mt-0.5">
                        <span className="text-gray-300">→</span>
                        {transaction.beneficiary}
                    </p>
                )}
                {transaction.category && (
                    <span className="inline-block mt-1.5 px-2 py-0.5 bg-gray-100 text-gray-600 text-[10px] font-semibold uppercase tracking-wider rounded-md">
                        {transaction.category}
                    </span>
                )}
            </div>

            {/* Valor */}
            <div className="font-bold text-[13px] text-gray-900 min-w-[90px] text-right">
                R$ {Math.abs(transaction.amount).toFixed(2)}
            </div>

            {/* Badge */}
            {type === 'recurring_charge' && (
                <motion.div
                    animate={{ rotate: [0, 10, -10, 0] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="flex items-center gap-1 text-[10px] text-emerald-500 bg-emerald-50 p-1.5 rounded-lg ml-1"
                >
                    <Repeat size={14} />
                </motion.div>
            )}
        </motion.div>
    );
}

function getCardConfig(type: string) {
    const configs: Record<string, any> = {
        recurring_charge: {
            title: 'Cobranças Recorrentes',
            icon: <Repeat size={22} strokeWidth={2.5} />,
            suggestion: 'Essas cobranças se repetem mensalmente. Você reconhece todas elas?'
        },
        incomplete_pix: {
            title: 'PIX Sem Identificação',
            icon: <DollarSign size={22} strokeWidth={2.5} />,
            suggestion: 'Adicionar nomes aos beneficiários ajuda a entender seus gastos.'
        },
        high_spending: {
            title: 'Gasto Elevado',
            icon: <DollarSign size={22} strokeWidth={2.5} />,
            suggestion: 'Esse foi um gasto planejado ou uma necessidade?'
        },
        specific_amount: {
            title: 'Valor Recorrente',
            icon: <Repeat size={22} strokeWidth={2.5} />,
            suggestion: 'Esse valor aparece várias vezes. É uma assinatura fixa?'
        },
        unusual_amount: {
            title: 'Valor Recorrente',
            icon: <Repeat size={22} strokeWidth={2.5} />,
            suggestion: 'Esse valor aparece várias vezes. É uma assinatura ou pagamento fixo?'
        },
        uncategorized: {
            title: 'Sem Categoria',
            icon: <DollarSign size={22} strokeWidth={2.5} />,
            suggestion: 'Categorizar ajuda a entender melhor seus gastos.'
        }
    };

    return configs[type] || configs.recurring_charge;
}

function formatDate(dateString: string): string {
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString;
        return date.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short'
        });
    } catch (error) {
        return dateString;
    }
}

function formatMonth(monthString: string): string {
    try {
        const [year, month] = monthString.split('-');
        if (!month) return monthString;
        const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        return `${monthNames[parseInt(month) - 1]}/${year.slice(2)}`;
    } catch (error) {
        return monthString;
    }
}
