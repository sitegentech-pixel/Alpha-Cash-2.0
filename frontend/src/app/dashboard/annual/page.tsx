'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, ArrowRight, Calendar, Download, Share2, ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { AnnualKPISection } from '@/components/dashboard/annual/AnnualKPISection';
import { AnnualOverviewChart } from '@/components/dashboard/annual/AnnualOverviewChart';
import { AnnualFlowChart } from '@/components/dashboard/annual/AnnualFlowChart';
import { WaterfallChart } from '@/components/dashboard/annual/WaterfallChart';
import { CalendarHeatmap } from '@/components/dashboard/annual/CalendarHeatmap';
import { InsightsPanel } from '@/components/dashboard/annual/InsightsPanel';
import { MonthCard } from '@/components/dashboard/annual/MonthCard';
import { formatCurrency, cn } from '@/lib/utils'; // Keep cn import just in case, though mostly used in components

interface MonthlyData {
    month: number;
    credits: number;
    debits: number;
    surplus: number;
    count: number;
}

interface DayData {
    date: string;
    count: number;
    value: number;
}

interface AnnualData {
    year: number;
    months: MonthlyData[];
    days: DayData[];
    totalResult: number;
    totalCount: number;
}

export default function AnnualDashboardPage() {
    const [year, setYear] = useState(new Date().getFullYear());
    const [data, setData] = useState<AnnualData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchAnnualData = async () => {
            setLoading(true);
            try {
                const res = await fetch(`/api/dashboard/annual?year=${year}`);
                if (res.ok) {
                    const result = await res.json();
                    setData(result);
                }
            } catch (error) {
                console.error("Failed to load annual data", error);
            } finally {
                setLoading(false);
            }
        };

        fetchAnnualData();
    }, [year]);

    // Process data for components
    const processedData = useMemo(() => {
        if (!data) return null;

        const months = data.months;
        const totalRevenue = months.reduce((acc, m) => acc + m.credits, 0);
        const totalExpenses = months.reduce((acc, m) => acc + m.debits, 0);
        const netBalance = data.totalResult;
        const transactionCount = data.totalCount;

        // KPI Calculations
        const currentMonthIndex = new Date().getMonth(); // 0-11
        // If viewing past year, use 12. If current year, use current month + 1 (to include current month in average)
        // Or better, count months that have data?
        // Let's use 12 for past years, and current month + 1 for current year.
        const isCurrentYear = year === new Date().getFullYear();
        const monthsElapsed = isCurrentYear ? currentMonthIndex + 1 : 12;

        const avgMonthlyRevenue = totalRevenue / monthsElapsed;
        const avgMonthlyExpenses = totalExpenses / monthsElapsed;

        const bestMonth = [...months].sort((a, b) => b.surplus - a.surplus)[0];
        const worstMonth = [...months].sort((a, b) => a.surplus - b.surplus)[0];

        // Chart Data Preparation
        let cumRevenue = 0;
        let cumExpenses = 0;
        let cumBalance = 0;

        const chartData = months.map(m => {
            cumRevenue += m.credits;
            cumExpenses += m.debits;
            cumBalance += m.surplus;

            // Simple Moving Average (3 months)
            // This is a simplified calculation, ideally would look back 2 months
            // But since we iterate, we can't easily look back without index.
            // Let's implement robust MA later or inside the map using index.

            return {
                month: new Date(year, m.month - 1, 1).toLocaleString('pt-BR', { month: 'short' }),
                revenue: m.credits,
                expenses: m.debits,
                balance: m.surplus,
                cumulativeRevenue: cumRevenue,
                cumulativeExpenses: cumExpenses,
                cumulativeBalance: cumBalance,
                movingAverage: 0,
                trend: 0
            };
        });

        // Waterfall Data
        const waterfallData = months.map(m => ({
            month: new Date(year, m.month - 1, 1).toLocaleString('pt-BR', { month: 'short' }),
            balance: m.surplus
        }));

        // Add MA calculation loop
        chartData.forEach((d, i) => {
            if (i < 2) {
                d.movingAverage = d.balance; // Fallback for early months
                return;
            }
            const slice = chartData.slice(i - 2, i + 1);
            const sum = slice.reduce((acc, curr) => acc + curr.balance, 0);
            d.movingAverage = sum / 3;
        });

        // Linear Trend Calculation (y = mx + b) for Balance
        const n = chartData.length;
        if (n > 1) {
            let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
            chartData.forEach((d, i) => {
                sumX += i;
                sumY += d.balance;
                sumXY += i * d.balance;
                sumX2 += i * i;
            });
            const m = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
            const b = (sumY - m * sumX) / n;
            chartData.forEach((d, i) => {
                d.trend = m * i + b;
            });
        }

        return {
            totalRevenue,
            totalExpenses,
            netBalance,
            transactionCount,
            avgMonthlyRevenue,
            avgMonthlyExpenses,
            bestMonth: { month: bestMonth.month, value: bestMonth.surplus },
            worstMonth: { month: worstMonth.month, value: worstMonth.surplus },
            chartData,
            waterfallData
        };

    }, [data, year]);

    const handleExport = () => {
        if (!processedData) return;

        const headers = ['Mês', 'Receitas', 'Despesas', 'Saldo', 'Saldo Acumulado'];
        const csvRows = processedData.chartData.map(d => [
            d.month,
            d.revenue.toFixed(2),
            d.expenses.toFixed(2),
            d.balance.toFixed(2),
            d.cumulativeBalance.toFixed(2)
        ]);

        const csvContent = [
            headers.join(','),
            ...csvRows.map(row => row.join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `AlphaCash_Anual_${year}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <main className="min-h-screen bg-gray-50/50 p-4 md:p-8 space-y-8 animate-in fade-in duration-500">
            <div className="max-w-7xl mx-auto">
                {/* Header & Navigation */}
                <div className="flex flex-col md:flex-row justify-between items-end md:items-center gap-4 mb-8">
                    <div className="flex items-center gap-4">
                        <Link
                            href="/dashboard"
                            className="p-2 hover:bg-white rounded-xl transition-all text-gray-400 hover:text-indigo-600 border border-transparent hover:border-gray-100 hover:shadow-sm"
                            title="Voltar ao Dashboard"
                        >
                            <ChevronLeft size={24} />
                        </Link>
                        <div>
                            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-gray-900">
                                Visão Anual
                            </h1>
                            <p className="text-gray-500 mt-1 text-sm uppercase tracking-widest font-medium">
                                Fluxo de Caixa Consolidado
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl shadow-sm border border-gray-200">
                            <button
                                onClick={() => setYear(y => y - 1)}
                                className="p-2 hover:bg-gray-50 rounded-lg transition-colors text-gray-500 hover:text-indigo-600"
                            >
                                <ArrowLeft size={18} />
                            </button>
                            <span className="text-lg font-bold tabular-nums tracking-tight px-3 min-w-[80px] text-center text-gray-700">
                                {year}
                            </span>
                            <button
                                onClick={() => setYear(y => y + 1)}
                                className="p-2 hover:bg-gray-50 rounded-lg transition-colors text-gray-500 hover:text-indigo-600"
                                disabled={year >= new Date().getFullYear() + 1}
                            >
                                <ArrowRight size={18} />
                            </button>
                        </div>

                        <button
                            onClick={handleExport}
                            className="hidden sm:flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 hover:text-indigo-600 transition-all shadow-sm active:scale-95"
                        >
                            <Download size={16} />
                            Exportar
                        </button>
                    </div>
                </div>

                {/* KPIs Section */}
                <AnnualKPISection
                    loading={loading}
                    totalRevenue={processedData?.totalRevenue || 0}
                    totalExpenses={processedData?.totalExpenses || 0}
                    netBalance={processedData?.netBalance || 0}
                    transactionCount={processedData?.transactionCount || 0}
                    avgMonthlyRevenue={processedData?.avgMonthlyRevenue || 0}
                    avgMonthlyExpenses={processedData?.avgMonthlyExpenses || 0}
                    bestMonth={processedData?.bestMonth}
                    worstMonth={processedData?.worstMonth}
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8 items-start">
                    {/* Main Chart Area (2/3 width) */}
                    <div className="lg:col-span-8 space-y-8">
                        {loading ? (
                            <div className="h-[400px] bg-white rounded-3xl animate-pulse border border-gray-100" />
                        ) : (
                            <AnnualFlowChart
                                data={processedData?.chartData || []}
                                year={year}
                            />
                        )}

                        {/* Waterfall Chart */}
                        {loading ? (
                            <div className="h-[350px] bg-white rounded-3xl animate-pulse border border-gray-100" />
                        ) : (
                            <WaterfallChart
                                data={processedData?.waterfallData || []}
                            />
                        )}
                    </div>

                    {/* Right Column (1/3 width) */}
                    <div className="lg:col-span-4 space-y-8">
                        {/* Consolidated Result */}
                        {loading ? (
                            <div className="h-[350px] bg-white rounded-3xl animate-pulse border border-gray-100" />
                        ) : (
                            <AnnualOverviewChart
                                revenue={processedData?.totalRevenue || 0}
                                expenses={processedData?.totalExpenses || 0}
                            />
                        )}

                        {/* Insights Panel */}
                        {loading ? (
                            <div className="h-[300px] bg-white rounded-3xl animate-pulse border border-gray-100" />
                        ) : (
                            <InsightsPanel
                                months={data?.months || []}
                                totalRevenue={processedData?.totalRevenue || 0}
                                totalExpenses={processedData?.totalExpenses || 0}
                                year={year}
                            />
                        )}
                    </div>
                </div>

                {/* Heatmap Section */}
                <div className="mb-8">
                    {loading ? (
                        <div className="h-[200px] bg-white rounded-xl border border-gray-100 animate-pulse" />
                    ) : (
                        <CalendarHeatmap
                            data={data?.days || []}
                            year={year}
                        />
                    )}
                </div>

                {/* Monthly Breakdown Grid */}
                <div className="flex items-center gap-2 mb-6 text-gray-400 uppercase tracking-widest text-xs font-bold">
                    <Calendar size={14} /> Detalhamento Mensal
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {loading ? (
                        [...Array(4)].map((_, i) => (
                            <div key={i} className="h-44 bg-white rounded-3xl border border-gray-100 animate-pulse" />
                        ))
                    ) : (data?.months.map((m) => {
                        // Calculate trend data for sparkline
                        const trendData = data.days
                            .filter(d => {
                                const date = new Date(d.date); // This assumes d.date is YYYY-MM-DD compatible with Date constructor
                                // Adjust for timezone issues if necessary, but usually YYYY-MM-DD is parsed as UTC or local correctly enough for month check
                                // Better to parse strictly if possible, but for visualization ok.
                                return date.getMonth() === m.month - 1 && date.getFullYear() === year;
                            })
                            .map(d => ({ v: d.value }));

                        return (
                            <MonthCard
                                key={m.month}
                                month={m}
                                year={year}
                                trendData={trendData.length > 0 ? trendData : undefined}
                            />
                        );
                    }))}
                </div>
            </div>
        </main>
    );
}
