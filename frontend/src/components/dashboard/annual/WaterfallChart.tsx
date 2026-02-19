'use client';

import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { formatCurrency } from '@/lib/utils';

interface WaterfallDataPoint {
    name: string;
    uv: number; // The actual value of the month (surplus/deficit)
    pv: number; // The placeholder (start of the bar)
    value: number; // The visual height of the bar (absolute value of uv)
    total: number; // The running total
    type: 'positive' | 'negative' | 'total';
}

interface WaterfallChartProps {
    data: { month: string; balance: number }[];
    initialBalance?: number;
}

export function WaterfallChart({ data }: WaterfallChartProps) {
    // Transform data for Waterfall
    // Start with 0
    // Each month adds to the total.
    // We need to calculate:
    // - start value for each bar
    // - height of each bar
    // - color based on positive/negative

    let currentTotal = 0;
    const chartData: WaterfallDataPoint[] = [];

    data.forEach((item) => {
        const prevTotal = currentTotal;
        currentTotal += item.balance;

        // Waterfall logic:
        // If positive: starts at prevTotal, goes up to currentTotal.
        // If negative: starts at currentTotal, goes up to prevTotal.
        // Recharts Bar Stacked logic is tricky for Waterfall.
        // Better to use Floating Bars if supported, or customized bars.
        // Standard "hack" for stacked bar waterfall:
        // Bar 1: transparent placeholder (bottom)
        // Bar 2: actual value (top)

        const isPositive = item.balance >= 0;

        chartData.push({
            name: item.month,
            uv: item.balance,
            pv: isPositive ? prevTotal : currentTotal, // The invisible stack base
            value: Math.abs(item.balance), // The visible bar height
            total: currentTotal,
            type: isPositive ? 'positive' : 'negative'
        });
    });

    // Add Final Total Column
    chartData.push({
        name: 'Total',
        uv: currentTotal,
        pv: 0,
        value: Math.abs(currentTotal),
        total: currentTotal,
        type: 'total'
    });

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Contribuição Mensal (Waterfall)</h3>
            <div className="h-[350px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                        <XAxis
                            dataKey="name"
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
                        <Tooltip content={<CustomWaterfallTooltip />} />
                        <ReferenceLine y={0} stroke="#e5e7eb" />

                        {/* Hidden placeholder bar to lift the actual bar */}
                        <Bar dataKey="pv" stackId="a" fill="transparent" />

                        {/* The visible bar */}
                        <Bar dataKey="value" stackId="a" radius={[4, 4, 4, 4]}>
                            {chartData.map((entry, index) => (
                                <Cell
                                    key={`cell-${index}`}
                                    fill={
                                        entry.type === 'total'
                                            ? '#6366f1'
                                            : entry.type === 'positive'
                                                ? '#10b981'
                                                : '#ef4444'
                                    }
                                />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

function CustomWaterfallTooltip({ active, payload }: any) {
    if (!active || !payload?.length) return null;
    const data = payload[1]?.payload || payload[0]?.payload; // Access the actual data point (payload[1] is the visible bar)

    if (!data) return null;

    return (
        <div className="bg-white border border-gray-100 rounded-xl shadow-xl p-3">
            <p className="font-bold text-gray-900 mb-1">{data.name}</p>
            <div className="flex gap-4 text-xs">
                <div className="space-y-0.5">
                    <span className="text-gray-500 block">Movimento</span>
                    <span className={`font-mono font-bold ${data.type === 'positive' ? 'text-green-600' : 'text-red-600'}`}>
                        {data.type === 'positive' ? '+' : ''}{formatCurrency(data.uv)}
                    </span>
                </div>
                <div className="space-y-0.5 pl-4 border-l border-gray-100">
                    <span className="text-gray-500 block">Acumulado</span>
                    <span className="font-mono font-bold text-gray-700">
                        {formatCurrency(data.total)}
                    </span>
                </div>
            </div>
        </div>
    );
}
