'use client';

import React, { useMemo } from 'react';
import { eachDayOfInterval, format, getDay, startOfYear, endOfYear, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatCurrency } from '@/lib/utils';

// If shadcn tooltip is not available, I will use a simple native title attribute or custom tooltip logic.
// For now, I'll implement a simple custom tooltip to avoid dependency issues if shadcn is not fully set up.
// Actually, I'll stick to a simple implementation first.

interface DayData {
    date: string;
    count: number;
    value: number;
}

interface CalendarHeatmapProps {
    data: DayData[];
    year: number;
}

export function CalendarHeatmap({ data, year }: CalendarHeatmapProps) {
    const days = useMemo(() => {
        const start = startOfYear(new Date(year, 0, 1));
        const end = endOfYear(new Date(year, 0, 1));
        return eachDayOfInterval({ start, end });
    }, [year]);

    // Map data for quick lookup
    const dataMap = useMemo(() => {
        const map = new Map<string, DayData>();
        data.forEach(d => map.set(d.date, d));
        return map;
    }, [data]);

    const getIntensity = (count: number) => {
        if (count === 0) return 'bg-gray-100';
        if (count === 1) return 'bg-emerald-200';
        if (count <= 3) return 'bg-emerald-300';
        if (count <= 5) return 'bg-emerald-400';
        return 'bg-emerald-500';
    };

    // Group by weeks for the grid
    // GitHub style: columns are weeks, rows are days (Sun-Sat)
    // We need to pad the beginning if year doesn't start on Sunday
    const weeks: Date[][] = [];
    let currentWeek: Date[] = [];

    // Pad start
    const startDay = getDay(days[0]); // 0 (Sun) to 6 (Sat)
    for (let i = 0; i < startDay; i++) {
        currentWeek.push(null as any); // Placeholder
    }

    days.forEach(day => {
        currentWeek.push(day);
        if (currentWeek.length === 7) {
            weeks.push(currentWeek);
            currentWeek = [];
        }
    });

    // Push remaining
    if (currentWeek.length > 0) {
        weeks.push(currentWeek);
    }

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 overflow-x-auto">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Atividade Diária</h3>

            <div className="min-w-[700px]">
                <div className="flex gap-1 justify-between mb-2">
                    {/* Months Labels - Simplified approximation */}
                    {['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'].map(m => (
                        <span key={m} className="text-xs text-gray-400 font-medium w-full text-center">{m}</span>
                    ))}
                </div>

                <div className="flex gap-1">
                    {/* We render columns (weeks) */}
                    {weeks.map((week, wIndex) => (
                        <div key={wIndex} className="flex flex-col gap-1">
                            {week.map((day, dIndex) => {
                                if (!day) return <div key={dIndex} className="w-3 h-3" />; // Placeholder

                                const dayStr = format(day, 'yyyy-MM-dd');
                                const dayData = dataMap.get(dayStr);
                                const count = dayData?.count || 0;
                                const value = dayData?.value || 0;

                                return (
                                    <div
                                        key={dayStr}
                                        className={`w-3 h-3 rounded-sm ${getIntensity(count)} transition-colors hover:ring-2 hover:ring-gray-300 cursor-pointer relative group`}
                                        title={`${format(day, "dd 'de' MMMM", { locale: ptBR })}: ${count} transações (${formatCurrency(value)})`}
                                    >
                                        {/* Tooltip via simple title attribute for now, or could use a custom component */}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>

                <div className="flex items-center justify-end gap-2 mt-4 text-xs text-gray-400">
                    <span>Menos</span>
                    <div className="flex gap-1">
                        <div className="w-3 h-3 rounded-sm bg-gray-100" />
                        <div className="w-3 h-3 rounded-sm bg-emerald-200" />
                        <div className="w-3 h-3 rounded-sm bg-emerald-300" />
                        <div className="w-3 h-3 rounded-sm bg-emerald-400" />
                        <div className="w-3 h-3 rounded-sm bg-emerald-500" />
                    </div>
                    <span>Mais</span>
                </div>
            </div>
        </div>
    );
}
