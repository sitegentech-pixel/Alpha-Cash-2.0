'use client';

import React, { useState } from 'react';
import { X, Loader2, AlertCircle, CheckCircle } from 'lucide-react';

const PRESET_COLORS = [
    '#1a1a2e', '#16213e', '#0f3460', '#e94560',
    '#ff7a00', '#11c76f', '#00a99d', '#f7971e',
    '#6366f1', '#ec4899', '#14b8a6', '#f59e0b',
];

const PRESET_ICONS = [
    'wallet', 'landmark', 'credit-card', 'banknote',
    'building', 'piggy-bank', 'coins', 'trending-up',
];

interface AddWalletModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export const AddWalletModal = ({ isOpen, onClose, onSuccess }: AddWalletModalProps) => {
    const [name, setName] = useState('');
    const [color, setColor] = useState(PRESET_COLORS[0]);
    const [icon, setIcon] = useState(PRESET_ICONS[0]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const handleClose = () => {
        setName('');
        setColor(PRESET_COLORS[0]);
        setIcon(PRESET_ICONS[0]);
        setError(null);
        setSuccess(false);
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            const res = await fetch('/api/wallets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name.trim(), color, icon }),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.error ?? 'Erro ao criar banco');
                return;
            }

            setSuccess(true);
            setTimeout(() => { handleClose(); onSuccess(); }, 1000);
        } finally {
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-gray-900">Adicionar Banco</h2>
                    <button onClick={handleClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
                        <X size={20} className="text-gray-500" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    {/* Preview */}
                    <div
                        className="w-full h-16 rounded-2xl flex items-center justify-center transition-all shadow-lg"
                        style={{ backgroundColor: color }}
                    >
                        <span className="text-white font-bold text-lg">{name || 'Nome do Banco'}</span>
                    </div>

                    {error && (
                        <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
                            <AlertCircle size={16} />
                            <span>{error}</span>
                        </div>
                    )}

                    {success && (
                        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm">
                            <CheckCircle size={16} />
                            <span>Banco cadastrado!</span>
                        </div>
                    )}

                    <input
                        type="text"
                        placeholder="Nome do banco (ex: Caixa Econômica)"
                        required
                        maxLength={50}
                        value={name}
                        onChange={e => setName(e.target.value)}
                        className="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border-none focus:ring-2 focus:ring-gray-900 font-medium placeholder:text-gray-400"
                    />

                    {/* Color picker */}
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">Cor</label>
                        <div className="flex flex-wrap gap-2">
                            {PRESET_COLORS.map(c => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => setColor(c)}
                                    className="w-8 h-8 rounded-lg transition-all shadow-sm"
                                    style={{
                                        backgroundColor: c,
                                        outline: color === c ? `3px solid ${c}` : 'none',
                                        outlineOffset: '2px',
                                    }}
                                />
                            ))}
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isLoading || !name.trim()}
                        className="w-full py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {isLoading ? <Loader2 size={18} className="animate-spin" /> : 'Criar Banco'}
                    </button>
                </form>
            </div>
        </div>
    );
};
