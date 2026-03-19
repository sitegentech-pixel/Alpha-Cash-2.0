import React from 'react';
import { TrendingUp, TrendingDown, Wallet, DollarSign, ArrowUpRight, ArrowDownRight, Activity } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface KPIProps {
    title: string;
    value: number;
    trend?: { value: number; isPositive: boolean; label?: string };
    icon: React.ReactNode;
    loading?: boolean;
    colorScheme?: 'primary' | 'success' | 'danger' | 'neutral';
    index?: number;
}

const KPICard = ({ title, value, trend, icon, loading, colorScheme = 'neutral', index = 0 }: KPIProps) => {
    const isNegative = value < 0;
    const displayValue = Math.abs(value);

    // Color maps based on scheme
    const colors = {
        primary: {
            bg: 'bg-[#A78BFA]/10',
            text: 'text-[#A78BFA]',
            icon: 'text-[#A78BFA]'
        },
        success: {
            bg: 'bg-[#10B981]/10',
            text: 'text-[#10B981]',
            icon: 'text-[#10B981]'
        },
        danger: {
            bg: 'bg-[#EF4444]/10',
            text: 'text-[#EF4444]',
            icon: 'text-[#EF4444]'
        },
        neutral: {
            bg: 'bg-gray-100',
            text: 'text-gray-900',
            icon: 'text-gray-700'
        }
    };

    const scheme = colors[colorScheme];

    if (loading) {
        return <div className="bg-white rounded-3xl p-4 sm:p-5 lg:p-6 h-28 sm:h-32 lg:h-36 animate-pulse shadow-sm" />;
    }

    return (
        <div 
            className="bg-white rounded-[24px] sm:rounded-3xl p-4 sm:p-5 lg:p-6 relative overflow-hidden transition-all duration-300 shadow-sm hover:shadow-md group animate-in fade-in slide-in-from-bottom-2"
            style={{ animationDelay: `${index * 80}ms`, animationFillMode: 'both' }}
        >
            {/* Background decoration */}
            <div className={`absolute -right-4 -top-4 w-24 h-24 rounded-full ${scheme.bg} opacity-50 transition-transform group-hover:scale-110 duration-500 blur-2xl`} />

            <div className="flex justify-between items-start gap-2 relative z-10">
                <div className="min-w-0 flex-1">
                    <p className="text-gray-500 font-medium text-[10px] sm:text-xs mb-1 lg:mb-2 uppercase tracking-tight lg:tracking-wider truncate">{title}</p>
                    <div className="flex items-baseline gap-1">
                        <span className={`text-lg sm:text-xl lg:text-2xl font-bold tracking-tight truncate ${isNegative ? 'text-[#EF4444]' : 'text-[#1A1A2E]'}`}>
                            {isNegative ? '-' : ''}{formatCurrency(displayValue)}
                        </span>
                    </div>
                </div>
                <div className={`shrink-0 w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 rounded-xl lg:rounded-2xl flex items-center justify-center ${scheme.bg} transition-transform group-hover:rotate-3`}>
                    {React.cloneElement(icon as React.ReactElement<any>, { className: `${scheme.icon} w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6` })}
                </div>
            </div>

            {/* Simulated Trend Section for Notion/Linear feel */}
            <div className="mt-3 lg:mt-4 flex flex-col gap-1 relative z-10">
                {trend ? (
                   <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                       <span className={`flex shrink-0 items-center text-[10px] sm:text-xs font-semibold px-1.5 py-0.5 rounded-md ${trend.isPositive ? 'bg-[#10B981]/10 text-[#10B981]' : 'bg-[#EF4444]/10 text-[#EF4444]'}`}>
                           {trend.isPositive ? <ArrowUpRight size={12} className="mr-0.5 sm:w-3.5 sm:h-3.5" /> : <ArrowDownRight size={12} className="mr-0.5 sm:w-3.5 sm:h-3.5" />}
                           {trend.value.toFixed(1)}%
                       </span>
                       <span className="text-[9px] sm:text-xs text-gray-400 font-medium truncate leading-tight">{trend.label || 'vs mês anterior'}</span>
                   </div>
                ) : (
                   <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                       <Activity size={12} className="text-gray-300 sm:w-3.5 sm:h-3.5" />
                       <span className="text-[9px] sm:text-xs text-gray-400 font-medium">Estável</span>
                   </div>
                )}
            </div>
        </div>
    );
};

interface KPISectionProps {
    previousBalance: number;
    monthRevenue: number;
    monthExpenses: number;
    currentBalance: number;
    loading?: boolean;
}

export function KPISection({ previousBalance, monthRevenue, monthExpenses, currentBalance, loading }: KPISectionProps) {
    // In Alpha Cash, positive refers to good behavior (gaining money or losing less expenses)
    const kpis = [
        {
            title: 'Saldo Corrente',
            value: currentBalance,
            icon: <Wallet size={24} />,
            colorScheme: 'primary' as const,
            trend: previousBalance ? {
                value: Math.abs(((currentBalance - previousBalance) / previousBalance) * 100),
                isPositive: currentBalance >= previousBalance,
                label: 'vs saldo ant.'
            } : undefined
        },
        {
            title: 'Receitas (Mês)',
            value: monthRevenue,
            icon: <TrendingUp size={24} />,
            colorScheme: 'success' as const,
            trend: undefined // Atualizar quando houver backend p/ dados anteriores de receita
        },
        {
            title: 'Despesas (Mês)',
            value: monthExpenses,
            icon: <TrendingDown size={24} />,
            colorScheme: 'danger' as const,
            trend: undefined // Atualizar quando houver backend p/ dados anteriores de despesa
        },
        {
            title: 'Economia / Fluxo',
            value: monthRevenue - monthExpenses,
            icon: <DollarSign size={24} />,
            colorScheme: (monthRevenue - monthExpenses) >= 0 ? 'success' as const : 'danger' as const,
            trend: undefined
        }
    ];

    return (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-4 lg:px-0">
            {kpis.map((kpi, index) => (
                <KPICard
                    key={index}
                    index={index}
                    title={kpi.title}
                    value={kpi.value}
                    icon={kpi.icon}
                    trend={kpi.trend}
                    colorScheme={kpi.colorScheme}
                    loading={loading}
                />
            ))}
        </section>
    );
}
