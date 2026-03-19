'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { X, ArrowUpCircle, ArrowDownCircle, ArrowLeftRight, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Wallet {
    id: string;
    name: string;
    color: string;
    icon: string;
    balance?: number;
}

interface AddTransactionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    defaultWalletId?: string;
}

type TabType = 'manual' | 'transfer';
type TransactionType = 'CREDIT' | 'DEBIT';

export const AddTransactionModal = ({ isOpen, onClose, onSuccess, defaultWalletId }: AddTransactionModalProps) => {
    const [tab, setTab] = useState<TabType>('manual');
    const [wallets, setWallets] = useState<Wallet[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    // Manual form state
    const [type, setType] = useState<TransactionType>('DEBIT');
    const [amount, setAmount] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('');
    const [walletId, setWalletId] = useState(defaultWalletId ?? '');

    // Transfer form state
    const [fromWalletId, setFromWalletId] = useState('');
    const [toWalletId, setToWalletId] = useState('');
    const [transferAmount, setTransferAmount] = useState('');
    const [transferDate, setTransferDate] = useState(new Date().toISOString().split('T')[0]);
    const [transferDescription, setTransferDescription] = useState('');
    const [fromBalance, setFromBalance] = useState<number | null>(null);

    const fetchWallets = useCallback(async () => {
        const res = await fetch('/api/wallets');
        if (res.ok) {
            const data = await res.json();
            setWallets(data);
        }
    }, []);

    const fetchWalletBalance = useCallback(async (id: string) => {
        if (!id) { setFromBalance(null); return; }
        const res = await fetch(`/api/wallets/${id}`);
        if (res.ok) {
            const data = await res.json();
            setFromBalance(data.balance ?? null);
        }
    }, []);

    useEffect(() => {
        if (isOpen) fetchWallets();
    }, [isOpen, fetchWallets]);

    useEffect(() => {
        if (fromWalletId) fetchWalletBalance(fromWalletId);
    }, [fromWalletId, fetchWalletBalance]);

    const resetForm = () => {
        setError(null);
        setSuccess(false);
        setAmount('');
        setDescription('');
        setCategory('');
        setTransferAmount('');
        setTransferDescription('');
        setFromBalance(null);
        setFromWalletId('');
        setToWalletId('');
    };

    const handleClose = () => {
        resetForm();
        onClose();
    };

    const suggestCategory = (desc: string): string => {
        const rules = [
            { keywords: ['mercado', 'supermercado', 'ifood', 'delivery', 'restaurante', 'açougue'], category: 'Alimentação' },
            { keywords: ['uber', '99', 'taxi', 'gasolina', 'posto', 'pedágio'], category: 'Transporte' },
            { keywords: ['aluguel', 'condomínio', 'água', 'luz', 'energia', 'internet'], category: 'Moradia' },
            { keywords: ['netflix', 'spotify', 'prime', 'disney', 'globoplay', 'apple'], category: 'Assinaturas' },
            { keywords: ['salário', 'salario', 'freelance', 'pagamento'], category: 'Renda' },
        ];
        const lower = desc.toLowerCase();
        for (const rule of rules) {
            if (rule.keywords.some(k => lower.includes(k))) return rule.category;
        }
        return '';
    };

    const handleDescriptionChange = (value: string) => {
        setDescription(value);
        if (!category) setCategory(suggestCategory(value));
    };

    const handleManualSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            const res = await fetch('/api/transactions/manual', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ amount: parseFloat(amount), type, date, description, category, wallet_id: walletId }),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.error ?? 'Erro ao criar transação');
                return;
            }

            // ✅ Disparar evento para atualizar cards
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('transaction-created'));
            }

            setSuccess(true);
            setTimeout(() => { handleClose(); onSuccess(); }, 1200);
        } finally {
            setIsLoading(false);
        }
    };

    const handleTransferSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            const res = await fetch('/api/transactions/transfer', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: parseFloat(transferAmount),
                    date: transferDate,
                    from_wallet_id: fromWalletId,
                    to_wallet_id: toWalletId,
                    description: transferDescription || 'Transferência entre contas',
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setError(data.error ?? 'Erro ao criar transferência');
                return;
            }

            setSuccess(true);
            setTimeout(() => { handleClose(); onSuccess(); }, 1200);
        } finally {
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-900">Novo Lançamento</h2>
                    <button onClick={handleClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
                        <X size={20} className="text-gray-500" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex gap-1 p-4 pb-0">
                    {[
                        { id: 'manual' as TabType, label: 'Lançamento', icon: type === 'CREDIT' ? ArrowUpCircle : ArrowDownCircle },
                        { id: 'transfer' as TabType, label: 'Transferência', icon: ArrowLeftRight },
                    ].map(t => (
                        <button
                            key={t.id}
                            onClick={() => { setTab(t.id); resetForm(); }}
                            className={cn(
                                'flex items-center gap-2 flex-1 px-4 py-2.5 rounded-xl text-sm font-bold transition-all',
                                tab === t.id
                                    ? 'bg-gray-900 text-white shadow-sm'
                                    : 'text-gray-500 hover:bg-gray-50'
                            )}
                        >
                            <t.icon size={16} />
                            {t.label}
                        </button>
                    ))}
                </div>

                <div className="p-6">
                    {/* Feedback */}
                    {error && (
                        <div className="mb-4 flex items-start gap-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
                            <AlertCircle size={18} className="mt-0.5 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}
                    {success && (
                        <div className="mb-4 flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm">
                            <CheckCircle size={18} />
                            <span>Lançado com sucesso!</span>
                        </div>
                    )}

                    {/* Manual Form */}
                    {tab === 'manual' && (
                        <form onSubmit={handleManualSubmit} className="space-y-4">
                            {/* Type selector */}
                            <div className="flex gap-2">
                                {(['DEBIT', 'CREDIT'] as TransactionType[]).map(t => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => setType(t)}
                                        className={cn(
                                            'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold border-2 transition-all',
                                            t === 'DEBIT'
                                                ? type === 'DEBIT'
                                                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                                                    : 'border-gray-200 text-gray-400 hover:bg-gray-50'
                                                : type === 'CREDIT'
                                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                                    : 'border-gray-200 text-gray-400 hover:bg-gray-50'
                                        )}
                                    >
                                        {t === 'DEBIT' ? <ArrowDownCircle size={16} /> : <ArrowUpCircle size={16} />}
                                        {t === 'DEBIT' ? 'Saída' : 'Entrada'}
                                    </button>
                                ))}
                            </div>

                            <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                placeholder="Valor (R$)"
                                required
                                value={amount}
                                onChange={e => setAmount(e.target.value)}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-bold text-gray-900 placeholder:text-gray-400"
                            />

                            <input
                                type="text"
                                placeholder="Descrição"
                                required
                                value={description}
                                onChange={e => handleDescriptionChange(e.target.value)}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-medium placeholder:text-gray-400"
                            />

                            <input
                                type="text"
                                placeholder="Categoria (ex: Alimentação)"
                                value={category}
                                onChange={e => setCategory(e.target.value)}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-medium placeholder:text-gray-400"
                            />

                            <input
                                type="date"
                                required
                                value={date}
                                onChange={e => setDate(e.target.value)}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-medium"
                            />

                            <select
                                required
                                value={walletId}
                                onChange={e => setWalletId(e.target.value)}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-medium"
                            >
                                <option value="">Selecione o banco</option>
                                {wallets.map(w => (
                                    <option key={w.id} value={w.id}>{w.name}</option>
                                ))}
                            </select>

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isLoading ? <Loader2 size={18} className="animate-spin" /> : 'Lançar'}
                            </button>
                        </form>
                    )}

                    {/* Transfer Form */}
                    {tab === 'transfer' && (
                        <form onSubmit={handleTransferSubmit} className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Conta Origem</label>
                                <select
                                    required
                                    value={fromWalletId}
                                    onChange={e => setFromWalletId(e.target.value)}
                                    className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-medium"
                                >
                                    <option value="">Selecione a conta</option>
                                    {wallets.map(w => (
                                        <option key={w.id} value={w.id}>{w.name}</option>
                                    ))}
                                </select>
                                {fromBalance !== null && (
                                    <p className={cn("text-xs mt-1.5 font-bold", fromBalance < 0 ? "text-rose-500" : "text-gray-500")}>
                                        Saldo disponível: R$ {fromBalance.toFixed(2)}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Conta Destino</label>
                                <select
                                    required
                                    value={toWalletId}
                                    onChange={e => setToWalletId(e.target.value)}
                                    className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-medium"
                                >
                                    <option value="">Selecione a conta</option>
                                    {wallets.filter(w => w.id !== fromWalletId).map(w => (
                                        <option key={w.id} value={w.id}>{w.name}</option>
                                    ))}
                                </select>
                            </div>

                            <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                placeholder="Valor (R$)"
                                required
                                value={transferAmount}
                                onChange={e => setTransferAmount(e.target.value)}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-bold placeholder:text-gray-400"
                            />

                            <input
                                type="date"
                                required
                                value={transferDate}
                                onChange={e => setTransferDate(e.target.value)}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-medium"
                            />

                            <input
                                type="text"
                                placeholder="Descrição (opcional)"
                                value={transferDescription}
                                onChange={e => setTransferDescription(e.target.value)}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-medium placeholder:text-gray-400"
                            />

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isLoading ? <Loader2 size={18} className="animate-spin" /> : 'Transferir'}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};
