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
        <main className="min-h-screen bg-[#F5F5F7] p-4 lg:p-[3vw] lg:pt-8 space-y-8 animate-in fade-in duration-500">
            <div className="w-full">
                {/* Header & Navigation */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                    <div className="flex items-center gap-4">
                        <Link
                            href="/dashboard"
                            className="group flex flex-col items-center justify-center p-3 hover:bg-white rounded-2xl transition-all text-gray-400 hover:text-[#8B5CF6] border border-transparent hover:border-gray-200 hover:shadow-sm"
                            title="Voltar ao Dashboard"
                        >
                            <ArrowLeft size={22} className="group-hover:-translate-x-1 transition-transform" />
                            <span className="text-[10px] font-bold mt-1 opacity-0 group-hover:opacity-100 transition-opacity absolute -bottom-5">Voltar</span>
                        </Link>
                        <div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#1A1A2E]">
                                Visão Anual
                            </h1>
                            <p className="text-gray-500 text-xs uppercase tracking-widest font-bold mt-0.5">
                                Fluxo de Caixa Consolidado
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1 bg-white p-1 rounded-full shadow-[0_2px_10px_rgb(0,0,0,0.04)] border border-gray-200/60 transition-hover hover:border-gray-300">
                            <button
                                onClick={() => setYear(y => y - 1)}
                                className="p-2 md:p-2.5 rounded-full transition-all text-gray-400 hover:bg-[#8B5CF6]/10 hover:text-[#8B5CF6]"
                            >
                                <ArrowLeft size={16} />
                            </button>
                            <span className="text-lg md:text-xl font-black tabular-nums tracking-tighter px-4 min-w-[80px] text-center text-[#1A1A2E]">
                                {year}
                            </span>
                            <button
                                onClick={() => setYear(y => y + 1)}
                                className="p-2 md:p-2.5 rounded-full transition-all text-gray-400 hover:bg-[#8B5CF6]/10 hover:text-[#8B5CF6] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400"
                                disabled={year >= new Date().getFullYear() + 1}
                            >
                                <ArrowRight size={16} />
                            </button>
                        </div>

                        <button
                            onClick={handleExport}
                            title="Exportar dados do ano atual em CSV"
                            className="group flex items-center justify-center gap-2 p-3 md:px-5 md:py-2.5 bg-white border border-gray-200/60 rounded-full text-sm font-bold text-gray-600 hover:border-[#8B5CF6] hover:text-[#8B5CF6] transition-all hover:shadow-sm active:scale-95"
                        >
                            <Download size={18} className="group-hover:-translate-y-0.5 transition-transform" />
                            <span className="hidden md:inline">Exportar CSV</span>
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

                        const previousMonth = data.months.find(prev => prev.month === m.month - 1);

                        return (
                            <MonthCard
                                key={m.month}
                                month={m}
                                year={year}
                                previousMonth={previousMonth}
                                trendData={trendData.length > 0 ? trendData : undefined}
                            />
                        );
                    }))}
                </div>
            </div>
        </main>
    );
}
