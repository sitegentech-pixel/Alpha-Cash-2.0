'use client';

import { useState } from 'react';
import { X, Target, Calendar, BarChart3, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

interface NewGoalModalProps {
    onClose: () => void;
    onSuccess: () => void;
}

const TEMPLATES = [
    { type: 'travel', icon: '🏖️', color: '#3b82f6', title: 'Viagem' },
    { type: 'purchase', icon: '🚗', color: '#10b981', title: 'Compra' },
    { type: 'emergency', icon: '🛡️', color: '#f59e0b', title: 'Reserva' },
    { type: 'investment', icon: '📈', color: '#8b5cf6', title: 'Investimento' },
    { type: 'debt', icon: '💳', color: '#ef4444', title: 'Dívida' },
    { type: 'custom', icon: '🎯', color: '#6366f1', title: 'Personalizada' },
];

export function NewGoalModal({ onClose, onSuccess }: NewGoalModalProps) {
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        target_amount: '',
        monthly_contribution: '',
        target_date: '',
        icon: '🎯',
        color: '#6366f1',
        type: 'custom',
        priority: 3
    });

    const selectTemplate = (template: any) => {
        setFormData(prev => ({
            ...prev,
            type: template.type,
            icon: template.icon,
            color: template.color,
            title: template.title === 'Personalizada' ? '' : template.title
        }));
    };

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!formData.title || !formData.target_amount) {
            toast.error('Preencha os campos obrigatórios');
            return;
        }

        setLoading(true);
        try {
            const response = await fetch('/api/goals', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData,
                    target_amount: parseFloat(formData.target_amount),
                    monthly_contribution: formData.monthly_contribution ? parseFloat(formData.monthly_contribution) : null,
                    target_date: formData.target_date || null,
                    start_date: new Date().toISOString().split('T')[0]
                })
            });

            if (!response.ok) throw new Error('Erro ao criar meta');

            toast.success('Meta criada com sucesso!');
            onSuccess();
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-300 max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
                            <Sparkles className="text-indigo-500" size={24} />
                            Nova Meta Financeira
                        </h2>
                        <p className="text-slate-500 font-medium">Defina seu próximo grande objetivo</p>
                    </div>
                    <button onClick={onClose} className="p-3 hover:bg-white hover:shadow-md rounded-2xl transition-all text-slate-400 hover:text-slate-600">
                        <X size={24} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-8 space-y-8 overflow-y-auto flex-1 custom-scrollbar">
                    {/* Templates Selection */}
                    <div>
                        <label className="block text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">
                            Sugestões Rápidas
                        </label>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                            {TEMPLATES.map((t) => (
                                <button
                                    key={t.type}
                                    type="button"
                                    onClick={() => selectTemplate(t)}
                                    className={`flex flex-col items-center p-3 rounded-2xl border-2 transition-all gap-2 ${formData.type === t.type
                                        ? 'border-indigo-500 bg-indigo-50/30 ring-4 ring-indigo-50'
                                        : 'border-slate-100 bg-white hover:border-slate-200'
                                        }`}
                                >
                                    <span className="text-2xl">{t.icon}</span>
                                    <span className="text-[10px] font-bold text-slate-600 uppercase">{t.title}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Title */}
                        <div className="md:col-span-2">
                            <label className="block text-sm font-bold text-slate-700 mb-2">Nome da Meta *</label>
                            <input
                                type="text"
                                required
                                value={formData.title}
                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                placeholder="Ex: Viagem para o Japão 2026"
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-slate-100 focus:border-indigo-500 focus:bg-white rounded-2xl outline-none transition-all font-bold text-lg"
                            />
                        </div>

                        {/* Target Amount */}
                        <div>
                            <label className="block text-sm font-bold text-slate-700 mb-2">Quanto você quer juntar? *</label>
                            <div className="relative">
                                <span className="absolute left-5 top-1/2 -translate-y-1/2 font-bold text-slate-400">R$</span>
                                <input
                                    type="number"
                                    step="0.01"
                                    required
                                    value={formData.target_amount}
                                    onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })}
                                    placeholder="0,00"
                                    className="w-full pl-12 pr-5 py-4 bg-slate-50 border-2 border-slate-100 focus:border-indigo-500 focus:bg-white rounded-2xl outline-none transition-all font-bold"
                                />
                            </div>
                        </div>

                        {/* Monthly Contribution */}
                        <div>
                            <label className="block text-sm font-bold text-slate-700 mb-2">Quanto pretende poupar p/ mês?</label>
                            <div className="relative">
                                <span className="absolute left-5 top-1/2 -translate-y-1/2 font-bold text-slate-400">R$</span>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={formData.monthly_contribution}
                                    onChange={(e) => setFormData({ ...formData, monthly_contribution: e.target.value })}
                                    placeholder="Opcional"
                                    className="w-full pl-12 pr-5 py-4 bg-slate-50 border-2 border-slate-100 focus:border-indigo-500 focus:bg-white rounded-2xl outline-none transition-all font-bold"
                                />
                            </div>
                        </div>

                        {/* Target Date */}
                        <div>
                            <label className="block text-sm font-bold text-slate-700 mb-2">Prazo Final (Opcional)</label>
                            <div className="relative">
                                <Calendar className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                <input
                                    type="date"
                                    value={formData.target_date}
                                    onChange={(e) => setFormData({ ...formData, target_date: e.target.value })}
                                    className="w-full pl-12 pr-5 py-4 bg-slate-50 border-2 border-slate-100 focus:border-indigo-500 focus:bg-white rounded-2xl outline-none transition-all font-medium"
                                />
                            </div>
                        </div>

                        {/* Icon & Color */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-2">Ícone</label>
                                <input
                                    type="text"
                                    maxLength={2}
                                    value={formData.icon}
                                    onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                                    className="w-full px-5 py-4 bg-slate-50 border-2 border-slate-100 focus:border-indigo-500 focus:bg-white rounded-2xl outline-none transition-all text-center text-xl"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 mb-2">Cor</label>
                                <input
                                    type="color"
                                    value={formData.color}
                                    onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                                    className="w-full h-[60px] p-1 bg-slate-50 border-2 border-slate-100 rounded-2xl cursor-pointer"
                                />
                            </div>
                        </div>
                    </div>
                </form>

                {/* Footer */}
                <div className="p-8 border-t border-slate-100 bg-slate-50/50 flex gap-4">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-6 py-4 text-slate-500 font-bold hover:text-slate-700 transition-colors"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={loading}
                        className="flex-1 px-8 py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={20} className="animate-spin" />
                                Criando...
                            </>
                        ) : (
                            'Criar Meta Agora'
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
