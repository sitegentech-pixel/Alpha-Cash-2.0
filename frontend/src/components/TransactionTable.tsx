'use client';

import React from 'react';
import { cn, formatCurrency } from '@/lib/utils';
import { Loader2 } from 'lucide-react';
import { TransactionActionsMenu } from './TransactionActionsMenu';
import { MarkInternalModal } from './MarkInternalModal';
import { useTransactionActions, Transaction } from '@/hooks/useTransactionActions';

interface TransactionTableProps {
    transactions: Transaction[];
    onSuccess?: () => void;
}

export const TransactionTable = ({ transactions, onSuccess }: TransactionTableProps) => {
    const {
        isModalOpen,
        selectedTransaction,
        openMarkModal,
        closeMarkModal,
        toggleInternalTransfer,
        isLoading
    } = useTransactionActions(onSuccess);

    const handleConfirmMark = async () => {
        if (selectedTransaction) {
            const success = await toggleInternalTransfer(selectedTransaction.id, true);
            if (success) closeMarkModal();
        }
    };

    return (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden relative">
            {/* Loading Overlay */}
            {isLoading && (
                <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-50 flex items-center justify-center animate-in fade-in duration-200">
                    <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Atualizando...</span>
                    </div>
                </div>
            )}

            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-gray-50/50">
                            <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Data</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Descrição</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Categoria</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider text-right">Valor</th>
                            <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider text-center">Ações</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {transactions.map((t) => (
                            <tr key={t.id} className={cn(
                                "hover:bg-gray-50/50 transition-colors group",
                                t.is_internal_transfer && "bg-blue-50/30"
                            )}>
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
                                        {t.counterparty_name && (
                                            <span className="text-[10px] text-gray-400 font-medium truncate max-w-[200px]">
                                                {t.description}
                                            </span>
                                        )}
                                        {t.is_internal_transfer && (
                                            <div className="mt-1.5 overflow-hidden">
                                                <span className="badge-internal-transfer animate-in slide-in-from-left-2 duration-300">
                                                    🔗 {t.paired_with ? 'Pareada' : 'Transferência Interna'}
                                                </span>
                                            </div>
                                        )}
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
                                <td className="px-6 py-4 text-center">
                                    <TransactionActionsMenu
                                        transaction={t}
                                        onMarkInternal={() => openMarkModal(t)}
                                        onUnmarkInternal={() => toggleInternalTransfer(t.id, false)}
                                    />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {transactions.length === 0 && (
                <div className="p-12 text-center text-gray-400 text-sm">
                    Nenhuma transação encontrada para este período.
                </div>
            )}

            {/* Modals */}
            <MarkInternalModal
                isOpen={isModalOpen}
                transaction={selectedTransaction}
                onClose={closeMarkModal}
                onConfirm={handleConfirmMark}
            />
        </div>
    );
};

