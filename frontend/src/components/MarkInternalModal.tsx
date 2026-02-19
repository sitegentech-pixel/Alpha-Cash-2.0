'use client';

import React from 'react';
import { cn, formatCurrency } from '@/lib/utils';
import { X, AlertCircle, Link } from 'lucide-react';

import { Transaction } from '@/services/transactionService';

interface MarkInternalModalProps {
    transaction: Transaction | null;
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

export function MarkInternalModal({ transaction, isOpen, onClose, onConfirm }: MarkInternalModalProps) {
    if (!isOpen || !transaction) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="px-8 py-6 flex items-center justify-between border-b border-gray-50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600">
                            <Link size={20} />
                        </div>
                        <h2 className="text-xl font-bold text-gray-900 leading-tight">
                            Confirmar Transferência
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
                <div className="p-8 space-y-6">
                    <p className="text-gray-600 leading-relaxed">
                        Esta transação será marcada como transferência interna e será
                        <strong className="text-gray-900 mx-1">EXCLUÍDA</strong>
                        do cálculo de receitas e despesas.
                    </p>

                    {/* Transaction Card */}
                    <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-3">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-gray-400">Data</span>
                            <span className="text-sm font-bold text-gray-900">
                                {new Date(transaction.date).toLocaleDateString('pt-BR')}
                            </span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-gray-400">Descrição</span>
                            <span className="text-sm font-bold text-gray-900 truncate max-w-[200px]">
                                {transaction.description}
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

                    {/* Warning Box */}
                    <div className="flex gap-3 p-4 bg-amber-50 rounded-2xl border border-amber-100">
                        <AlertCircle className="text-amber-500 shrink-0" size={20} />
                        <p className="text-xs text-amber-800 leading-normal">
                            <strong>Importante:</strong> Marque também a transação correspondente no outro banco para evitar inconsistências no saldo.
                        </p>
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
                        onClick={onConfirm}
                        className="flex-1 px-6 py-3 rounded-2xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all hover:-translate-y-0.5"
                    >
                        Confirmar Marcação
                    </button>
                </div>
            </div>
        </div>
    );
}
