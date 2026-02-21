'use client';

import React, { useState } from 'react';
import { X, AlertTriangle, ChevronDown } from 'lucide-react';

interface Transaction {
    id: string;
    date: string;
    description: string;
    amount: number;
    type: 'CREDIT' | 'DEBIT';
    category?: string;
    category_override?: string;
}

interface Category {
    id: string;
    name: string;
    icon: string;
    color: string;
}

interface EditTransactionModalProps {
    transaction: Transaction;
    categories: Category[];
    onClose: () => void;
    onSaved: () => void;
}

export function EditTransactionModal({
    transaction,
    categories,
    onClose,
    onSaved,
}: EditTransactionModalProps) {
    const [description, setDescription] = useState(transaction.description);
    const [amount, setAmount] = useState(Math.abs(transaction.amount).toString());
    const [date, setDate] = useState(transaction.date);
    const [categoryOverride, setCategoryOverride] = useState(transaction.category_override || '');
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        setSaving(true);
        try {
            const body: Record<string, any> = {};

            if (description !== transaction.description) body.description = description;
            if (parseFloat(amount) !== Math.abs(transaction.amount)) body.amount = parseFloat(amount);
            if (date !== transaction.date) body.date = date;
            if (categoryOverride !== (transaction.category_override || '')) {
                body.category_override = categoryOverride || null;
            }

            if (Object.keys(body).length === 0) {
                onClose();
                return;
            }

            const res = await fetch(`/api/transactions/${transaction.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });

            if (res.ok) {
                onSaved();
            } else {
                console.error('Error saving transaction');
            }
        } catch (err) {
            console.error('Error:', err);
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            {/* Backdrop */}
            <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[60]" onClick={onClose} />

            {/* Modal */}
            <div className="fixed inset-0 flex items-center justify-center z-[70] p-4">
                <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 animate-in">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-5">
                        <h3 className="text-lg font-bold text-gray-900">Editar Transação</h3>
                        <button onClick={onClose} className="p-1.5 hover:bg-gray-50 rounded-lg text-gray-400 transition-colors">
                            <X size={18} />
                        </button>
                    </div>

                    {/* Form */}
                    <div className="space-y-4">
                        {/* Description */}
                        <div>
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">Descrição</label>
                            <input
                                type="text"
                                value={description}
                                onChange={e => setDescription(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-100 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
                            />
                        </div>

                        {/* Amount + Date */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">Valor (R$)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={amount}
                                    onChange={e => setAmount(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-100 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">Data</label>
                                <input
                                    type="date"
                                    value={date}
                                    onChange={e => setDate(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-100 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
                                />
                            </div>
                        </div>

                        {/* Category Override */}
                        <div>
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">
                                Sobrescrever Categoria
                            </label>
                            <div className="relative">
                                <select
                                    value={categoryOverride}
                                    onChange={e => setCategoryOverride(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-100 text-sm font-medium text-gray-700 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
                                >
                                    <option value="">Usar categoria do beneficiário</option>
                                    {categories
                                        .filter(c => !c.name.includes('/'))
                                        .map(c => (
                                            <option key={c.id} value={c.name}>{c.name}</option>
                                        ))
                                    }
                                </select>
                                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            </div>

                            {categoryOverride && (
                                <div className="flex items-start gap-2 mt-2 p-2.5 bg-amber-50/50 rounded-xl border border-amber-100">
                                    <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
                                    <p className="text-[11px] text-amber-600 font-medium leading-relaxed">
                                        Esta categoria sobrescreve a categoria padrão do beneficiário apenas para esta transação.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-3 mt-6 pt-4 border-t border-gray-50">
                        <button
                            onClick={onClose}
                            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-gray-500 hover:bg-gray-50 transition-colors"
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
                        >
                            {saving ? 'Salvando...' : 'Salvar'}
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
}
