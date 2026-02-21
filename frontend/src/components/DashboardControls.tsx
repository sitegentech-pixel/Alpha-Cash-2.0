import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Sparkles, Calendar, Users } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface DateNavigationProps {
    currentDate: Date;
    onPrevMonth: () => void;
    onNextMonth: () => void;
    onJump: (months: number) => void;
    onAnalyze: () => void;
}

export const DateNavigation = ({
    currentDate,
    onPrevMonth,
    onNextMonth,
    onJump,
    onAnalyze,
}: DateNavigationProps) => {
    const monthName = currentDate.toLocaleString('pt-BR', { month: 'long' });
    const year = currentDate.getFullYear();

    return (
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 py-6 px-6">
            <div className="flex items-center gap-4 bg-white rounded-full p-1.5 border border-gray-100 shadow-sm">

                {/* Previous Buttons */}
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => onJump(-3)}
                        aria-label="Voltar 3 meses"
                        className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-indigo-600"
                        title="Voltar 3 meses"
                    >
                        <ChevronsLeft size={18} />
                    </button>
                    <button
                        onClick={onPrevMonth}
                        aria-label="Mês anterior"
                        className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500 hover:text-indigo-600"
                    >
                        <ChevronLeft size={20} />
                    </button>
                </div>

                {/* Date Display - Fixed Width */}
                <div className="w-40 text-center">
                    <h2 className="text-lg font-bold capitalize text-gray-800 leading-none">
                        {monthName}
                    </h2>
                    <span className="text-xs font-semibold text-gray-400">{year}</span>
                </div>

                {/* Next Buttons */}
                <div className="flex items-center gap-1">
                    <button
                        onClick={onNextMonth}
                        aria-label="Próximo mês"
                        className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500 hover:text-indigo-600"
                    >
                        <ChevronRight size={20} />
                    </button>
                    <button
                        onClick={() => onJump(3)}
                        aria-label="Avançar 3 meses"
                        className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-indigo-600"
                        title="Avançar 3 meses"
                    >
                        <ChevronsRight size={18} />
                    </button>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <a
                    href="/dashboard/annual"
                    className="flex items-center gap-2 bg-white hover:bg-gray-50 text-gray-700 px-4 py-2.5 rounded-2xl font-bold shadow-sm border border-gray-100 transition-all hover:scale-[1.03] active:scale-[0.98] text-sm tracking-tight"
                >
                    <Calendar size={18} className="text-gray-400" />
                    Visão Anual
                </a>
                <a
                    href="/beneficiaries"
                    className="flex items-center gap-2 bg-white hover:bg-gray-50 text-gray-700 px-4 py-2.5 rounded-2xl font-bold shadow-sm border border-gray-100 transition-all hover:scale-[1.03] active:scale-[0.98] text-sm tracking-tight"
                >
                    <Users size={18} className="text-gray-400" />
                    Beneficiários
                </a>
                <button
                    onClick={onAnalyze}
                    className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-6 py-2.5 rounded-2xl font-semibold shadow-lg shadow-indigo-200 transition-all hover:scale-[1.03] active:scale-[0.98]"
                >
                    <Sparkles size={18} />
                    Analisar Mês com IA
                </button>
            </div>
        </div>
    );
};

interface SummaryIndicatorProps {
    label: string;
    value: number;
    percentage: number;
    type: 'positive' | 'negative' | 'neutral';
}

export const SummaryIndicator = ({ label, value, percentage, type }: SummaryIndicatorProps) => {
    const isPositive = type === 'positive';
    const colorClass = isPositive ? 'text-green-500 bg-green-50' : 'text-red-500 bg-red-50';

    return (
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm transition-all hover:shadow-md">
            <span className="text-gray-400 text-xs font-bold uppercase tracking-wider">{label}</span>
            <div className="flex items-baseline gap-2 mt-2">
                <h3 className="text-2xl font-bold">
                    {formatCurrency(value)}
                </h3>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${colorClass}`}>
                    {isPositive ? '+' : '-'}{Math.abs(percentage)}%
                </span>
            </div>
            <p className="text-[10px] text-gray-400 mt-1">vs. mês anterior</p>
        </div>
    );
};
