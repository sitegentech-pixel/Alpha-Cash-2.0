'use client';

import React, { useState } from 'react';
import { Trash2, AlertTriangle, X, Loader2 } from 'lucide-react';

interface DeleteWalletModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void>;
    walletName: string;
    transactionCount?: number;
}

export const DeleteWalletModal = ({
    isOpen,
    onClose,
    onConfirm,
    walletName,
    transactionCount,
}: DeleteWalletModalProps) => {
    const [confirmText, setConfirmText] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isMatch = confirmText === walletName;

    const handleClose = () => {
        setConfirmText('');
        setError(null);
        setIsLoading(false);
        onClose();
    };

    const handleConfirm = async () => {
        if (!isMatch) return;
        setIsLoading(true);
        setError(null);
        try {
            await onConfirm();
            handleClose();
        } catch (err: any) {
            setError(err.message ?? 'Erro ao excluir. Tente novamente.');
        } finally {
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-rose-100 rounded-xl">
                            <Trash2 size={20} className="text-rose-600" />
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">Excluir Banco</h2>
                    </div>
                    <button onClick={handleClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
                        <X size={20} className="text-gray-500" />
                    </button>
                </div>

                <div className="p-6 space-y-5">
                    {/* Warning */}
                    <div className="flex gap-3 p-4 bg-rose-50 border border-rose-200 rounded-2xl">
                        <AlertTriangle size={20} className="text-rose-600 shrink-0 mt-0.5" />
                        <div className="text-sm text-rose-700">
                            <p className="font-bold mb-1">Esta ação é irreversível.</p>
                            <p>
                                O banco <strong>&quot;{walletName}&quot;</strong> e{' '}
                                {transactionCount && transactionCount > 0
                                    ? `todas as suas ${transactionCount} transação(ões) `
                                    : 'todas as suas transações '}
                                serão permanentemente excluídos.
                            </p>
                        </div>
                    </div>

                    {/* Confirm input */}
                    <div>
                        <label className="text-sm font-semibold text-gray-700 block mb-2">
                            Para confirmar, digite o nome do banco:
                        </label>
                        <p className="text-xs text-gray-500 mb-3 font-mono bg-gray-50 px-3 py-2 rounded-lg">
                            {walletName}
                        </p>
                        <input
                            type="text"
                            placeholder={`Digite "${walletName}"`}
                            value={confirmText}
                            onChange={e => setConfirmText(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && isMatch && handleConfirm()}
                            className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border border-gray-200 focus:ring-2 focus:ring-rose-400 focus:border-transparent font-medium placeholder:text-gray-400 transition-all"
                            autoFocus
                        />
                    </div>

                    {error && (
                        <div className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
                            {error}
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-3 pt-1">
                        <button
                            onClick={handleClose}
                            className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-all"
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={!isMatch || isLoading}
                            className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                        >
                            {isLoading ? (
                                <Loader2 size={18} className="animate-spin" />
                            ) : (
                                <>
                                    <Trash2 size={16} />
                                    Excluir
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
