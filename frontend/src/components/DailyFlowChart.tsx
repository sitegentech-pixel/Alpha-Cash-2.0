'use client';

import React from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell
} from 'recharts';

interface DailyFlowData {
    date: string;
    entries: number;
    exits: number;
}

interface DailyFlowChartProps {
    data: DailyFlowData[];
}

export const DailyFlowChart = ({ data }: DailyFlowChartProps) => {
    return (
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm h-[400px] w-full flex flex-col">
            <div className="flex items-center justify-between mb-6 flex-shrink-0">
                <div>
                    <h3 className="text-lg font-bold text-gray-800">Fluxo Diário</h3>
                    <p className="text-xs text-gray-400">Entradas vs Saídas nos últimos 30 dias</p>
                </div>
                <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-green-500" />
                        <span className="text-[10px] font-bold text-gray-400 uppercase">Receitas</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-red-400" />
                        <span className="text-[10px] font-bold text-gray-400 uppercase">Despesas</span>
                    </div>
                </div>
            </div>

            <div className="flex-grow w-full relative" style={{ minHeight: '300px' }}>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                        <XAxis
                            dataKey="date"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#9ca3af', fontSize: 10 }}
                            tickFormatter={(value) => new Date(value).toLocaleDateString('pt-BR', { day: '2-digit' })}
                        />
                        <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#9ca3af', fontSize: 10 }}
                            tickFormatter={(value) => `R$ ${value}`}
                        />
                        <Tooltip
                            cursor={{ fill: '#f9fafb' }}
                            content={({ active, payload }) => {
                                if (active && payload && payload.length) {
                                    return (
                                        <div className="bg-white p-3 rounded-xl shadow-xl border border-gray-100">
                                            <p className="text-[10px] font-bold text-gray-400 uppercase mb-2">
                                                {new Date(payload[0].payload.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}
                                            </p>
                                            <div className="space-y-1">
                                                <div className="flex justify-between gap-4">
                                                    <span className="text-[11px] text-gray-500">Receitas:</span>
                                                    <span className="text-[11px] font-bold text-green-600">R$ {payload[0].value}</span>
                                                </div>
                                                <div className="flex justify-between gap-4">
                                                    <span className="text-[11px] text-gray-500">Despesas:</span>
                                                    <span className="text-[11px] font-bold text-red-500">R$ {payload[1].value}</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                }
                                return null;
                            }}
                        />
                        <Bar dataKey="entries" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={8} />
                        <Bar dataKey="exits" fill="#f87171" radius={[4, 4, 0, 0]} barSize={8} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};
