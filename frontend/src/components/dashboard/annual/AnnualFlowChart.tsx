'use client';

import React, { useState } from 'react';
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend } from 'recharts';
import { formatCurrency, cn } from '@/lib/utils';

interface YearData {
    month: string;
    revenue: number;
    expenses: number;
    balance: number;
    cumulativeRevenue: number;
    cumulativeExpenses: number;
    cumulativeBalance: number;
    movingAverage?: number;
    trend?: number;
}

interface AnnualFlowChartProps {
    data: YearData[];
    year: number;
}

export function AnnualFlowChart({ data, year }: AnnualFlowChartProps) {
    const [viewMode, setViewMode] = useState<'cumulative' | 'monthly'>('monthly');

    return (
        <div className="bg-white rounded-3xl p-6 md:p-8 shadow-[0_2px_10px_rgb(0,0,0,0.02)] border border-gray-100/80">
            {/* Header com controles */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-6">
                <div>
                    <h2 className="text-xl font-bold text-[#1A1A2E] mb-1">Evolução Anual {year}</h2>
                    <p className="text-sm font-medium text-gray-400">Fluxo de Caixa Consolidado Mês a Mês</p>
                </div>

                <div className="flex items-center bg-gray-50 p-1 rounded-xl border border-gray-200/50">
                    <button
                        onClick={() => setViewMode('monthly')}
                        className={cn(
                            "px-4 py-2 text-sm font-bold rounded-lg transition-all duration-300",
                            viewMode === 'monthly' ? "bg-white text-[#8B5CF6] shadow-sm ring-1 ring-gray-900/5" : "text-gray-500 hover:text-gray-700"
                        )}
                    >
                        Visão Mensal
                    </button>
                    <button
                        onClick={() => setViewMode('cumulative')}
                        className={cn(
                            "px-4 py-2 text-sm font-bold rounded-lg transition-all duration-300",
                            viewMode === 'cumulative' ? "bg-white text-[#8B5CF6] shadow-sm ring-1 ring-gray-900/5" : "text-gray-500 hover:text-gray-700"
                        )}
                    >
                        Acumulado
                    </button>
                </div>
            </div>

            {/* Gráfico */}
            <div className="h-[400px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={data} margin={{ top: 20, right: 10, left: -20, bottom: 0 }} barGap={2} barSize={20}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />

                        <XAxis
                            dataKey="month"
                            tick={{ fontSize: 12, fill: '#94a3b8', fontWeight: 600 }}
                            tickLine={false}
                            axisLine={false}
                            dy={10}
                        />

                        <YAxis
                            tick={{ fontSize: 12, fill: '#94a3b8', fontWeight: 600 }}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(value) => `R$${(value / 1000).toFixed(0)}k`}
                        />

                        <Tooltip content={<CustomAnnualTooltip mode={viewMode} />} cursor={{ fill: '#f8fafc' }} />

                        <Legend
                            verticalAlign="top"
                            height={36}
                            iconType="circle"
                            wrapperStyle={{ fontSize: '12px', fontWeight: 600, color: '#64748b', paddingBottom: '20px' }}
                        />

                        <ReferenceLine y={0} stroke="#e2e8f0" strokeWidth={2} />

                        {viewMode === 'cumulative' ? (
                            <>
                                <Bar
                                    dataKey="cumulativeRevenue"
                                    name="Receitas Acumuladas"
                                    fill="#10B981"
                                    radius={[4, 4, 0, 0]}
                                    animationDuration={1500}
                                />
                                <Bar
                                    dataKey="cumulativeExpenses"
                                    name="Despesas Acumuladas"
                                    fill="#EF4444"
                                    radius={[4, 4, 0, 0]}
                                    animationDuration={1500}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="cumulativeBalance"
                                    name="Saldo Acumulado"
                                    stroke="#8B5CF6"
                                    strokeWidth={3}
                                    dot={{ fill: '#8B5CF6', r: 4, strokeWidth: 2, stroke: '#fff' }}
                                    activeDot={{ r: 6, strokeWidth: 0, fill: '#8B5CF6' }}
                                    animationDuration={2000}
                                />
                            </>
                        ) : (
                            <>
                                <Bar
                                    dataKey="revenue"
                                    name="Receitas"
                                    fill="#10B981"
                                    radius={[4, 4, 0, 0]}
                                    animationDuration={1000}
                                />
                                <Bar
                                    dataKey="expenses"
                                    name="Despesas"
                                    fill="#EF4444"
                                    radius={[4, 4, 0, 0]}
                                    animationDuration={1000}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="balance"
                                    name="Saldo Mensal"
                                    stroke="#8B5CF6"
                                    strokeWidth={3}
                                    dot={{ fill: '#8B5CF6', r: 4, strokeWidth: 2, stroke: '#fff' }}
                                    activeDot={{ r: 6, strokeWidth: 0, fill: '#8B5CF6' }}
                                    animationDuration={2000}
                                />
                            </>
                        )}
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

function CustomAnnualTooltip({ active, payload, mode }: any) {
    if (!active || !payload?.length) return null;

    const data = payload[0].payload;
    const isCumulative = mode === 'cumulative';

    const revenue = isCumulative ? data.cumulativeRevenue : data.revenue;
    const expenses = isCumulative ? data.cumulativeExpenses : data.expenses;
    const balance = isCumulative ? data.cumulativeBalance : data.balance;

    return (
        <div className="bg-white/95 backdrop-blur-md border border-gray-100 rounded-2xl shadow-[0_10px_40px_rgb(0,0,0,0.08)] p-5 min-w-[220px]">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-gray-100/80">
                <p className="font-extrabold text-[#1A1A2E]">{data.month}</p>
                <span className="text-[10px] uppercase font-bold text-gray-500 bg-gray-100 px-2 py-1 rounded-md">
                    {isCumulative ? 'Acumulado' : 'Mensal'}
                </span>
            </div>

            <div className="space-y-3 pb-3 border-b border-gray-100/80">
                <div className="flex justify-between items-center gap-6">
                    <span className="text-xs font-bold tracking-wide text-gray-400 uppercase">Receitas</span>
                    <span className="text-sm font-bold text-emerald-600 tabular-nums">
                        {formatCurrency(revenue)}
                    </span>
                </div>

                <div className="flex justify-between items-center gap-6">
                    <span className="text-xs font-bold tracking-wide text-gray-400 uppercase">Despesas</span>
                    <span className="text-sm font-bold text-rose-500 tabular-nums">
                        {formatCurrency(expenses)}
                    </span>
                </div>
            </div>

            <div className="pt-3 flex justify-between items-center gap-6">
                <span className="text-xs font-bold tracking-wide text-gray-600 uppercase">Saldo</span>
                <span className={cn(
                    "text-sm font-black tabular-nums bg-clip-text text-transparent bg-gradient-to-r",
                    balance >= 0 ? "from-indigo-600 to-purple-600" : "from-orange-500 to-rose-500"
                )}>
                    {balance >= 0 ? '+' : ''}{formatCurrency(balance)}
                </span>
            </div>
        </div>
    );
}
