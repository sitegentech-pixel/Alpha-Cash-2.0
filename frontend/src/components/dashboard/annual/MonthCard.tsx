'use client';

import React from 'react';
import { ArrowRight, TrendingUp, TrendingDown } from 'lucide-react';
import { formatCurrency, cn } from '@/lib/utils';
import { ResponsiveContainer, LineChart, Line } from 'recharts';

interface MonthCardProps {
    month: {
        month: number;
        credits: number;
        debits: number;
        surplus: number;
        count: number;
    };
    year: number;
    trendData?: any[]; // Optional for sparkline
}

export function MonthCard({ month, year, trendData }: MonthCardProps) {
    const isPositive = month.surplus >= 0;
    const monthName = new Date(year, month.month - 1, 1).toLocaleString('pt-BR', { month: 'long' });

    // Mock trend data if not provided (simple wave based on balance for visual flair)
    // In a real scenario, this would be daily balance for that month
    const sparkData = trendData || [
        { v: 10 }, { v: 15 }, { v: 12 }, { v: 20 }, { v: 18 }, { v: 25 }, { v: 22 }
    ];

    return (
        <div key={month.month} className={cn(
            "group relative p-5 rounded-2xl border bg-white transition-all hover:shadow-lg hover:-translate-y-1 cursor-pointer overflow-hidden",
            isPositive
                ? "border-gray-100 hover:border-green-200"
                : "border-gray-100 hover:border-red-200"
        )}>
            {/* Sparkline Background Layer */}
            <div className="absolute bottom-0 left-0 right-0 h-16 opacity-10 pointer-events-none">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparkData}>
                        <Line type="monotone" dataKey="v" stroke={isPositive ? '#10b981' : '#ef4444'} strokeWidth={3} dot={false} />
                    </LineChart>
                </ResponsiveContainer>
            </div>

            <div className="relative z-10">
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <h4 className="text-lg font-bold text-gray-900 capitalize leading-none">
                            {monthName}
                        </h4>
                        <p className="text-xs text-gray-400 mt-1 font-medium">{month.count} transações</p>
                    </div>
                    <div className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center bg-gray-50",
                        isPositive ? "text-green-500" : "text-red-500"
                    )}>
                        {isPositive ? <ArrowRight className="-rotate-45" size={16} /> : <ArrowRight className="rotate-45" size={16} />}
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                        <span className="text-gray-400 font-medium">Entradas</span>
                        <span className="font-semibold text-green-600">{formatCurrency(month.credits)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                        <span className="text-gray-400 font-medium">Saídas</span>
                        <span className="font-semibold text-red-500">{formatCurrency(month.debits)}</span>
                    </div>
                    <div className="pt-2 border-t border-gray-50 flex justify-between items-center mt-1">
                        <span className="text-xs font-bold text-gray-500 uppercase">Res.</span>
                        <span className={cn(
                            "text-sm font-black",
                            isPositive ? "text-gray-800" : "text-red-600"
                        )}>
                            {formatCurrency(month.surplus)}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
