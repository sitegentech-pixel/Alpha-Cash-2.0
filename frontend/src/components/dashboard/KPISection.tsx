import React from 'react';
import { Wallet, TrendingUp, TrendingDown, PiggyBank, ArrowUpRight, ArrowDownRight, DollarSign } from 'lucide-react';

interface KPICardProps {
    title: string;
    value: number;
    change?: number;
    icon: React.ReactNode;
    trend?: 'up' | 'down' | 'neutral';
    subtext?: string;
    type?: 'primary' | 'success' | 'danger' | 'warning';
}

const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value);
};

export function KPICard({ title, value, change = 0, icon, trend = 'neutral', subtext, type = 'primary' }: KPICardProps) {
    const styles = {
        primary: {
            bg: 'bg-white',
            iconBg: 'bg-indigo-50',
            iconColor: 'text-indigo-600',
            valueColor: 'text-gray-900'
        },
        success: {
            bg: 'bg-white',
            iconBg: 'bg-green-50',
            iconColor: 'text-green-600',
            valueColor: 'text-gray-900' // Mantendo texto escuro para legibilidade, ícone dá o tom
        },
        danger: {
            bg: 'bg-white',
            iconBg: 'bg-red-50',
            iconColor: 'text-red-600',
            valueColor: 'text-gray-900'
        },
        warning: { // Usado para economia/saldo
            bg: 'bg-white',
            iconBg: 'bg-blue-50',
            iconColor: 'text-blue-600',
            valueColor: 'text-gray-900'
        }
    };

    const currentStyle = styles[type];

    const trendColor = change >= 0 ? 'text-green-600' : 'text-red-600';
    const TrendIcon = change >= 0 ? TrendingUp : TrendingDown;

    return (
        <div className={`${currentStyle.bg} rounded-2xl shadow-sm border border-gray-100 p-6 transition-all hover:shadow-md`}>
            <div className="flex justify-between items-start mb-4">
                <div className={`p-3 rounded-xl ${currentStyle.iconBg} ${currentStyle.iconColor} transition-transform hover:scale-110`}>
                    {icon}
                </div>
                {change !== 0 && (
                    <div className={`flex items-center gap-1 text-xs font-bold ${trendColor} bg-opacity-10 px-2 py-1 rounded-full ${change >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
                        <TrendIcon size={14} />
                        {Math.abs(change).toFixed(1)}%
                    </div>
                )}
            </div>

            <div>
                <p className="text-sm font-medium text-gray-500 mb-1">{title}</p>
                <h3 className={`text-2xl font-bold ${currentStyle.valueColor}`}>
                    {formatCurrency(value)}
                </h3>
            </div>

            {subtext && (
                <p className="text-xs text-gray-400 mt-2 flex items-center gap-1">
                    {subtext}
                </p>
            )}
        </div>
    );
}


interface KPISectionProps {
    previousBalance: number;
    monthRevenue: number;
    monthExpenses: number;
    currentBalance: number;
    loading?: boolean;
}

export function KPISection({ previousBalance, monthRevenue, monthExpenses, currentBalance, loading }: KPISectionProps) {
    const monthSavings = monthRevenue - monthExpenses;
    const savingsRate = monthRevenue > 0 ? (monthSavings / monthRevenue) * 100 : 0;

    if (loading) {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 animate-pulse">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-10 h-10 bg-gray-100 rounded-xl"></div>
                            <div className="w-12 h-5 bg-gray-100 rounded-full"></div>
                        </div>
                        <div className="h-4 w-24 bg-gray-100 rounded mb-2"></div>
                        <div className="h-8 w-32 bg-gray-100 rounded"></div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 lg:grid-cols-4 gap-6">
            <KPICard
                title="Saldo Anterior"
                value={previousBalance}
                icon={<Wallet size={24} />}
                type="primary"
                subtext="Fechamento do mês anterior"
            />

            <KPICard
                title="Receitas"
                value={monthRevenue}
                icon={<ArrowUpRight size={24} />}
                type="success"
                change={0} // TODO: implementar comparação com mês anterior
                trend="up"
                subtext="Entradas confirmadas"
            />

            <KPICard
                title="Despesas"
                value={monthExpenses}
                icon={<ArrowDownRight size={24} />}
                type="danger"
                change={0} // TODO: implementar comparação
                trend="down"
                subtext="Saídas confirmadas"
            />

            <KPICard
                title="Economia do Mês"
                value={monthSavings}
                icon={<PiggyBank size={24} />}
                type="warning"
                subtext={`${savingsRate.toFixed(1)}% da receita poupada`}
            />
        </div>
    );
}
