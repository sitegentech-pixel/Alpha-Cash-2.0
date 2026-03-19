'use client';

import React, { useMemo } from 'react';
import { Lightbulb, TrendingUp, TrendingDown, AlertCircle, Calendar } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface MonthlyData {
    month: number;
    credits: number;
    debits: number;
    surplus: number;
}

interface InsightsPanelProps {
    months: MonthlyData[];
    totalRevenue: number;
    totalExpenses: number;
    year: number;
}

export function InsightsPanel({ months, totalRevenue, totalExpenses, year }: InsightsPanelProps) {
    const insights = useMemo(() => {
        const result = [];
        const validMonths = months.filter(m => m.credits > 0 || m.debits > 0);

        if (validMonths.length < 2) return [];

        // 1. Savings Rate Analysis
        const savingsRate = (totalRevenue - totalExpenses) / totalRevenue;
        if (savingsRate > 0.2) {
            result.push({
                type: 'positive',
                icon: TrendingUp,
                title: 'Desempenho de Poupança',
                description: `Sua taxa de poupança consolidada é de ${(savingsRate * 100).toFixed(1)}%. Este patamar indica uma gestão financeira resiliente.`
            });
        } else if (savingsRate < 0) {
            result.push({
                type: 'negative',
                icon: AlertCircle,
                title: 'Análise de Fluxo Deficitário',
                description: `As despesas anuais excederam as receitas em ${formatCurrency(Math.abs(totalRevenue - totalExpenses))}. Recomenda-se revisão estratégica.`
            });
        }

        // 2. Trend Analysis (Last 3 months vs Previous 3 months)
        if (validMonths.length >= 6) {
            const last3 = validMonths.slice(-3);
            const prev3 = validMonths.slice(-6, -3);

            const avgExpLast3 = last3.reduce((acc, m) => acc + m.debits, 0) / 3;
            const avgExpPrev3 = prev3.reduce((acc, m) => acc + m.debits, 0) / 3;

            if (avgExpLast3 > avgExpPrev3 * 1.15) {
                result.push({
                    type: 'warning',
                    icon: TrendingDown,
                    title: 'Variação Acima da Média',
                    description: `Identificamos uma expansão de ${((avgExpLast3 / avgExpPrev3 - 1) * 100).toFixed(0)}% nos gastos trimestrais comparado ao período anterior.`
                });
            } else if (avgExpLast3 < avgExpPrev3 * 0.9) {
                result.push({
                    type: 'positive',
                    icon: TrendingUp,
                    title: 'Eficiência Operacional',
                    description: `Houve uma contração de ${((1 - avgExpLast3 / avgExpPrev3) * 100).toFixed(0)}% nas despesas médias, otimizando o saldo operacional.`
                });
            }
        }

        // 3. Seasonality / Expensive Months
        const sortedByExpenses = [...validMonths].sort((a, b) => b.debits - a.debits);
        const mostExpensive = sortedByExpenses[0];
        if (mostExpensive) {
            const monthName = format(new Date(year, mostExpensive.month - 1, 1), 'MMMM', { locale: ptBR });
            result.push({
                type: 'neutral',
                icon: Calendar,
                title: 'Pico de Sazonalidade',
                description: `O mês de ${monthName} apresentou o maior volume transacional de saída, totalizando ${formatCurrency(mostExpensive.debits)}.`
            });
        }

        return result;
    }, [months, totalRevenue, totalExpenses, year]);

    if (!insights.length) return null;

    return (
        <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 lg:p-8 flex flex-col gap-6">
            <div className="flex items-center gap-4">
                <div className="p-3 bg-[#8B5CF6]/10 text-[#8B5CF6] rounded-2xl flex-shrink-0">
                    <Lightbulb size={24} strokeWidth={2} />
                </div>
                <div>
                    <h3 className="text-lg lg:text-xl font-semibold text-[#1A1A2E] tracking-tight">Sinais Automáticos</h3>
                    <p className="text-sm text-slate-500 mt-1">Análise de Inteligência</p>
                </div>
            </div>

            <div className="space-y-4">
                {insights.map((insight, idx) => (
                    <div key={idx} className={`p-5 rounded-2xl border ${insight.type === 'positive' ? 'bg-emerald-50/50 border-emerald-100/50' :
                        insight.type === 'negative' ? 'bg-rose-50/50 border-rose-100/50' :
                            insight.type === 'warning' ? 'bg-amber-50/50 border-amber-100/50' :
                                'bg-slate-50/50 border-slate-100'
                        }`}>
                        <div className="flex items-start gap-3.5">
                            <div className={`mt-0.5 p-1.5 rounded-full ${insight.type === 'positive' ? 'bg-emerald-100/50 text-emerald-600' :
                                insight.type === 'negative' ? 'bg-rose-100/50 text-rose-600' :
                                    insight.type === 'warning' ? 'bg-amber-100/50 text-amber-600' :
                                        'bg-slate-200/50 text-slate-600'
                                }`}>
                                <insight.icon size={18} strokeWidth={2.5} />
                            </div>
                            <div className="flex-1">
                                <h4 className={`text-sm font-semibold mb-1 tracking-tight ${insight.type === 'positive' ? 'text-emerald-800' :
                                    insight.type === 'negative' ? 'text-rose-800' :
                                        insight.type === 'warning' ? 'text-amber-800' :
                                            'text-slate-800'
                                    }`}>
                                    {insight.title}
                                </h4>
                                <p className="text-sm text-slate-600 leading-relaxed">
                                    {insight.description}
                                </p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
