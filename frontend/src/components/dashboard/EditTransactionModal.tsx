'use client';

import React, { useState, useEffect } from 'react';
import { cn, formatCurrency } from '@/lib/utils';
import { X, Edit2 } from 'lucide-react';
import { Transaction } from '@/services/transactionService';

interface EditTransactionModalProps {
    transaction: Transaction | null;
    categories: string[];
    isOpen: boolean;
    onClose: () => void;
    onSave: (updates: Partial<Transaction>) => void;
}

export function EditTransactionModal({ transaction, categories, isOpen, onClose, onSave }: EditTransactionModalProps) {
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('');
    const [isIgnored, setIsIgnored] = useState(false);
    const [counterpartyName, setCounterpartyName] = useState('');

    useEffect(() => {
        if (transaction && isOpen) {
            setDescription(transaction.description || '');
            setCategory(transaction.category || '');
            setIsIgnored(transaction.is_ignored || false);
            setCounterpartyName(transaction.counterparty_name || '');
        }
    }, [transaction, isOpen]);

    if (!isOpen || !transaction) return null;

    const handleSave = () => {
        if (!description.trim()) {
            alert('A descrição é obrigatória.');
            return;
        }
        if (!category) {
            alert('A categoria é obrigatória.');
            return;
        }

        onSave({
            description,
            category,
            category_override: category,
            is_ignored: isIgnored,
            counterparty_name: counterpartyName
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="px-8 py-6 flex items-center justify-between border-b border-gray-50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600">
                            <Edit2 size={20} />
                        </div>
                        <h2 className="text-xl font-bold text-gray-900 leading-tight">
                            Editar Transação
                        </h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-gray-600"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">

                    {/* Read Only Context */}
                    <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-3">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-gray-400">Data</span>
                            <span className="text-sm font-bold text-gray-900">
                                {new Date(transaction.date).toLocaleDateString('pt-BR')}
                            </span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-gray-400">Conta / Banco</span>
                            <span className="text-sm font-bold text-gray-900 capitalize">
                                {transaction.account_name || transaction.bank || 'Desconhecido'}
                            </span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-gray-400">ID Externo</span>
                            <span className="text-sm font-bold text-gray-900 truncate max-w-[150px]" title={transaction.id}>
                                {transaction.id}
                            </span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-gray-400">Valor</span>
                            <span className={cn(
                                "text-sm font-bold",
                                transaction.type === 'DEBIT' ? "text-red-500" : "text-green-500"
                            )}>
                                {transaction.type === 'DEBIT' ? '-' : '+'} {formatCurrency(Math.abs(transaction.amount))}
                            </span>
                        </div>
                    </div>

                    {/* Editable Fields */}
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                                Descrição *
                            </label>
                            <input
                                type="text"
                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Descrição da transação"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                                Categoria *
                            </label>
                            <select
                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                            >
                                <option value="" disabled>Selecione uma categoria</option>
                                {categories.map(c => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                                Favorecido / Pagador (Opcional)
                            </label>
                            <input
                                type="text"
                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
                                value={counterpartyName}
                                onChange={(e) => setCounterpartyName(e.target.value)}
                                placeholder="Nome da pessoa ou empresa"
                            />
                        </div>

                        <div className="flex justify-between items-center p-4 bg-gray-50 border border-gray-200 rounded-xl mt-4">
                            <div>
                                <h4 className="text-sm font-bold text-gray-900">Ignorar nos cálculos</h4>
                                <p className="text-xs text-gray-500 mt-1">
                                    Não contabilizar em painéis e totais
                                </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    checked={isIgnored}
                                    onChange={(e) => setIsIgnored(e.target.checked)}
                                />
                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-100 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                            </label>
                        </div>

                    </div>
                </div>

                {/* Actions */}
                <div className="px-8 py-6 bg-gray-50/50 flex flex-col md:flex-row gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 px-6 py-3 rounded-2xl text-sm font-bold text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-all border border-transparent"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleSave}
                        className="flex-1 px-6 py-3 rounded-2xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all hover:-translate-y-0.5"
                    >
                        Salvar Alterações
                    </button>
                </div>
            </div>
        </div>
    );
}
