import React from 'react';
import { TrendingUp, TrendingDown, DollarSign, Activity } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { cn } from '@/lib/utils';

export interface AnnualKPIProps {
    totalRevenue: number;
    totalExpenses: number;
    netBalance: number;
    transactionCount: number;
    avgMonthlyRevenue: number;
    avgMonthlyExpenses: number;
    bestMonth?: { month: number; value: number };
    worstMonth?: { month: number; value: number };
    loading?: boolean;
}

export function AnnualKPISection({
    totalRevenue,
    totalExpenses,
    netBalance,
    transactionCount,
    avgMonthlyRevenue,
    avgMonthlyExpenses,
    loading
}: AnnualKPIProps) {

    if (loading) {
        return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-32 bg-white rounded-2xl border border-gray-100 animate-pulse" />
                ))}
            </div>
        );
    }

    const isNetPositive = netBalance >= 0;
    const savingsRate = totalRevenue > 0 ? (netBalance / totalRevenue) * 100 : 0;

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {/* Total Receitas */}
            <div className="group bg-white rounded-2xl p-5 border border-gray-200/50 shadow-[0_2px_10px_rgb(0,0,0,0.02)] transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#8B5CF6]/10 text-[#8B5CF6]">
                            <TrendingUp size={20} />
                        </div>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Receitas</p>
                    </div>
                </div>
                <p className="text-2xl font-black tracking-tight text-[#1A1A2E] tabular-nums mt-1">
                    {formatCurrency(totalRevenue)}
                </p>
                <div className="flex items-center gap-2 mt-2 text-xs font-semibold text-gray-400">
                    <span className="text-emerald-500 bg-emerald-50 px-1.5 py-0.5 rounded">
                        {formatCurrency(avgMonthlyRevenue)}
                    </span>
                    média mensal
                </div>
            </div>

            {/* Total Despesas */}
            <div className="group bg-white rounded-2xl p-5 border border-gray-200/50 shadow-[0_2px_10px_rgb(0,0,0,0.02)] transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-gray-100 text-gray-500">
                            <TrendingDown size={20} />
                        </div>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Despesas</p>
                    </div>
                </div>
                <p className="text-2xl font-black tracking-tight text-[#1A1A2E] tabular-nums mt-1">
                    {formatCurrency(totalExpenses)}
                </p>
                <div className="flex items-center gap-2 mt-2 text-xs font-semibold text-gray-400">
                    <span className="text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                        {formatCurrency(avgMonthlyExpenses)}
                    </span>
                    média mensal
                </div>
            </div>

            {/* Saldo Líquido */}
            <div className="group bg-white rounded-2xl p-5 border border-gray-200/50 shadow-[0_2px_10px_rgb(0,0,0,0.02)] transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className={cn(
                            "p-2.5 rounded-xl",
                            isNetPositive ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                        )}>
                            <DollarSign size={20} />
                        </div>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Saldo Líquido</p>
                    </div>
                </div>
                <p className={cn(
                    "text-2xl font-black tracking-tight tabular-nums mt-1",
                    isNetPositive ? "text-emerald-600" : "text-rose-600"
                )}>
                    {isNetPositive ? '+' : '−'} {formatCurrency(Math.abs(netBalance))}
                </p>
                <div className="flex items-center gap-2 mt-2 text-xs font-semibold text-gray-400">
                    <span className={cn(
                        "px-1.5 py-0.5 rounded",
                        isNetPositive ? "text-emerald-600 bg-emerald-50" : "text-rose-600 bg-rose-50"
                    )}>
                        {Math.abs(savingsRate).toFixed(1)}% {isNetPositive ? 'poupado' : 'déficit'}
                    </span>
                    margem líquida
                </div>
            </div>

            {/* Total Transações */}
            <div className="group bg-white rounded-2xl p-5 border border-gray-200/50 shadow-[0_2px_10px_rgb(0,0,0,0.02)] transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-500">
                            <Activity size={20} />
                        </div>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Transações</p>
                    </div>
                </div>
                <p className="text-2xl font-black tracking-tight text-[#1A1A2E] tabular-nums mt-1">
                    {transactionCount.toLocaleString('pt-BR')} <span className="text-sm font-semibold text-gray-400">vols</span>
                </p>
                <div className="flex items-center gap-2 mt-2 text-xs font-semibold text-gray-400">
                    <span className="text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                         {Math.round(transactionCount / 12)}
                    </span>
                    operações em média/mês
                </div>
            </div>
        </div>
    );
}
