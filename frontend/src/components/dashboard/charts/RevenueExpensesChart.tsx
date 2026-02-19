import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { formatCurrency } from '@/lib/utils';
import { format, parseISO } from 'date-fns';

interface DataPoint {
    date: string;
    revenue: number;
    expenses: number;
}

interface RevenueExpensesChartProps {
    data: DataPoint[];
    totalRevenue: number;
    totalExpenses: number;
}

const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    const data = payload[0].payload;
    return (
        <div className="bg-white border border-gray-100 rounded-xl shadow-xl p-3 text-xs">
            <p className="font-bold text-gray-800 mb-2 border-b border-gray-100 pb-1">
                Dia {format(parseISO(data.date), 'dd')}
            </p>
            <div className="space-y-1">
                <div className="flex justify-between gap-4">
                    <span className="text-gray-500">Receitas:</span>
                    <span className="font-bold text-emerald-600">+{formatCurrency(data.revenue)}</span>
                </div>
                <div className="flex justify-between gap-4">
                    <span className="text-gray-500">Despesas:</span>
                    <span className="font-bold text-rose-600">-{formatCurrency(data.expenses)}</span>
                </div>
            </div>
        </div>
    );
};

export function RevenueExpensesChart({ data, totalRevenue, totalExpenses }: RevenueExpensesChartProps) {
    // Filter out days with no activity to clean up the chart? Or keep all for context?
    // Keeping all for now to match the daily flow.
    // Actually, stacking bar chart might be better.

    return (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 h-full flex flex-col">
            <div className="flex justify-between items-start mb-6">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">Receitas vs Despesas</h3>
                    <p className="text-sm text-gray-500">Comparativo diário</p>
                </div>
                <div className="flex gap-4 text-xs font-bold">
                    <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div>
                        <span className="text-gray-600">Entradas</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-rose-500"></div>
                        <span className="text-gray-600">Saídas</span>
                    </div>
                </div>
            </div>

            <div className="flex-1 min-h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                        <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10, fill: '#9ca3af' }}
                            tickFormatter={(value) => format(parseISO(value), 'dd')}
                            axisLine={false}
                            tickLine={false}
                            minTickGap={10}
                        />
                        <YAxis
                            tick={{ fontSize: 10, fill: '#9ca3af' }}
                            tickFormatter={(value) => `${value / 1000}k`}
                            axisLine={false}
                            tickLine={false}
                        />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f3f4f6', opacity: 0.5 }} />

                        <Bar
                            dataKey="revenue"
                            fill="#10b981"
                            radius={[4, 4, 0, 0]}
                            maxBarSize={40}
                            stackId="stack" // Remove stackId if you want side-by-side
                        />
                        <Bar
                            dataKey="expenses"
                            fill="#f43f5e"
                            radius={[4, 4, 0, 0]}
                            maxBarSize={40}
                            stackId="stack" // Remove stackId if you want side-by-side
                        />
                    </BarChart>
                </ResponsiveContainer>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 pt-4 border-t border-gray-50">
                <div className="text-center">
                    <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">Total Receitas</p>
                    <p className="text-lg font-bold text-emerald-600">{formatCurrency(totalRevenue)}</p>
                </div>
                <div className="text-center relative">
                    <div className="absolute left-0 top-2 bottom-2 w-px bg-gray-100"></div>
                    <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">Total Despesas</p>
                    <p className="text-lg font-bold text-rose-600">{formatCurrency(totalExpenses)}</p>
                </div>
            </div>
        </div>
    );
}
