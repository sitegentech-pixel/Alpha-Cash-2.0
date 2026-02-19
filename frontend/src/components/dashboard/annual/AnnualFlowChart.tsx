'use client';

import React, { useState } from 'react';
import { AreaChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend } from 'recharts';
import { formatCurrency } from '@/lib/utils';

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
    const [viewMode, setViewMode] = useState<'cumulative' | 'monthly'>('cumulative');
    const [showMA, setShowMA] = useState(true);
    const [showTrend, setShowTrend] = useState(false); // Default off to clean up UI

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            {/* Header com controles */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-1">Evolução Anual {year}</h2>
                    <p className="text-sm text-gray-500">Fluxo de Caixa Consolidado</p>
                </div>

                <div className="flex flex-wrap gap-3 items-center">
                    {/* Toggle Acumulado/Mensal */}
                    <div className="flex bg-gray-100 rounded-lg p-1">
                        <button
                            onClick={() => setViewMode('cumulative')}
                            className={`px-3 py-1.5 text-sm rounded-md transition-all ${viewMode === 'cumulative'
                                    ? 'bg-white shadow-sm font-semibold text-indigo-600'
                                    : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            Acumulado
                        </button>
                        <button
                            onClick={() => setViewMode('monthly')}
                            className={`px-3 py-1.5 text-sm rounded-md transition-all ${viewMode === 'monthly'
                                    ? 'bg-white shadow-sm font-semibold text-indigo-600'
                                    : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            Mensal
                        </button>
                    </div>

                    {/* Checkboxes */}
                    <div className="flex gap-3 px-3 py-1.5 bg-gray-50 rounded-lg border border-gray-100">
                        <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={showMA}
                                onChange={(e) => setShowMA(e.target.checked)}
                                className="rounded text-amber-500 focus:ring-amber-500 border-gray-300"
                            />
                            Média Móvel
                        </label>

                        <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={showTrend}
                                onChange={(e) => setShowTrend(e.target.checked)}
                                className="rounded text-purple-500 focus:ring-purple-500 border-gray-300"
                            />
                            Tendência
                        </label>
                    </div>
                </div>
            </div>

            {/* Gráfico */}
            <div className="h-[400px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                            <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                            </linearGradient>
                        </defs>

                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />

                        <XAxis
                            dataKey="month"
                            tick={{ fontSize: 12, fill: '#9ca3af' }}
                            tickLine={false}
                            axisLine={false}
                            dy={10}
                        />

                        <YAxis
                            tick={{ fontSize: 11, fill: '#9ca3af' }}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(value) => `R$${(value / 1000).toFixed(0)}k`}
                        />

                        <Tooltip content={<CustomAnnualTooltip mode={viewMode} />} />

                        <Legend
                            verticalAlign="top"
                            height={36}
                            iconType="circle"
                            wrapperStyle={{ fontSize: '12px', color: '#6b7280' }}
                        />

                        {/* Áreas Acumuladas */}
                        {viewMode === 'cumulative' ? (
                            <>
                                <Area
                                    type="monotone"
                                    dataKey="cumulativeRevenue"
                                    name="Receitas Acumuladas"
                                    stroke="#10b981"
                                    strokeWidth={2}
                                    fill="url(#colorRevenue)"
                                    animationDuration={1500}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="cumulativeExpenses"
                                    name="Despesas Acumuladas"
                                    stroke="#ef4444"
                                    strokeWidth={2}
                                    fill="url(#colorExpenses)"
                                    animationDuration={1500}
                                />
                            </>
                        ) : (
                            <>
                                <Area
                                    type="monotone"
                                    dataKey="revenue"
                                    name="Receitas"
                                    stroke="#10b981"
                                    strokeWidth={2}
                                    fill="url(#colorRevenue)"
                                    animationDuration={1000}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="expenses"
                                    name="Despesas"
                                    stroke="#ef4444"
                                    strokeWidth={2}
                                    fill="url(#colorExpenses)"
                                    animationDuration={1000}
                                />
                            </>
                        )}

                        {/* Linha de Saldo */}
                        <Line
                            type="monotone"
                            dataKey={viewMode === 'cumulative' ? 'cumulativeBalance' : 'balance'}
                            name="Saldo Líquido"
                            stroke="#6366f1"
                            strokeWidth={3}
                            dot={{ fill: '#6366f1', r: 4, strokeWidth: 0 }}
                            activeDot={{ r: 6, strokeWidth: 0 }}
                            animationDuration={2000}
                        />

                        {/* Média Móvel */}
                        {showMA && (
                            <Line
                                type="monotone"
                                dataKey="movingAverage"
                                name="Média Móvel (3m)"
                                stroke="#f59e0b"
                                strokeWidth={2}
                                strokeDasharray="5 5"
                                dot={false}
                                animationDuration={1000}
                            />
                        )}

                        {/* Linha de Tendência */}
                        {showTrend && (
                            <Line
                                type="monotone"
                                dataKey="trend"
                                name="Tendência"
                                stroke="#8b5cf6"
                                strokeWidth={2}
                                strokeDasharray="10 5"
                                dot={false}
                                animationDuration={1000}
                            />
                        )}

                        {/* Linha de Zero */}
                        <ReferenceLine
                            y={0}
                            stroke="#e5e7eb"
                            strokeWidth={1}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>

            {/* Resumo Estatístico */}
            <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-gray-50">
                <StatCard
                    label="Maior Receita"
                    value={Math.max(...data.map(d => d.revenue))}
                    month={data.find(d => d.revenue === Math.max(...data.map(d => d.revenue)))?.month}
                    color="text-green-600"
                />
                <StatCard
                    label="Maior Despesa"
                    value={Math.max(...data.map(d => d.expenses))}
                    month={data.find(d => d.expenses === Math.max(...data.map(d => d.expenses)))?.month}
                    color="text-red-600"
                />
                <StatCard
                    label="Melhor Saldo"
                    value={Math.max(...data.map(d => d.balance))}
                    month={data.find(d => d.balance === Math.max(...data.map(d => d.balance)))?.month}
                    color="text-indigo-600"
                />
                <StatCard
                    label="Pior Saldo"
                    value={Math.min(...data.map(d => d.balance))}
                    month={data.find(d => d.balance === Math.min(...data.map(d => d.balance)))?.month}
                    color="text-orange-600"
                />
            </div>
        </div>
    );
}

function StatCard({ label, value, month, color }: { label: string; value: number; month?: string; color: string }) {
    return (
        <div className="flex flex-col">
            <span className="text-xs text-gray-500 uppercase font-medium">{label}</span>
            <div className="flex items-baseline gap-2 mt-1">
                <span className={`text-sm font-bold ${color}`}>{formatCurrency(value)}</span>
                <span className="text-xs text-gray-400">em {month}</span>
            </div>
        </div>
    )
}

function CustomAnnualTooltip({ active, payload, mode }: any) {
    if (!active || !payload?.length) return null;

    const data = payload[0].payload;
    const isCumulative = mode === 'cumulative';

    const revenue = isCumulative ? data.cumulativeRevenue : data.revenue;
    const expenses = isCumulative ? data.cumulativeExpenses : data.expenses;
    const balance = isCumulative ? data.cumulativeBalance : data.balance;

    return (
        <div className="bg-white/95 backdrop-blur border border-gray-100 rounded-xl shadow-xl p-4 min-w-[200px]">
            <div className="flex justify-between items-baseline mb-3 pb-2 border-b border-gray-50">
                <p className="font-bold text-gray-900">{data.month}</p>
                <span className="text-[10px] uppercase font-bold text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full">
                    {isCumulative ? 'Acumulado' : 'Mensal'}
                </span>
            </div>

            <div className="space-y-2">
                <div className="flex justify-between gap-6">
                    <span className="text-xs font-medium text-gray-500">Receitas</span>
                    <span className="text-sm font-bold text-emerald-600 font-mono">
                        {formatCurrency(revenue)}
                    </span>
                </div>

                <div className="flex justify-between gap-6">
                    <span className="text-xs font-medium text-gray-500">Despesas</span>
                    <span className="text-sm font-bold text-rose-500 font-mono">
                        {formatCurrency(expenses)}
                    </span>
                </div>

                <div className="pt-2 border-t border-gray-50 flex justify-between gap-6 mt-1">
                    <span className="text-xs font-bold text-gray-600">Saldo Líquido</span>
                    <span className={`text-sm font-bold font-mono ${balance >= 0 ? 'text-indigo-600' : 'text-orange-500'
                        }`}>
                        {balance >= 0 ? '+' : ''}{formatCurrency(balance)}
                    </span>
                </div>

                {data.movingAverage && (
                    <div className="flex justify-between gap-6 opacity-75 mt-2 pt-2 border-t border-dashed border-gray-100">
                        <span className="text-[10px] text-amber-600 font-medium">Média Móvel (3m)</span>
                        <span className="text-xs text-amber-700 font-mono">
                            {formatCurrency(data.movingAverage)}
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
}
