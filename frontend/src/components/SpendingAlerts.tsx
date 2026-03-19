'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, TrendingUp, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

interface AlertData {
    id: string;
    category: string;
    monthlyLimit: number;
    currentSpent: number;
    percentageUsed: number;
    projectedEndOfMonth: number;
    alertLevel: 'safe' | 'warning' | 'critical';
}

export function SpendingAlerts() {
    const [alerts, setAlerts] = useState<AlertData[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function fetchAlerts() {
            try {
                const res = await fetch('/api/proxy/alerts/current');
                if (!res.ok) throw new Error('Falha ao carregar os alertas de gastos');
                const data = await res.json();
                setAlerts(data.alerts);
            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        fetchAlerts();
    }, []);

    if (loading) {
        return (
            <div className="bg-teal-50/50 rounded-[24px] border-2 border-teal-100/50 shadow-sm animate-pulse h-64 flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-teal-400 font-bold animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 border-2 border-red-100 rounded-[24px] p-6 flex flex-col items-center text-center">
                <div className="p-3 bg-red-100 text-red-500 rounded-full mb-3">
                    <AlertCircle className="w-6 h-6" />
                </div>
                <p className="text-red-900 font-black text-lg">Houve um problema com os Alertas</p>
                <p className="text-red-700 font-medium mt-1">{error}</p>
            </div>
        );
    }

    if (alerts.length === 0) {
        return (
            <div className="bg-gradient-to-br from-white to-teal-50/30 border-2 border-teal-100/50 shadow-sm rounded-[24px] p-6 hover:shadow-md transition-all h-full flex flex-col justify-center items-center text-center">
                <div className="w-16 h-16 bg-teal-100 rounded-full flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-8 h-8 text-teal-600" />
                </div>
                <h3 className="text-xl font-black text-teal-900 mb-2">Tudo no Limite</h3>
                <p className="text-teal-600 font-medium max-w-sm">Você não tem limites de gastos configurados. Acesse as Metas para começar a vigiar seu dinheiro!</p>
            </div>
        );
    }

    const getAlertColor = (level: string) => {
        switch (level) {
            case 'critical': return 'bg-red-500';
            case 'warning': return 'bg-amber-400';
            default: return 'bg-teal-500';
        }
    };

    const getAlertBg = (level: string) => {
        switch (level) {
            case 'critical': return 'bg-red-50 border-red-100';
            case 'warning': return 'bg-amber-50 border-amber-100';
            default: return 'bg-white border-slate-100';
        }
    };

    const getAlertIcon = (level: string) => {
        switch (level) {
            case 'critical': return <AlertTriangle className="w-6 h-6 text-red-600 shrink-0" />;
            case 'warning': return <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />;
            default: return <CheckCircle2 className="w-6 h-6 text-teal-600 shrink-0" />;
        }
    };

    return (
        <div className="bg-white rounded-[24px] border border-teal-100 shadow-md overflow-hidden flex flex-col justify-between">
            <div className="bg-gradient-to-r from-teal-50 to-cyan-50 p-5 flex items-center gap-3">
                <div className="p-2.5 bg-teal-600 rounded-xl text-white shadow-sm flex-shrink-0">
                    <TrendingUp size={22} />
                </div>
                <div>
                    <h2 className="text-lg font-black text-teal-900 leading-tight">Monitor Fiscal</h2>
                    <p className="text-teal-700 font-bold text-[10px] uppercase tracking-wider">Limites da Categoria</p>
                </div>
            </div>

            <div className="p-1">
                <div className="divide-y divide-slate-100/50">
                    {alerts.map((alert) => (
                        <div key={alert.id} className={`p-4 mx-1 my-1 rounded-2xl transition-colors border-2 ${getAlertBg(alert.alertLevel)}`}>
                            <div className="flex justify-between items-start mb-4">
                                <div className="flex items-center gap-2">
                                    {getAlertIcon(alert.alertLevel)}
                                    <h4 className="font-black text-slate-900 text-lg">{alert.category}</h4>
                                </div>
                                <div className="text-right">
                                    <p className="font-mono font-black text-slate-900 text-lg">
                                        R$ {alert.currentSpent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </p>
                                    <p className="font-mono text-xs font-bold text-slate-400">
                                        de R$ {alert.monthlyLimit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between text-xs font-bold">
                                    <span className={`${alert.alertLevel === 'critical' ? 'text-red-700' : alert.alertLevel === 'warning' ? 'text-amber-700' : 'text-teal-700'}`}>
                                        {alert.percentageUsed}% utilizado
                                    </span>

                                    {alert.alertLevel !== 'safe' && (
                                        <span className="text-slate-500 font-medium font-mono flex items-center gap-1">
                                            Fim do Mês: ~R$ {alert.projectedEndOfMonth.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
                                        </span>
                                    )}
                                </div>

                                <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-black/5">
                                    <div
                                        className={`h-full rounded-full transition-all duration-1000 ease-out ${getAlertColor(alert.alertLevel)}`}
                                        style={{ width: `${Math.min(alert.percentageUsed, 100)}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
