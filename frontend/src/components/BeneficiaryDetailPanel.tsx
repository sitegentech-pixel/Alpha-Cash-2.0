'use client';

import React, { useState, useEffect } from 'react';
import { X, ChevronRight, Pencil, Calendar, CreditCard, ArrowDownLeft, ArrowUpRight, CheckSquare, Square, Trash2, ArrowRightLeft } from 'lucide-react';
import { EditTransactionModal } from '@/components/EditTransactionModal';

interface Beneficiary {
    id: string;
    name: string;
    display_name?: string;
    type: string;
    default_category: string;
    total_transactions: number;
    total_amount: number;
}

interface Transaction {
    id: string;
    date: string;
    description: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT';
    category?: string;
    category_override?: string;
    accounts?: { name: string };
}

interface Category {
    id: string;
    name: string;
    icon: string;
    color: string;
}

interface BeneficiaryDetailPanelProps {
    beneficiary: Beneficiary;
    categories: Category[];
    onClose: () => void;
    onRefresh: (silent?: boolean) => void;
}

function formatCurrency(value: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

export function BeneficiaryDetailPanel({
    beneficiary,
    categories,
    onClose,
    onRefresh,
}: BeneficiaryDetailPanelProps) {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
    const [bulkCategory, setBulkCategory] = useState(beneficiary.default_category);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isBatchUpdating, setIsBatchUpdating] = useState(false);
    const [showBulkDropdown, setShowBulkDropdown] = useState(false);

    useEffect(() => {
        fetchTransactions();
    }, [beneficiary.id]);

    const fetchTransactions = async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/beneficiaries/${beneficiary.id}/transactions?limit=100`);
            const data = await res.json();
            setTransactions(data.transactions || []);
        } catch (err) {
            console.error('Error fetching transactions:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleTransactionSaved = () => {
        setEditingTransaction(null);
        fetchTransactions();
        onRefresh(true);
    };

    const handleBatchUpdate = async (updates: any) => {
        if (selectedIds.size === 0) return;
        setIsBatchUpdating(true);
        try {
            const res = await fetch('/api/transactions/batch', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ids: Array.from(selectedIds),
                    updates
                }),
            });
            if (res.ok) {
                setSelectedIds(new Set());
                fetchTransactions();
                onRefresh(true);
            }
        } catch (err) {
            console.error('Error in batch update:', err);
        } finally {
            setIsBatchUpdating(false);
        }
    };

    const toggleSelect = (id: string) => {
        const next = new Set(selectedIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSelectedIds(next);
    };

    const filteredCategories = categories
        .filter(c => !c.id.includes('sub'))
        .filter(c => c.name.toLowerCase().includes(bulkCategory.toLowerCase()));

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity"
                onClick={onClose}
            />

            {/* Panel */}
            <div className="fixed right-0 top-0 bottom-0 w-full max-w-lg bg-white border-l border-gray-100 shadow-2xl z-50 overflow-hidden flex flex-col animate-in">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-gray-50">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">
                            {beneficiary.display_name || beneficiary.name}
                        </h2>
                        <p className="text-xs text-gray-400 font-medium">
                            {beneficiary.total_transactions} transações · {formatCurrency(beneficiary.total_amount)}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-gray-50 rounded-xl transition-colors text-gray-400"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Bulk Actions */}
                <div className="px-5 py-4 bg-indigo-50/50 border-b border-indigo-100/50">
                    <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider">Ações em Massa</h3>
                                <p className="text-[10px] text-indigo-600/70 font-medium">Aplicar configurações a todo o histórico</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                                <input
                                    value={bulkCategory}
                                    onChange={e => {
                                        setBulkCategory(e.target.value);
                                        setShowBulkDropdown(true);
                                    }}
                                    onFocus={() => setShowBulkDropdown(true)}
                                    onBlur={() => setTimeout(() => setShowBulkDropdown(false), 200)}
                                    className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-100 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                                    placeholder="Motivo..."
                                />
                                {showBulkDropdown && (
                                    <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-indigo-100 rounded-xl shadow-xl z-[100] p-1">
                                        {filteredCategories.length > 0 ? (
                                            filteredCategories.map(c => (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        setBulkCategory(c.name);
                                                        setShowBulkDropdown(false);
                                                    }}
                                                    className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-indigo-50 rounded-lg transition-colors"
                                                >
                                                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                                                    {c.name}
                                                </button>
                                            ))
                                        ) : (
                                            <div className="px-3 py-2 text-[10px] text-gray-400 font-medium italic text-center">
                                                Novo: "{bulkCategory}"
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={async () => {
                                    const confirmed = window.confirm(
                                        `Isso irá DEFINIR "${bulkCategory}" como categoria padrão e SOBRESCREVER todos os ajustes manuais em todas as ${beneficiary.total_transactions} transações.\n\nDeseja continuar?`
                                    );
                                    if (!confirmed) return;

                                    try {
                                        const res = await fetch(`/api/beneficiaries/${beneficiary.id}`, {
                                            method: 'PATCH',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({
                                                default_category: bulkCategory,
                                                force_update: true
                                            }),
                                        });
                                        if (res.ok) {
                                            fetchTransactions();
                                            onRefresh(true);
                                        }
                                    } catch (err) {
                                        console.error('Error forcing classification:', err);
                                    }
                                }}
                                className="whitespace-nowrap bg-indigo-600 text-white px-4 py-2 rounded-xl text-[10px] font-bold hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-100 active:scale-95"
                            >
                                Definir Todas
                            </button>
                        </div>
                    </div>
                </div>

                {/* Batch Actions Bar (Floating/Fixed at top of list) */}
                {selectedIds.size > 0 && (
                    <div className="px-5 py-3 bg-indigo-600 flex items-center justify-between animate-in slide-in-from-top-4 duration-300">
                        <div className="flex items-center gap-3">
                            <span className="text-white text-xs font-bold">{selectedIds.size} selecionadas</span>
                            <button
                                onClick={() => setSelectedIds(new Set())}
                                className="text-indigo-200 hover:text-white text-[10px] font-bold uppercase tracking-wider underline underline-offset-4"
                            >
                                Desmarcar
                            </button>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => handleBatchUpdate({ category_override: bulkCategory })}
                                disabled={isBatchUpdating}
                                className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all"
                            >
                                <CheckSquare size={12} />
                                Aplicar {bulkCategory}
                            </button>
                            <button
                                onClick={() => handleBatchUpdate({ is_internal_transfer: true, type: 'INTERNAL_TRANSFER' })}
                                disabled={isBatchUpdating}
                                className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-500 text-amber-950 px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all shadow-lg shadow-amber-950/20"
                            >
                                <ArrowRightLeft size={12} />
                                Ignorar (Interna)
                            </button>
                        </div>
                    </div>
                )}

                {/* Transaction List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {loading ? (
                        <div className="flex justify-center py-12">
                            <div className="animate-spin rounded-full h-6 w-6 border-2 border-indigo-200 border-t-indigo-600" />
                        </div>
                    ) : transactions.length === 0 ? (
                        <p className="text-center py-12 text-sm text-gray-300 font-medium">Nenhuma transação</p>
                    ) : (
                        transactions.map(tx => {
                            const isCredit = tx.type === 'CREDIT';
                            const effectiveCategory = tx.category_override || tx.category || beneficiary.default_category;

                            return (
                                <div
                                    key={tx.id}
                                    onClick={() => toggleSelect(tx.id)}
                                    className={`group flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer ${selectedIds.has(tx.id)
                                        ? 'bg-indigo-50/50 border-indigo-200'
                                        : 'border-transparent hover:border-gray-100 hover:bg-gray-50'
                                        }`}
                                >
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <div className="shrink-0">
                                            {selectedIds.has(tx.id) ? (
                                                <div className="w-5 h-5 bg-indigo-600 rounded-md flex items-center justify-center shadow-sm">
                                                    <CheckSquare size={12} className="text-white" />
                                                </div>
                                            ) : (
                                                <div className="w-5 h-5 border-2 border-gray-100 rounded-md group-hover:border-indigo-200 transition-colors" />
                                            )}
                                        </div>
                                        <div className={`p-1.5 rounded-lg ${isCredit ? 'bg-green-50' : 'bg-red-50'}`}>
                                            {isCredit
                                                ? <ArrowDownLeft size={14} className="text-green-500" />
                                                : <ArrowUpRight size={14} className="text-red-500" />
                                            }
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-gray-800 truncate">{tx.description}</p>
                                            <div className="flex items-center gap-2 mt-0.5">
                                                <span className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                                                    <Calendar size={9} />
                                                    {new Date(tx.date + 'T00:00:00').toLocaleDateString('pt-BR')}
                                                </span>
                                                <span className="text-[10px] text-gray-400">·</span>
                                                <span className="text-[10px] font-semibold text-gray-400">
                                                    {effectiveCategory}
                                                </span>
                                                {tx.category_override && (
                                                    <span className="text-[9px] bg-amber-50 text-amber-600 font-bold px-1 py-0.5 rounded">
                                                        override
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <span className={`text-sm font-bold ${isCredit ? 'text-green-600' : 'text-red-600'}`}>
                                            {isCredit ? '+' : '-'}{formatCurrency(Math.abs(tx.amount))}
                                        </span>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setEditingTransaction(tx); }}
                                            className="p-1.5 rounded-lg opacity-0 group-hover/controls:opacity-100 hover:bg-gray-100 text-gray-400 hover:text-indigo-600 transition-all"
                                            aria-label="Editar transação"
                                        >
                                            <Pencil size={12} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Edit Transaction Modal */}
            {editingTransaction && (
                <EditTransactionModal
                    transaction={editingTransaction}
                    categories={categories}
                    onClose={() => setEditingTransaction(null)}
                    onSaved={handleTransactionSaved}
                />
            )}
        </>
    );
}
