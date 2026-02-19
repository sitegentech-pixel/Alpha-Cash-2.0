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
                    <div key={i} className="h-40 bg-gray-100 rounded-xl animate-pulse" />
                ))}
            </div>
        );
    }

    const isNetPositive = netBalance >= 0;
    const savingsRate = totalRevenue > 0 ? (netBalance / totalRevenue) * 100 : 0;

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {/* Total Receitas */}
            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-6 border border-green-200 transition-all hover:shadow-md">
                <div className="flex items-center justify-between mb-3">
                    <div className="p-3 bg-green-500 rounded-lg shadow-green-200 shadow-lg">
                        <TrendingUp className="text-white" size={24} />
                    </div>
                    <div className="text-right">
                        <p className="text-xs text-green-700 font-semibold uppercase tracking-wider">Média Mensal</p>
                        <p className="text-sm font-bold text-green-800">
                            {formatCurrency(avgMonthlyRevenue)}
                        </p>
                    </div>
                </div>

                <p className="text-sm text-green-700 mb-1 font-medium">Total de Receitas</p>
                <p className="text-2xl xl:text-3xl font-black text-green-900 tracking-tight">
                    {formatCurrency(totalRevenue)}
                </p>
            </div>

            {/* Total Despesas */}
            <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl p-6 border border-red-200 transition-all hover:shadow-md">
                <div className="flex items-center justify-between mb-3">
                    <div className="p-3 bg-red-500 rounded-lg shadow-red-200 shadow-lg">
                        <TrendingDown className="text-white" size={24} />
                    </div>
                    <div className="text-right">
                        <p className="text-xs text-red-700 font-semibold uppercase tracking-wider">Média Mensal</p>
                        <p className="text-sm font-bold text-red-800">
                            {formatCurrency(avgMonthlyExpenses)}
                        </p>
                    </div>
                </div>

                <p className="text-sm text-red-700 mb-1 font-medium">Total de Despesas</p>
                <p className="text-2xl xl:text-3xl font-black text-red-900 tracking-tight">
                    {formatCurrency(totalExpenses)}
                </p>
            </div>

            {/* Saldo Líquido */}
            <div className={cn(
                "bg-gradient-to-br rounded-xl p-6 border transition-all hover:shadow-md",
                isNetPositive
                    ? "from-indigo-50 to-indigo-100 border-indigo-200"
                    : "from-orange-50 to-orange-100 border-orange-200"
            )}>
                <div className="flex items-center justify-between mb-3">
                    <div className={cn(
                        "p-3 rounded-lg shadow-lg",
                        isNetPositive ? "bg-indigo-500 shadow-indigo-200" : "bg-orange-500 shadow-orange-200"
                    )}>
                        <DollarSign className="text-white" size={24} />
                    </div>
                    <div className="text-right">
                        <p className={cn(
                            "text-xs font-semibold uppercase tracking-wider",
                            isNetPositive ? "text-indigo-700" : "text-orange-700"
                        )}>
                            {isNetPositive ? 'Economia' : 'Déficit'}
                        </p>
                        <p className={cn(
                            "text-sm font-bold",
                            isNetPositive ? "text-indigo-800" : "text-orange-800"
                        )}>
                            {Math.abs(savingsRate).toFixed(1)}% {isNetPositive ? 'poupado' : 'da receita'}
                        </p>
                    </div>
                </div>

                <p className={cn(
                    "text-sm mb-1 font-medium",
                    isNetPositive ? "text-indigo-700" : "text-orange-700"
                )}>
                    Saldo Líquido
                </p>
                <p className={cn(
                    "text-2xl xl:text-3xl font-black tracking-tight",
                    isNetPositive ? "text-indigo-900" : "text-orange-900"
                )}>
                    {isNetPositive ? '+' : ''}{formatCurrency(netBalance)}
                </p>
            </div>

            {/* Total Transações */}
            <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-6 border border-purple-200 transition-all hover:shadow-md">
                <div className="flex items-center justify-between mb-3">
                    <div className="p-3 bg-purple-500 rounded-lg shadow-purple-200 shadow-lg">
                        <Activity className="text-white" size={24} />
                    </div>
                    <div className="text-right">
                        <p className="text-xs text-purple-700 font-semibold uppercase tracking-wider">Média / Mês</p>
                        <p className="text-sm font-bold text-purple-800">
                            {Math.round(transactionCount / 12)} trx
                        </p>
                    </div>
                </div>

                <p className="text-sm text-purple-700 mb-1 font-medium">Total de Transações</p>
                <p className="text-2xl xl:text-3xl font-black text-purple-900 tracking-tight">
                    {transactionCount.toLocaleString('pt-BR')}
                </p>
            </div>
        </div>
    );
}
