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
            <div className="fixed right-0 bottom-0 lg:top-0 h-[90vh] lg:h-full w-full max-w-lg bg-white border-t lg:border-t-0 lg:border-l border-gray-100 shadow-2xl z-50 overflow-hidden flex flex-col animate-in slide-in-from-bottom lg:slide-in-from-right rounded-t-[2.5rem] lg:rounded-none">
                {/* Drag Handle (Mobile only) */}
                <div className="w-12 h-1.5 bg-gray-100 rounded-full mx-auto mt-3 mb-1 lg:hidden" />

                {/* Header */}
                <div className="flex items-start justify-between p-6 lg:p-8">
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                             <h2 className="text-xl lg:text-2xl font-black text-[#1A1A2E] truncate">
                                {beneficiary.display_name || beneficiary.name}
                            </h2>
                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#EDE9FE] text-[#8B5CF6] text-[10px] font-bold uppercase tracking-wider">
                                {beneficiary.type}
                            </span>
                        </div>
                        
                        {beneficiary.display_name && beneficiary.display_name !== beneficiary.name && (
                            <p className="text-xs text-gray-400 font-medium mb-3">
                                Original: <span className="text-gray-500 italic">{beneficiary.name}</span>
                            </p>
                        )}

                        <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5 px-3 py-1 bg-gray-50 rounded-full">
                                <span className="text-xs font-bold text-[#1A1A2E]">{beneficiary.total_transactions}</span>
                                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-tight">Transações</span>
                            </div>
                            <div className="flex items-center gap-1.5 px-3 py-1 bg-[#F0FDF4] rounded-full">
                                <span className="text-xs font-bold text-[#10B981]">{formatCurrency(beneficiary.total_amount)}</span>
                                <span className="text-[10px] text-[#10B981]/60 font-bold uppercase tracking-tight">Total</span>
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={onClose}
                        className="p-3 hover:bg-gray-50 rounded-2xl transition-all text-gray-400 hover:text-gray-600 active:scale-90"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Bulk Actions */}
                <div className="px-6 pb-6 lg:px-8 lg:pb-8">
                    <div className="p-5 lg:p-6 bg-gray-50 rounded-[2rem] border border-gray-100 flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="p-1.5 bg-[#8B5CF6] rounded-lg text-white">
                                    <ArrowRightLeft size={14} />
                                </div>
                                <h3 className="text-xs font-bold text-[#1A1A2E] uppercase tracking-wider">Movimentações em Lote</h3>
                            </div>
                            <p className="text-[10px] text-gray-400 font-bold uppercase">Ajuste Inteligente</p>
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
                                    className="w-full px-4 py-3 rounded-2xl bg-white border border-gray-100 text-sm font-semibold text-[#1A1A2E] placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-[#A78BFA] transition-all"
                                    placeholder="Definir novo motivo..."
                                />
                                {showBulkDropdown && (
                                    <div className="absolute top-full left-0 right-0 mt-2 max-h-60 overflow-y-auto bg-white border border-gray-100 rounded-2xl shadow-2xl z-[100] p-1.5 animate-in fade-in zoom-in-95">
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
                                                    className="w-full flex items-center gap-3 px-3 py-2.5 text-left text-xs font-semibold text-gray-700 hover:bg-[#EDE9FE] hover:text-[#8B5CF6] rounded-xl transition-all"
                                                >
                                                    <span className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: c.color }} />
                                                    {c.name}
                                                </button>
                                            ))
                                        ) : (
                                            <div className="px-3 py-4 text-[10px] text-gray-400 font-bold uppercase tracking-tighter text-center">
                                                Novo motivo: <span className="text-[#8B5CF6]">"{bulkCategory}"</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={async () => {
                                    const confirmed = window.confirm(
                                        `ATENÇÃO: Isso irá definir "${bulkCategory}" como categoria padrão para TODAS as ${beneficiary.total_transactions} transações deste beneficiário.\n\nDeseja continuar?`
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
                                className="whitespace-nowrap bg-[#8B5CF6] text-white px-5 py-3 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-[#7C3AED] transition-all shadow-lg shadow-[#8B5CF6]/20 active:scale-95"
                            >
                                Reclassificar Tudo
                            </button>
                        </div>
                    </div>
                </div>

                {/* Batch Actions Bar (Floating) */}
                {selectedIds.size > 0 && (
                    <div className="mx-6 lg:mx-8 mb-4 px-6 py-4 bg-[#1A1A2E] rounded-[1.5rem] flex items-center justify-between animate-in slide-in-from-top-4 duration-300 shadow-xl border border-white/10">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#8B5CF6] flex items-center justify-center text-white text-xs font-black">
                                {selectedIds.size}
                            </div>
                            <div>
                                <p className="text-white text-[11px] font-black uppercase tracking-widest">Selecionadas</p>
                                <button
                                    onClick={() => setSelectedIds(new Set())}
                                    className="text-gray-400 hover:text-white text-[10px] font-bold underline underline-offset-4"
                                >
                                    Limpar Seleção
                                </button>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => handleBatchUpdate({ category_override: bulkCategory })}
                                disabled={isBatchUpdating}
                                className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-white/5"
                            >
                                <CheckSquare size={12} className="text-[#8B5CF6]" />
                                Aplicar
                            </button>
                            <button
                                onClick={() => handleBatchUpdate({ is_internal_transfer: true, type: 'INTERNAL_TRANSFER' })}
                                disabled={isBatchUpdating}
                                className="flex items-center gap-1.5 bg-[#F59E0B] hover:bg-[#D97706] text-[#1A1A2E] px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-[#F59E0B]/20"
                            >
                                <ArrowRightLeft size={12} />
                                Ignorar
                            </button>
                        </div>
                    </div>
                )}

                {/* List Header */}
                <div className="px-6 lg:px-8 mb-4 flex items-center justify-between">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Últimas Transações</h4>
                    <div className="h-px flex-1 bg-gray-50 ml-4" />
                </div>

                {/* Transaction List */}
                <div className="flex-1 overflow-y-auto px-6 lg:px-8 pb-8 space-y-3">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                            <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#EDE9FE] border-t-[#8B5CF6]" />
                            <p className="text-[10px] font-black text-[#8B5CF6] uppercase tracking-[0.15em] animate-pulse">Carregando Histórico</p>
                        </div>
                    ) : transactions.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <div className="p-4 bg-gray-50 rounded-3xl text-gray-300 mb-4">
                                <Calendar size={32} />
                            </div>
                            <p className="text-sm font-bold text-gray-400">Nenhuma transação encontrada</p>
                            <p className="text-[10px] text-gray-300 font-medium uppercase mt-1">Este registro está vazio no momento</p>
                        </div>
                    ) : (
                        transactions.map(tx => {
                            const isCredit = tx.type === 'CREDIT';
                            const effectiveCategory = tx.category_override || tx.category || beneficiary.default_category;
                            const isSelected = selectedIds.has(tx.id);

                            return (
                                <div
                                    key={tx.id}
                                    onClick={() => toggleSelect(tx.id)}
                                    className={`group flex items-center justify-between p-4 rounded-[1.5rem] border transition-all cursor-pointer ${isSelected
                                        ? 'bg-[#EDE9FE]/50 border-[#8B5CF6] shadow-md shadow-[#8B5CF6]/10'
                                        : 'bg-white border-gray-100 hover:border-gray-200 hover:shadow-sm'
                                        }`}
                                >
                                    <div className="flex items-center gap-4 min-w-0 flex-1">
                                        <div className="shrink-0">
                                            {isSelected ? (
                                                <div className="w-5 h-5 bg-[#8B5CF6] rounded-lg flex items-center justify-center shadow-lg shadow-[#8B5CF6]/20 animate-in zoom-in-75 duration-200">
                                                    <CheckSquare size={12} className="text-white" />
                                                </div>
                                            ) : (
                                                <div className="w-5 h-5 border-2 border-gray-100 rounded-lg group-hover:border-[#A78BFA] transition-colors" />
                                            )}
                                        </div>
                                        
                                        <div className={`p-2.5 rounded-2xl shrink-0 ${isCredit ? 'bg-[#F0FDF4] text-[#10B981]' : 'bg-[#FEF2F2] text-[#EF4444]'}`}>
                                            {isCredit ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <p className={`text-sm font-bold transition-colors truncate ${isSelected ? 'text-[#8B5CF6]' : 'text-[#1A1A2E]'}`}>
                                                {tx.description}
                                            </p>
                                            <div className="flex items-center gap-3 mt-1">
                                                <span className="text-[10px] text-gray-400 font-bold flex items-center gap-1 uppercase tracking-tight">
                                                    <Calendar size={10} />
                                                    {new Date(tx.date + 'T00:00:00').toLocaleDateString('pt-BR')}
                                                </span>
                                                <span className="w-1 h-1 rounded-full bg-gray-200" />
                                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.1em] truncate">
                                                    {effectiveCategory}
                                                </span>
                                                {tx.category_override && (
                                                    <span className="text-[8px] bg-[#FEF3C7] text-[#D97706] font-black px-1.5 py-0.5 rounded-full uppercase tracking-widest">
                                                        Editado
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3 shrink-0 ml-4 group-controls">
                                        <span className={`text-sm font-black tracking-tight ${isCredit ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
                                            {isCredit ? '+' : '-'}{formatCurrency(Math.abs(tx.amount))}
                                        </span>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setEditingTransaction(tx); }}
                                            className="p-2 rounded-xl text-gray-300 hover:text-[#8B5CF6] hover:bg-[#EDE9FE] transition-all"
                                            aria-label="Editar"
                                        >
                                            <Pencil size={14} />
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
