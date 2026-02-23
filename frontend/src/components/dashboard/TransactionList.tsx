'use client';

import React, { useState, useMemo } from 'react';
import { cn, formatCurrency } from '@/lib/utils';
import { Loader2, Search, Filter, Calendar, ArrowUpCircle, ArrowDownCircle, MoreVertical, Link2 } from 'lucide-react';
import { TransactionActionsMenu } from '../TransactionActionsMenu';
import { MarkInternalModal } from '../MarkInternalModal';
import { useTransactionActions, Transaction } from '@/hooks/useTransactionActions';
import { format, parseISO, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface TransactionListProps {
    transactions: Transaction[];
    onSuccess?: () => void;
}

export const TransactionList = ({ transactions, onSuccess }: TransactionListProps) => {
    const {
        isModalOpen,
        selectedTransaction,
        openMarkModal,
        closeMarkModal,
        toggleInternalTransfer,
        deleteTransaction,
        isLoading
    } = useTransactionActions(onSuccess);

    // Filters State
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedBank, setSelectedBank] = useState<string>('all');
    const [selectedType, setSelectedType] = useState<string>('all');

    // Filter Logic
    const filteredTransactions = useMemo(() => {
        return transactions.filter(t => {
            const matchesSearch = t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                t.category?.toLowerCase().includes(searchTerm.toLowerCase());

            const bankName = t.account_name?.toLowerCase() || '';
            const matchesBank = selectedBank === 'all' || bankName.includes(selectedBank);

            const matchesType = selectedType === 'all' || t.type === selectedType;

            return matchesSearch && matchesBank && matchesType;
        });
    }, [transactions, searchTerm, selectedBank, selectedType]);

    // Grouping Logic
    const groupedTransactions = useMemo(() => {
        const groups: { date: string; transactions: Transaction[] }[] = [];

        filteredTransactions.forEach(t => {
            const date = t.date;
            const existingGroup = groups.find(g => g.date === date);
            if (existingGroup) {
                existingGroup.transactions.push(t);
            } else {
                groups.push({ date, transactions: [t] });
            }
        });

        return groups.sort((a, b) => b.date.localeCompare(a.date));
    }, [filteredTransactions]);

    return (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col h-full">
            {/* Header & Filters */}
            <div className="p-6 border-b border-gray-50 space-y-4">
                <div className="flex justify-between items-center">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <Calendar size={20} className="text-indigo-600" />
                        Transações
                        <span className="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full">
                            {filteredTransactions.length}
                        </span>
                    </h3>
                    {isLoading && <Loader2 className="animate-spin text-indigo-600" size={20} />}
                </div>

                <div className="flex flex-wrap gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input
                            type="text"
                            placeholder="Buscar transação..."
                            className="w-full pl-10 pr-4 py-2 bg-gray-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 transition-all font-medium placeholder:text-gray-400"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <select
                        className="px-4 py-2 bg-gray-50 border-none rounded-xl text-sm font-medium text-gray-600 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                        value={selectedBank}
                        onChange={(e) => setSelectedBank(e.target.value)}
                    >
                        <option value="all">Todos os Bancos</option>
                        <option value="nubank">Nubank</option>
                        <option value="picpay">PicPay</option>
                    </select>

                    <select
                        className="px-4 py-2 bg-gray-50 border-none rounded-xl text-sm font-medium text-gray-600 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                        value={selectedType}
                        onChange={(e) => setSelectedType(e.target.value)}
                    >
                        <option value="all">Todos os Tipos</option>
                        <option value="CREDIT">Entradas</option>
                        <option value="DEBIT">Saídas</option>
                    </select>
                </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
                {groupedTransactions.length > 0 ? (
                    groupedTransactions.map(group => (
                        <div key={group.date} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 ml-2 sticky top-0 bg-white/95 backdrop-blur-sm py-2 z-10 w-fit px-2 rounded-lg">
                                {format(parseISO(group.date), "dd 'de' MMMM", { locale: ptBR })}
                                <span className="ml-2 font-normal opacity-50 lowercase">
                                    {format(parseISO(group.date), "EEEE", { locale: ptBR })}
                                </span>
                            </h4>

                            <div className="space-y-2">
                                {group.transactions.map(t => (
                                    <div
                                        key={t.id}
                                        className={cn(
                                            "group flex items-center justify-between p-3 rounded-2xl border border-transparent hover:border-gray-100 hover:bg-gray-50 transition-all duration-200",
                                            t.is_internal_transfer && "bg-indigo-50/30 border-indigo-100/50 hover:bg-indigo-50/50"
                                        )}
                                    >
                                        <div className="flex items-center gap-4">
                                            <div className={cn(
                                                "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
                                                t.type === 'CREDIT' ? "bg-emerald-100/50 text-emerald-600" : "bg-rose-100/50 text-rose-600",
                                                t.is_internal_transfer && "bg-indigo-100/50 text-indigo-600"
                                            )}>
                                                {t.is_internal_transfer ? <Link2 size={18} /> :
                                                    t.type === 'CREDIT' ? <ArrowUpCircle size={18} /> : <ArrowDownCircle size={18} />}
                                            </div>

                                            <div>
                                                <p className="font-bold text-gray-900 text-sm group-hover:text-indigo-900 transition-colors">
                                                    {t.description}
                                                </p>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    <span className="text-[10px] sm:text-xs font-bold px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded-md">
                                                        {t.account_name || 'Banco'}
                                                    </span>
                                                    {t.category && (
                                                        <span className="text-[10px] sm:text-xs text-gray-400 font-medium flex items-center">
                                                            • {t.category}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4">
                                            <div className="text-right">
                                                <p className={cn(
                                                    "font-bold text-sm sm:text-base",
                                                    t.type === 'CREDIT' ? "text-emerald-600" : "text-rose-600",
                                                    t.is_internal_transfer && "text-indigo-600"
                                                )}>
                                                    {t.type === 'DEBIT' ? '-' : '+'} {formatCurrency(Math.abs(t.amount))}
                                                </p>
                                                {t.is_internal_transfer && (
                                                    <p className="text-[10px] text-indigo-400 font-medium">Interna</p>
                                                )}
                                            </div>

                                            <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                                <TransactionActionsMenu
                                                    transaction={t}
                                                    onMarkInternal={() => openMarkModal(t)}
                                                    onUnmarkInternal={() => toggleInternalTransfer(t.id, false)}
                                                    onDelete={() => deleteTransaction(t.id)}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400">
                        <Filter size={48} className="mb-4 opacity-20" />
                        <p className="text-sm">Nenhuma transação encontrada</p>
                        <p className="text-xs opacity-60">Tente ajustar os filtros</p>
                    </div>
                )}
            </div>

            {/* Modals */}
            <MarkInternalModal
                isOpen={isModalOpen}
                transaction={selectedTransaction}
                onClose={closeMarkModal}
                onConfirm={async () => {
                    if (selectedTransaction) {
                        const success = await toggleInternalTransfer(selectedTransaction.id, true);
                        if (success) closeMarkModal();
                    }
                }}
            />
        </div>
    );
};
