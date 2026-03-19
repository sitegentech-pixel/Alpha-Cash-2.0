import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Line } from 'recharts';
import { formatCurrency } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface DataPoint {
    date: string;
    balance: number;
    revenue: number;
    expenses: number;
}

interface BalanceEvolutionChartProps {
    data: DataPoint[];
    initialBalance: number;
    height?: number;
}

const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;

    const data = payload[0].payload;

    return (
        <div className="bg-white border border-gray-100 rounded-xl shadow-xl p-4 min-w-[200px]">
            <p className="font-bold text-gray-800 mb-2 border-b border-gray-100 pb-2">
                {format(parseISO(data.date), "dd 'de' MMMM", { locale: ptBR })}
            </p>
            <div className="space-y-2 text-sm">
                <div className="flex justify-between items-center">
                    <span className="text-gray-500">Saldo:</span>
                    <span className="font-bold text-indigo-600">
                        {formatCurrency(data.balance)}
                    </span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-gray-500">Receitas:</span>
                    <span className="font-medium text-emerald-600">
                        +{formatCurrency(data.revenue)}
                    </span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-gray-500">Despesas:</span>
                    <span className="font-medium text-rose-600">
                        -{formatCurrency(data.expenses)}
                    </span>
                </div>
            </div>
        </div>
    );
};

export function BalanceEvolutionChart({ data, initialBalance, height = 300 }: BalanceEvolutionChartProps) {
    return (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 h-full">
            <div className="mb-6">
                <h3 className="text-lg font-bold text-gray-900">Evolução do Saldo</h3>
                <p className="text-sm text-gray-500">Acompanhamento diário das finanças</p>
            </div>

            <div className="w-full" style={{ height }}>
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                            <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#A78BFA" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#A78BFA" stopOpacity={0} />
                            </linearGradient>
                        </defs>

                        <CartesianGrid strokeDasharray="0" vertical={false} stroke="#f8fafc" />

                        <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }}
                            tickFormatter={(value) => format(parseISO(value), 'dd')}
                            axisLine={false}
                            tickLine={false}
                            minTickGap={20}
                        />

                        <YAxis
                            tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }}
                            tickFormatter={(value) => `R$${value >= 1000 ? (value / 1000).toFixed(0) + 'k' : value}`}
                            axisLine={false}
                            tickLine={false}
                        />

                        <Tooltip content={<CustomTooltip />} />

                        <Area
                            type="monotone"
                            dataKey="balance"
                            stroke="#A78BFA"
                            strokeWidth={4}
                            fill="url(#colorBalance)"
                            animationDuration={2000}
                            activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2, fill: '#A78BFA' }}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}
