'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, TrendingUp, X, CheckCircle2 } from 'lucide-react';

interface Alert {
    id?: string;
    category: string;
    currentSpent: number;
    limit: number;
    percentageUsed: number;
    alertLevel: 'safe' | 'warning' | 'danger' | 'exceeded';
    projectedTotal: number;
    daysRemaining: number;
    message: string;
}

export function SpendingAlerts() {
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadAlerts();

        // Recarregar a cada hora
        const interval = setInterval(loadAlerts, 60 * 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    async function loadAlerts() {
        try {
            setLoading(true);
            const response = await fetch('/api/alerts/current');
            if (response.ok) {
                const data = await response.json();
                setAlerts(data.alerts || []);
            }
        } catch (error) {
            console.error('Error loading alerts:', error);
        } finally {
            setLoading(false);
        }
    }

    async function dismissAlert(alertId?: string) {
        if (!alertId) return;
        try {
            await fetch(`/api/alerts/dismiss/${alertId}`, { method: 'POST' });
            loadAlerts(); // Recarrega os alertas limpos
        } catch (error) {
            console.error('Error dismissing alert:', error);
        }
    }

    if (loading) {
        return (
            <div className="animate-pulse h-32 bg-slate-100 rounded-xl border-slate-200" />
        );
    }

    if (alerts.length === 0) {
        return (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl shadow-sm p-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
                        <CheckCircle2 size={24} />
                    </div>
                    <div>
                        <h3 className="font-semibold text-emerald-900">Tudo sob controle!</h3>
                        <p className="text-sm text-emerald-700">
                            Seus gastos estão dentro dos limites estabelecidos projetados.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {alerts.map((alert, index) => (
                <AlertCard
                    key={alert.id || index.toString()}
                    alert={alert}
                    onDismiss={() => dismissAlert(alert.id)}
                />
            ))}
        </div>
    );
}

function AlertCard({ alert, onDismiss }: { alert: Alert; onDismiss: () => void }) {
    const colors = {
        warning: {
            bg: 'bg-amber-50',
            border: 'border-amber-200',
            icon: 'text-amber-500',
            text: 'text-amber-900',
            bar: 'bg-amber-400'
        },
        danger: {
            bg: 'bg-rose-50',
            border: 'border-rose-200',
            icon: 'text-rose-500',
            text: 'text-rose-900',
            bar: 'bg-rose-500'
        },
        exceeded: {
            bg: 'bg-red-100',
            border: 'border-red-400',
            icon: 'text-red-600',
            text: 'text-red-950',
            bar: 'bg-red-600'
        },
        safe: { // Adicionando safe block para lint, embora safes não devam renderizar aqui caso existam
            bg: 'bg-emerald-50',
            border: 'border-emerald-200',
            icon: 'text-emerald-500',
            text: 'text-emerald-900',
            bar: 'bg-emerald-400'
        }
    } as Record<Alert['alertLevel'], any>;

    const style = colors[alert.alertLevel] || colors.warning;

    return (
        <div className={`${style.bg} border ${style.border} rounded-xl shadow-sm p-4 transition-all hover:shadow-md`}>
            <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                    <div className={`${style.icon}`}>
                        <AlertCircle size={24} />
                    </div>
                    <div>
                        <h3 className={`font-semibold ${style.text}`}>
                            {alert.category} - {alert.percentageUsed}% consumido
                        </h3>
                        <p className="text-sm font-medium text-slate-600">
                            R$ {alert.currentSpent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} de R$ {alert.limit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                    </div>
                </div>

                {alert.id && ( // Só permite dismiss se existir tracking ID do backend
                    <button
                        onClick={onDismiss}
                        className="text-slate-400 hover:text-slate-700 transition-colors"
                        title="Ignorar aviso por hoje"
                    >
                        <X size={20} />
                    </button>
                )}
            </div>

            {/* Progress Bar */}
            <div className="mb-4 mt-2">
                <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden w-full">
                    <div
                        className={`h-full transition-all duration-1000 ease-out ${style.bar}`}
                        style={{ width: `${Math.min(alert.percentageUsed, 100)}%` }}
                    />
                </div>
            </div>

            {/* Projeção */}
            {alert.projectedTotal > alert.limit && (
                <div className="bg-white/60 rounded-lg p-3 mb-3 border border-white/40">
                    <div className="flex items-center gap-2 text-sm font-medium">
                        <TrendingUp size={16} className={style.icon} />
                        <span className={style.text}>
                            Projeção mês: R$ {alert.projectedTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            <span className="opacity-75"> (R$ {(alert.projectedTotal - alert.limit).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} acima da meta)</span>
                        </span>
                    </div>
                </div>
            )}

            {/* Mensagem principal tratada multiline */}
            <div className="text-sm font-medium text-slate-700 whitespace-pre-line leading-relaxed border-l-2 border-slate-300 pl-3">
                {alert.message}
            </div>

            {/* Dias restantes */}
            <div className="mt-3 text-xs font-semibold text-slate-500 text-right uppercase tracking-wider">
                Faltam {alert.daysRemaining} dias para o fim do mês
            </div>
        </div >
    );
}
