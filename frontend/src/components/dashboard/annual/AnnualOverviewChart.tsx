'use client';

import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { PieChart as PieChartIcon } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface AnnualOverviewChartProps {
    revenue: number;
    expenses: number;
}

export function AnnualOverviewChart({ revenue, expenses }: AnnualOverviewChartProps) {
    const data = [
        { name: 'Receitas', value: revenue, color: '#10b981' },
        { name: 'Despesas', value: expenses, color: '#ef4444' },
    ];

    const total = revenue + expenses; // Just for visual proportion, not financial logic

    if (total === 0) {
        return (
            <div className="h-[300px] flex items-center justify-center text-gray-400">
                Sem dados suficientes
            </div>
        );
    }

    return (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 flex flex-col">
            <div className="flex items-center gap-2 mb-6">
                <div className="p-2.5 bg-indigo-50 rounded-xl text-indigo-600">
                    <PieChartIcon size={20} strokeWidth={2.5} />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-gray-900 leading-none">Composição Anual</h3>
                    <p className="text-xs text-gray-400 mt-1 font-medium select-none uppercase tracking-wider">Consolidado de Fluxo</p>
                </div>
            </div>

            <div className="flex-1 min-h-[250px] relative">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={data}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                            stroke="none"
                        >
                            {data.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip
                            formatter={(value: number | string | undefined) => formatCurrency(Number(value || 0))}
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        />
                        <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                </ResponsiveContainer>

                {/* Center Text */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="text-center">
                        <p className="text-xs text-gray-500 font-medium uppercase">Saldo</p>
                        <p className={`text-lg font-bold ${revenue >= expenses ? 'text-green-600' : 'text-red-500'}`}>
                            {((revenue - expenses) / revenue * 100).toFixed(0)}%
                        </p>
                    </div>
                </div>
            </div>

            {/* Breakdown List */}
            <div className="mt-4 space-y-3">
                <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg border border-green-100">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-green-500" />
                        <span className="text-sm font-medium text-green-900">Receitas</span>
                    </div>
                    <span className="text-sm font-bold text-green-700">{formatCurrency(revenue)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-red-50 rounded-lg border border-red-100">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-red-500" />
                        <span className="text-sm font-medium text-red-900">Despesas</span>
                    </div>
                    <span className="text-sm font-bold text-red-700">{formatCurrency(expenses)}</span>
                </div>
            </div>
        </div>
    );
}
