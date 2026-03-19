'use client';

import React, { useMemo, useRef, useState } from 'react';
import { eachDayOfInterval, format, getDay, startOfYear, endOfYear } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatCurrency } from '@/lib/utils';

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
        if (count === 0) return 'bg-[#F5F5F7] hover:bg-[#E2E2E6]'; // Fundo do page ou levemente mais escuro no hover
        if (count === 1) return 'bg-[#D8B4FE] hover:bg-[#C084FC]'; // Lilás bem claro
        if (count <= 3) return 'bg-[#A78BFA] hover:bg-[#8B5CF6]'; // Lilás médio
        if (count <= 5) return 'bg-[#8B5CF6] hover:bg-[#7C3AED]'; // Lilás principal
        return 'bg-[#7C3AED] hover:bg-[#6D28D9]'; // Roxo escuro
    };

    // Group by weeks for the grid
    // GitHub style: columns are weeks, rows are days (Sun-Sat)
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

    // Drag to scroll handling for mobile
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [startX, setStartX] = useState(0);
    const [scrollLeft, setScrollLeft] = useState(0);

    const handleMouseDown = (e: React.MouseEvent) => {
        if (!scrollContainerRef.current) return;
        setIsDragging(true);
        setStartX(e.pageX - scrollContainerRef.current.offsetLeft);
        setScrollLeft(scrollContainerRef.current.scrollLeft);
    };

    const handleMouseLeave = () => {
        setIsDragging(false);
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging || !scrollContainerRef.current) return;
        e.preventDefault();
        const x = e.pageX - scrollContainerRef.current.offsetLeft;
        const walk = (x - startX) * 2; // Scroll speed
        scrollContainerRef.current.scrollLeft = scrollLeft - walk;
    };

    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    return (
        <div className="bg-white rounded-3xl p-6 lg:p-8 shadow-sm border border-slate-100 flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-lg lg:text-xl font-semibold text-[#1A1A2E] tracking-tight">Mapa de Frequência</h3>
                    <p className="text-sm text-slate-500 mt-1">Volume de transações ao longo do ano</p>
                </div>
                
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 bg-slate-50 px-3 py-2 rounded-full hidden sm:flex border border-slate-100">
                    <span>Menos</span>
                    <div className="flex gap-1.5">
                        <div className="w-3 h-3 rounded-sm bg-[#F5F5F7]" />
                        <div className="w-3 h-3 rounded-sm bg-[#D8B4FE]" />
                        <div className="w-3 h-3 rounded-sm bg-[#A78BFA]" />
                        <div className="w-3 h-3 rounded-sm bg-[#8B5CF6]" />
                        <div className="w-3 h-3 rounded-sm bg-[#7C3AED]" />
                    </div>
                    <span>Mais</span>
                </div>
            </div>

            <div 
                ref={scrollContainerRef}
                className="overflow-x-auto pb-4 pt-2 -mx-2 px-2 select-none cursor-grab active:cursor-grabbing hide-scrollbar"
                onMouseDown={handleMouseDown}
                onMouseLeave={handleMouseLeave}
                onMouseUp={handleMouseUp}
                onMouseMove={handleMouseMove}
            >
                    <div className="min-w-max flex flex-col gap-2">
                        {/* Month Labels */}
                        <div className="flex pl-6 text-xs font-medium text-slate-400">
                            {months.map((m, i) => (
                                <div key={m} className="flex-1 min-w-[3.5rem] text-left">{m}</div>
                            ))}
                        </div>

                        {/* Grid */}
                        <div className="flex gap-1.5">
                            {/* Day of Week Labels */}
                            <div className="flex flex-col gap-1.5 text-[10px] font-medium text-slate-400 justify-between py-1 pr-2">
                                <span>Dom</span>
                                <span>Seg</span>
                                <span>Ter</span>
                                <span>Qua</span>
                                <span>Qui</span>
                                <span>Sex</span>
                                <span>Sáb</span>
                            </div>

                            {/* Cells */}
                            {weeks.map((week, wIndex) => (
                                <div key={wIndex} className="flex flex-col gap-1.5">
                                    {week.map((day, dIndex) => {
                                        if (!day) return <div key={`empty-${wIndex}-${dIndex}`} className="w-3.5 h-3.5" />; // Placeholder

                                        const dayStr = format(day, 'yyyy-MM-dd');
                                        const dayData = dataMap.get(dayStr);
                                        const count = dayData?.count || 0;
                                        const value = dayData?.value || 0;

                                        return (
                                            <div
                                                key={dayStr}
                                                className={`w-3.5 h-3.5 rounded-sm ${getIntensity(count)} transition-all duration-200 ring-offset-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer hover:shadow-sm`}
                                                title={`${format(day, "dd 'de' MMMM", { locale: ptBR })}: ${count} transaç${count === 1 ? 'ão' : 'ões'}${count > 0 ? ` (${formatCurrency(value)})` : ''}`}
                                            />
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

            {/* Mobile Legend */}
            <div className="flex sm:hidden items-center justify-center gap-2 text-xs font-medium text-slate-500 bg-slate-50 px-4 py-3 rounded-xl border border-slate-100 mt-2">
                <span>Menos</span>
                <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-sm bg-[#F5F5F7]" />
                    <div className="w-3 h-3 rounded-sm bg-[#D8B4FE]" />
                    <div className="w-3 h-3 rounded-sm bg-[#A78BFA]" />
                    <div className="w-3 h-3 rounded-sm bg-[#8B5CF6]" />
                    <div className="w-3 h-3 rounded-sm bg-[#7C3AED]" />
                </div>
                <span>Mais</span>
            </div>
        </div>
    );
}

