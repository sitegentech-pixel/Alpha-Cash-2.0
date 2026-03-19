'use client';

import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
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
    trendData?: any[]; 
    previousMonth?: {
        surplus: number;
    };
}

export function MonthCard({ month, year, trendData, previousMonth }: MonthCardProps) {
    const isPositive = month.surplus >= 0;
    const monthName = new Date(year, month.month - 1, 1).toLocaleString('pt-BR', { month: 'short' }).replace('.', '');

    // Safely calculate MoM variation
    let variation = null;
    if (previousMonth && previousMonth.surplus !== 0) {
        variation = ((month.surplus - previousMonth.surplus) / Math.abs(previousMonth.surplus)) * 100;
    }

    // Mock trend data if not provided (simple wave based on balance for visual flair)
    const sparkData = trendData || [
        { v: 10 }, { v: 15 }, { v: 12 }, { v: 20 }, { v: 18 }, { v: 25 }, { v: 22 }
    ];

    return (
        <div key={month.month} className={cn(
            "group relative p-6 rounded-3xl border bg-white transition-all overflow-hidden",
            isPositive
                ? "border-emerald-100 hover:border-emerald-200"
                : "border-rose-100 hover:border-rose-200"
        )}>
            {/* Sparkline Background Layer */}
            <div className="absolute bottom-0 left-0 right-0 h-20 opacity-[0.08] pointer-events-none">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparkData}>
                        <Line 
                            type="monotone" 
                            dataKey="v" 
                            stroke={isPositive ? '#10b981' : '#f43f5e'} 
                            strokeWidth={3} 
                            dot={false} 
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>

            <div className="relative z-10">
                <div className="flex justify-between items-start mb-5">
                    <div>
                        <h4 className="text-lg font-bold text-[#1A1A2E] capitalize tracking-tight">
                            {monthName}
                        </h4>
                        <p className="text-xs text-slate-500 mt-1">{month.count} transaç{month.count === 1 ? 'ão' : 'ões'}</p>
                    </div>
                    {variation !== null && (
                        <div className={cn(
                            "flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-full",
                            variation > 0 ? "text-emerald-700 bg-emerald-50" : 
                            variation < 0 ? "text-rose-700 bg-rose-50" : 
                            "text-slate-600 bg-slate-50"
                        )}>
                            {variation > 0 ? <ArrowUpRight size={14} strokeWidth={2.5}/> : 
                             variation < 0 ? <ArrowDownRight size={14} strokeWidth={2.5} /> : 
                             <Minus size={14} strokeWidth={2.5} />}
                            {Math.abs(variation).toFixed(1)}%
                        </div>
                    )}
                </div>

                <div className="space-y-3">
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Entradas</span>
                        <span className="font-semibold text-emerald-600">{formatCurrency(month.credits)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Saídas</span>
                        <span className="font-semibold text-rose-500">{formatCurrency(month.debits)}</span>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex justify-between items-center mt-2">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Resultado</span>
                        <span className={cn(
                            "text-base font-black tracking-tight",
                            isPositive ? "text-[#1A1A2E]" : "text-rose-600"
                        )}>
                            {formatCurrency(month.surplus)}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
