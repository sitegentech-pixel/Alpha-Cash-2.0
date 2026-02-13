import React from 'react';
import { cn, formatCurrency } from '@/lib/utils';

interface Transaction {
    id: string;
    date: string;
    description: string;
    category?: string;
    amount: number;
    type: 'DEBIT' | 'CREDIT';
    counterparty_name?: string;
}

interface TransactionTableProps {
    transactions: Transaction[];
}

export const TransactionTable = ({ transactions }: TransactionTableProps) => {
    return (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-gray-50/50">
                            <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Data</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Descrição</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Categoria</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider text-right">Valor</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {transactions.map((t) => (
                            <tr key={t.id} className="hover:bg-gray-50/50 transition-colors group">
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="flex flex-col">
                                        <span className="text-sm font-semibold text-gray-900">
                                            {new Date(t.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                                        </span>
                                        <span className="text-[10px] text-gray-400 font-medium">
                                            {new Date(t.date).getFullYear()}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col">
                                        <span className="text-sm font-bold text-gray-800 group-hover:text-indigo-600 transition-colors">
                                            {t.counterparty_name || t.description}
                                        </span>
                                        <span className="text-xs text-gray-400 truncate max-w-[200px]">
                                            {t.description}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    {t.category ? (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                                            {t.category}
                                        </span>
                                    ) : (
                                        <span className="text-xs text-gray-300 italic">Sem categoria</span>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-right whitespace-nowrap">
                                    <span className={cn(
                                        "text-sm font-bold",
                                        t.type === 'DEBIT' ? "text-red-500" : "text-green-500"
                                    )}>
                                        {t.type === 'DEBIT' ? '-' : '+'} {formatCurrency(Math.abs(t.amount))}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {transactions.length === 0 && (
                <div className="p-12 text-center">
                    <p className="text-gray-400 text-sm">Nenhuma transação encontrada para este período.</p>
                </div>
            )}
        </div>
    );
};
