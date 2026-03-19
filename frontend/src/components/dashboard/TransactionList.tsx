'use client';

import React, { useState, useMemo } from 'react';
import { cn, formatCurrency } from '@/lib/utils';
import { Loader2, Search, Filter, Calendar, ArrowUpCircle, ArrowDownCircle, MoreVertical, Link2 } from 'lucide-react';
import { TransactionActionsMenu } from '../TransactionActionsMenu';
import { MarkInternalModal } from '../MarkInternalModal';
import { EditTransactionModal } from './EditTransactionModal';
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
        setSelectedTransaction,
        openMarkModal,
        closeMarkModal,
        toggleInternalTransfer,
        updateTransaction,
        deleteTransaction,
        isLoading
    } = useTransactionActions(onSuccess);

    const [isEditModalOpen, setIsEditModalOpen] = useState(false);

    const openEditModal = (transaction: Transaction) => {
        setSelectedTransaction(transaction);
        setIsEditModalOpen(true);
    };

    const closeEditModal = () => {
        setSelectedTransaction(null);
        setIsEditModalOpen(false);
    };

    // Filters State
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedBank, setSelectedBank] = useState<string>('all');
    const [selectedType, setSelectedType] = useState<string>('all');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [selectedMonth, setSelectedMonth] = useState<string>('');

    const categories = useMemo(() => {
        const cats = new Set<string>();
        transactions.forEach(t => {
            if (t.category) cats.add(t.category);
        });
        return Array.from(cats).sort();
    }, [transactions]);

    const months = useMemo(() => {
        const ms = new Set<string>();
        transactions.forEach(t => {
            if (t.date) ms.add(t.date.substring(0, 7));
        });
        return Array.from(ms).sort((a, b) => b.localeCompare(a));
    }, [transactions]);

    const banks = useMemo(() => {
        const b = new Set<string>();
        transactions.forEach(t => {
            const name = t.account_name || t.bank;
            if (name) b.add(name);
        });
        return Array.from(b).sort();
    }, [transactions]);

    // Filter Logic
    const filteredTransactions = useMemo(() => {
        return transactions.filter(t => {
            const matchesSearch = t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                t.category?.toLowerCase().includes(searchTerm.toLowerCase());

            const bankName = t.account_name || t.bank || '';
            const matchesBank = selectedBank === 'all' || bankName === selectedBank;

            let matchesType = true;
            if (selectedType !== 'all') {
                if (selectedType === 'INTERNAL_TRANSFER') {
                    matchesType = !!t.is_internal_transfer;
                } else if (selectedType === 'CREDIT' || selectedType === 'DEBIT') {
                    matchesType = t.type === selectedType && !t.is_internal_transfer;
                } else if (selectedType === 'ADJUSTMENT') {
                    matchesType = t.type === 'ADJUSTMENT' || !!t.category_override || !!t.is_ignored;
                } else {
                    matchesType = t.type === selectedType;
                }
            }

            const matchesCategory = selectedCategory === 'all' || t.category === selectedCategory;
            const matchesMonth = selectedMonth === '' || t.date.substring(0, 7) === selectedMonth;

            return matchesSearch && matchesBank && matchesType && matchesCategory && matchesMonth;
        });
    }, [transactions, searchTerm, selectedBank, selectedType, selectedCategory, selectedMonth]);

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
        <div className="bg-white/98 backdrop-blur-xl rounded-[2rem] 
  border border-gray-100/70 
  shadow-[0_8px_40px_rgb(0,0,0,0.04)] 
  overflow-hidden flex flex-col h-full
  ring-1 ring-gray-900/5">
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

                <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap gap-3">
                        <div className="relative flex-1 min-w-[200px] group">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 
    text-gray-400 group-focus-within:text-indigo-500 
    transition-colors duration-300" size={18} />
                            <input
                                type="text"
                                placeholder="Buscar transação..."
                                className="w-full pl-12 pr-5 py-3 
      bg-gradient-to-br from-gray-50 to-gray-50/50
      border border-gray-200/50 rounded-2xl 
      text-sm font-semibold
      placeholder:text-gray-400/70 placeholder:font-medium
      focus:outline-none 
      focus:ring-2 focus:ring-indigo-200/40
      focus:border-indigo-300/50
      focus:bg-white
      transition-all duration-300
      shadow-sm focus:shadow-md"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>

                        <select
                            className="px-4 py-2 bg-gray-50 border-none rounded-xl text-sm font-medium text-gray-600 focus:ring-2 focus:ring-indigo-100 cursor-pointer capitalize"
                            value={selectedBank}
                            onChange={(e) => setSelectedBank(e.target.value)}
                        >
                            <option value="all">Todos os Bancos</option>
                            {banks.map(b => (
                                <option key={b} value={b}>{b}</option>
                            ))}
                        </select>

                        <select
                            className="px-4 py-2 bg-gray-50 border-none rounded-xl text-sm font-medium text-gray-600 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                        >
                            <option value="all">Todas as Categorias</option>
                            {categories.map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>

                        {months.length > 1 && (
                            <select
                                className="px-4 py-2 bg-gray-50 border-none rounded-xl text-sm font-medium text-gray-600 focus:ring-2 focus:ring-indigo-100 cursor-pointer"
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(e.target.value)}
                            >
                                <option value="">Todos os Meses</option>
                                {months.map(m => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2">
                            {[
                                { id: 'all', label: 'Todos' },
                                { id: 'CREDIT', label: 'Entradas' },
                                { id: 'DEBIT', label: 'Saídas' },
                                { id: 'ADJUSTMENT', label: 'Ajustes' },
                                { id: 'INTERNAL_TRANSFER', label: 'Transf. Internas' }
                            ].map(type => (
                                <button
                                    key={type.id}
                                    onClick={() => setSelectedType(type.id)}
                                    className={`group px-4 py-2 rounded-full text-xs font-black 
  uppercase tracking-wider transition-all duration-300 active:scale-95
  ${selectedType === type.id
                                            ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-200/50 ring-2 ring-indigo-100'
                                            : 'bg-white text-gray-600 border border-gray-200/60 hover:border-indigo-200 hover:bg-indigo-50/30 hover:text-indigo-700 hover:shadow-sm shadow-[0_2px_8px_rgb(0,0,0,0.02)]'}`}
                                >
                                    {type.label}
                                </button>
                            ))}
                        </div>

                        {(searchTerm || selectedBank !== 'all' || selectedType !== 'all' || selectedCategory !== 'all' || selectedMonth !== '') && (
                            <button
                                onClick={() => {
                                    setSearchTerm('');
                                    setSelectedBank('all');
                                    setSelectedType('all');
                                    setSelectedCategory('all');
                                    setSelectedMonth('');
                                }}
                                className="text-xs font-bold text-gray-400 hover:text-rose-500 transition-colors"
                            >
                                Limpar filtros
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* List — Desktop */}
            <div className="hidden lg:flex flex-col flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
                {groupedTransactions.length > 0 ? (
                    groupedTransactions.map(group => (
                        <div key={group.date} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                            <h4 className="text-[0.6875rem] font-black text-gray-500 uppercase 
  tracking-[0.15em] mb-4 ml-1
  sticky top-0 bg-white/95 backdrop-blur-xl py-3 px-4 z-10 w-fit 
  rounded-2xl
  shadow-[0_4px_20px_rgb(0,0,0,0.03)]
  border border-gray-100/50
  ring-1 ring-gray-900/5">
                                <span className="bg-clip-text text-transparent bg-gradient-to-r 
    from-gray-700 to-gray-500">
                                    {format(parseISO(group.date), "dd 'de' MMMM", { locale: ptBR })}
                                </span>
                                <span className="ml-2.5 font-semibold text-gray-400 lowercase tracking-normal">
                                    {format(parseISO(group.date), "EEEE", { locale: ptBR })}
                                </span>
                            </h4>

                            <div className="space-y-2">
                                {group.transactions.map(t => (
                                    <div
                                        key={t.id}
                                        className="group flex items-center justify-between p-4 rounded-[1.25rem]
  bg-white/50 
  border border-gray-100/40 
  hover:border-indigo-100 
  hover:bg-white
  hover:shadow-[0_4px_20px_rgb(99,102,241,0.06)]
  hover:-translate-y-0.5
  transition-all duration-300 ease-out
  cursor-pointer
  relative
  before:absolute before:inset-0 before:rounded-[1.25rem]
  before:bg-gradient-to-r before:from-transparent before:via-indigo-50/0 
  before:to-transparent
  before:hover:via-indigo-50/30
  before:transition-all before:duration-500 before:-z-10"
                                    >
                                        <div className="flex items-center gap-4">
                                            <div className={cn(
                                                "w-11 h-11 rounded-[0.875rem] flex items-center justify-center",
                                                "shadow-sm group-hover:shadow-md",
                                                "transition-all duration-300 group-hover:scale-105",
                                                t.type === 'CREDIT' ? "bg-gradient-to-br from-emerald-50 to-emerald-100/60 text-emerald-600" : "bg-gradient-to-br from-rose-50 to-rose-100/60 text-rose-600",
                                                t.is_internal_transfer && "bg-gradient-to-br from-indigo-50 to-indigo-100/60 text-indigo-600"
                                            )}>
                                                {t.is_internal_transfer ? <Link2 size={19} /> :
                                                    t.type === 'CREDIT' ? <ArrowUpCircle size={19} /> : <ArrowDownCircle size={19} />}
                                            </div>

                                            <div className="space-y-1">
                                                <p className="font-bold text-gray-900 text-[0.9375rem] group-hover:text-indigo-900 transition-colors leading-tight">
                                                    {t.description}
                                                </p>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[0.6875rem] font-black px-2 py-1 bg-gray-100/80 text-gray-600 rounded-lg uppercase tracking-wide">
                                                        {t.account_name || 'Banco'}
                                                    </span>
                                                    {t.category && (
                                                        <span className="text-xs text-gray-500 font-semibold flex items-center gap-1">
                                                            <span className="w-1 h-1 rounded-full bg-gray-300"></span>
                                                            {t.category}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-5">
                                            <div className="text-right space-y-0.5">
                                                <p className={cn(
                                                    "font-black text-base tabular-nums tracking-tight",
                                                    t.type === 'CREDIT' ? "text-emerald-600" : "text-rose-600",
                                                    t.is_internal_transfer && "text-indigo-600"
                                                )}>
                                                    {t.type === 'DEBIT' ? '−' : '+'} {formatCurrency(Math.abs(t.amount))}
                                                </p>
                                                {t.is_internal_transfer && (
                                                    <p className="text-[0.625rem] text-indigo-500 font-bold uppercase tracking-wider">Interna</p>
                                                )}
                                            </div>

                                            <div className="opacity-0 group-hover:opacity-100 transition-all duration-300">
                                                <TransactionActionsMenu
                                                    transaction={t}
                                                    onEdit={() => openEditModal(t)}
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

            {/* List — Mobile */}
            <div className="lg:hidden flex-1 overflow-y-auto custom-scrollbar divide-y divide-gray-100">
                {filteredTransactions.length > 0 ? (
                    filteredTransactions
                        .slice()
                        .sort((a, b) => b.date.localeCompare(a.date))
                        .map(tx => (
                            <div
                                key={tx.id}
                                className="flex items-center justify-between px-4 py-3 active:bg-gray-50"
                                onClick={() => openEditModal(tx)}
                            >
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-gray-900 truncate">{tx.description}</p>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                        <span className="text-xs text-gray-400">
                                            {format(parseISO(tx.date), 'dd/MM', { locale: ptBR })}
                                        </span>
                                        {tx.category && (
                                            <>
                                                <span className="text-gray-300">·</span>
                                                <span className="text-xs text-gray-400">{tx.category}</span>
                                            </>
                                        )}
                                        <span className="text-gray-300">·</span>
                                        <span className={`text-xs font-medium ${(tx as any).source === 'manual' ? 'text-amber-600' : 'text-gray-400'}`}>
                                            {(tx as any).source === 'manual' ? 'Manual' : 'Extrato'}
                                        </span>
                                    </div>
                                </div>
                                <p className={cn(
                                    "text-sm font-bold tabular-nums ml-4 shrink-0",
                                    tx.type === 'CREDIT' ? "text-emerald-600" : "text-rose-500",
                                    tx.is_internal_transfer && "text-indigo-600"
                                )}>
                                    {tx.type === 'DEBIT' ? '−' : '+'}{formatCurrency(Math.abs(tx.amount))}
                                </p>
                            </div>
                        ))
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400 py-16">
                        <Filter size={48} className="mb-4 opacity-20" />
                        <p className="text-sm">Nenhuma transação encontrada</p>
                        <p className="text-xs opacity-60">Tente ajustar os filtros</p>
                    </div>
                )}
            </div>

            {/* Modals */}
            <EditTransactionModal
                isOpen={isEditModalOpen}
                transaction={selectedTransaction}
                categories={categories}
                onClose={closeEditModal}
                onSave={async (updates) => {
                    if (selectedTransaction) {
                        const success = await updateTransaction(selectedTransaction.id, updates);
                        if (success) closeEditModal();
                    }
                }}
            />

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
