
'use client';

import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { formatCurrency } from '@/lib/utils';

interface AnnualChartProps {
    data: Array<{
        month: number;
        credits: number;
        debits: number;
        surplus: number;
    }>;
}

const formatMonth = (month: number) => {
    const date = new Date(2024, month - 1, 1);
    return date.toLocaleString('pt-BR', { month: 'short' }).toUpperCase();
};

export const AnnualChart = ({ data }: AnnualChartProps) => {
    // Transform data for chart
    const chartData = data.map(d => ({
        name: formatMonth(d.month),
        Entradas: d.credits,
        Saídas: d.debits,
        Resultado: d.surplus
    }));

    return (
        <div className="h-[350px] w-full bg-white p-6 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-100/50 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-full blur-3xl -z-10 opacity-60" />

            <div className="flex justify-between items-center mb-8">
                <div>
                    <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400">Fluxo Anual</h3>
                    <p className="text-xs text-gray-300 font-medium mt-1">Comparativo Entradas vs Saídas</p>
                </div>
                {/* Legend */}
                <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-[#11C76F]" />
                        <span className="text-xs font-semibold text-gray-500">Entradas</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" />
                        <span className="text-xs font-semibold text-gray-500">Saídas</span>
                    </div>
                </div>
            </div>

            <ResponsiveContainer width="100%" height="80%">
                <BarChart
                    data={chartData}
                    barGap={4}
                    margin={{
                        top: 5,
                        right: 10,
                        left: -20,
                        bottom: 5,
                    }}
                >
                    <defs>
                        <linearGradient id="colorEntradas" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#11C76F" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="#11C76F" stopOpacity={0.3} />
                        </linearGradient>
                        <linearGradient id="colorSaidas" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0.3} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                    <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#9ca3af', fontWeight: 500 }}
                        dy={12}
                    />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#9ca3af' }}
                        tickFormatter={(val) => `R$${val / 1000}k`}
                    />
                    <Tooltip
                        cursor={{ fill: '#f9fafb', radius: 8 }}
                        content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                                return (
                                    <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-xl border border-gray-100 ring-1 ring-black/5">
                                        <p className="font-bold text-gray-800 mb-2">{label}</p>
                                        <div className="space-y-2">
                                            {payload.map((entry: any) => (
                                                <div key={entry.name} className="flex items-center justify-between gap-6 text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <div
                                                            className="w-2 h-2 rounded-full"
                                                            style={{ backgroundColor: entry.color === 'url(#colorEntradas)' ? '#11C76F' : '#ef4444' }}
                                                        />
                                                        <span className="text-gray-500 font-medium">{entry.name}</span>
                                                    </div>
                                                    <span className="font-bold text-gray-700 font-mono">
                                                        {formatCurrency(entry.value)}
                                                    </span>
                                                </div>
                                            ))}
                                            <div className="pt-2 border-t border-gray-100 mt-2 flex justify-between gap-6">
                                                <span className="text-xs font-bold text-gray-400 uppercase">Resultado</span>
                                                <span className={`text-sm font-bold font-mono ${(payload[0].payload.Resultado || 0) >= 0 ? 'text-green-600' : 'text-red-500'
                                                    }`}>
                                                    {formatCurrency(payload[0].payload.Resultado || 0)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            }
                            return null;
                        }}
                    />
                    <Bar
                        dataKey="Entradas"
                        fill="url(#colorEntradas)"
                        radius={[6, 6, 6, 6]}
                        barSize={12}
                        animationDuration={1500}
                    />
                    <Bar
                        dataKey="Saídas"
                        fill="url(#colorSaidas)"
                        radius={[6, 6, 6, 6]}
                        barSize={12}
                        animationDuration={1500}
                    />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};
