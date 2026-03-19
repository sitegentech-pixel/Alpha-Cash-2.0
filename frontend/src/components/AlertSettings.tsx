import React, { useState, useEffect } from 'react';
import { AlertCircle, Plus, Trash2, Edit2, Loader2, CheckCircle2 } from 'lucide-react';

export interface SpendingAlert {
    id: string;
    category: string;
    monthlyLimit: number;
}

export function AlertSettings() {
    const [alerts, setAlerts] = useState<SpendingAlert[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [newCategory, setNewCategory] = useState('');
    const [newLimit, setNewLimit] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        fetchAlerts();
    }, []);

    const fetchAlerts = async () => {
        try {
            const res = await fetch('/api/proxy/alerts/current');
            if (!res.ok) throw new Error('Falha ao carregar os limites');
            const data = await res.json();
            setAlerts(data.alerts.map((a: any) => ({
                id: a.id,
                category: a.category,
                monthlyLimit: a.monthlyLimit
            })));
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newCategory || !newLimit) return;

        setIsSubmitting(true);
        setError(null);

        try {
            const res = await fetch('/api/proxy/alerts/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ category: newCategory, monthlyLimit: Number(newLimit) })
            });

            if (!res.ok) {
                const d = await res.json();
                throw new Error(d.error || 'Erro ao criar limite');
            }

            setNewCategory('');
            setNewLimit('');
            await fetchAlerts();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        try {
            setAlerts(alerts.filter(a => a.id !== id)); // Optimistic UI
            const res = await fetch(`/api/proxy/alerts/${id}`, {
                method: 'DELETE'
            });
            if (!res.ok) throw new Error('Falha ao deletar limite');
        } catch (err: any) {
            setError(err.message);
            await fetchAlerts(); // Revert on failure
        }
    };

    const categories = [
        'Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Outros'
    ];

    if (loading) return <div className="flex justify-center p-8"><Loader2 className="animate-spin text-teal-600" /></div>;

    return (
        <div className="bg-white rounded-[24px] border border-teal-100 shadow-md overflow-hidden">
            <div className="bg-gradient-to-r from-teal-50 to-cyan-50 border-b border-teal-100 p-6">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-teal-600 rounded-xl text-white shadow-sm">
                        <AlertCircle size={24} />
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-teal-900 tracking-tight">Limites de Gastos</h2>
                        <p className="text-teal-700 font-medium text-sm">Configure alertas para quando estiver gastando demais.</p>
                    </div>
                </div>
            </div>
            <div className="p-6 space-y-6">
                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-3xl text-sm flex gap-3 items-center">
                        <AlertCircle className="w-5 h-5 shrink-0" />
                        <div>
                            <p className="font-bold">Erro</p>
                            <p>{error}</p>
                        </div>
                    </div>
                )}

                {/* Existing Alerts */}
                {alerts.length > 0 ? (
                    <div className="space-y-4">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Seus Limites Ativos</h3>
                        <div className="grid gap-3">
                            {alerts.map((alert) => (
                                <div key={alert.id} className="flex items-center justify-between p-4 rounded-2xl border-2 border-slate-100 bg-white hover:border-teal-200 transition-colors shadow-sm group">
                                    <div>
                                        <p className="font-bold text-slate-800 text-lg">{alert.category}</p>
                                        <p className="text-sm font-mono text-slate-500 font-bold">
                                            R$ {alert.monthlyLimit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} / mês
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => handleDelete(alert.id)}
                                        className="p-3 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                                    >
                                        <Trash2 size={20} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="text-center p-8 border-2 border-dashed border-teal-100 rounded-3xl bg-teal-50/50">
                        <CheckCircle2 className="mx-auto h-12 w-12 text-teal-300 mb-4" />
                        <p className="text-teal-800 font-bold text-lg">Nenhum limite configurado.</p>
                        <p className="text-teal-600/80 font-medium">Crie um limite abaixo para começar a receber alertas.</p>
                    </div>
                )}

                {/* Create New Alert Form */}
                <div className="pt-6 border-t-2 border-slate-50">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-4">Adicionar Novo Limite</h3>
                    <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-4">
                        <div className="flex-1">
                            <select
                                required
                                value={newCategory}
                                onChange={(e) => setNewCategory(e.target.value)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-slate-100 focus:border-teal-500 focus:bg-white rounded-2xl outline-none transition-all font-bold text-slate-700"
                            >
                                <option value="" disabled>Selecione a Categoria</option>
                                {categories.filter(c => !alerts.find(a => a.category === c)).map(c => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>
                        <div className="flex-1 relative">
                            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 font-bold">R$</span>
                            <input
                                type="number"
                                required
                                min="1"
                                step="0.01"
                                placeholder="0,00"
                                value={newLimit}
                                onChange={(e) => setNewLimit(e.target.value)}
                                className="w-full pl-12 pr-5 py-4 bg-slate-50 border-2 border-slate-100 focus:border-teal-500 focus:bg-white rounded-2xl outline-none transition-all font-bold font-mono text-slate-900"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="bg-teal-600 hover:bg-teal-700 px-8 py-4 text-white rounded-2xl font-bold shadow-xl shadow-teal-100 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                            Adicionar
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
