'use client';

import { useState, useEffect } from 'react';
import { Calendar } from 'lucide-react';

interface PeriodSelectorProps {
    selectedYear: number;
    selectedMonth: string | null;
    onYearChange: (year: number) => void;
    onMonthChange: (month: string | null) => void;
    onScopeChange: (scope: 'month' | 'year' | 'all') => void;
    scope: 'month' | 'year' | 'all';
}

export function PeriodSelector({
    selectedYear,
    selectedMonth,
    onYearChange,
    onMonthChange,
    onScopeChange,
    scope
}: PeriodSelectorProps) {
    const [availableYears, setAvailableYears] = useState<number[]>([]);

    useEffect(() => {
        // Buscar anos disponíveis
        fetch('/api/transactions/available-years')
            .then(res => res.json())
            .then(data => setAvailableYears(data.years || []))
            .catch(err => console.error('Error loading years:', err));
    }, []);

    const months = [
        { value: null, label: 'Ano Inteiro' },
        { value: '01', label: 'Janeiro' },
        { value: '02', label: 'Fevereiro' },
        { value: '03', label: 'Março' },
        { value: '04', label: 'Abril' },
        { value: '05', label: 'Maio' },
        { value: '06', label: 'Junho' },
        { value: '07', label: 'Julho' },
        { value: '08', label: 'Agosto' },
        { value: '09', label: 'Setembro' },
        { value: '10', label: 'Outubro' },
        { value: '11', label: 'Novembro' },
        { value: '12', label: 'Dezembro' }
    ];

    const handleScopeButton = (sType: 'month' | 'year' | 'all') => {
        onScopeChange(sType);
        if (sType === 'all') {
            onMonthChange(null);
        } else if (sType === 'year') {
            onMonthChange(null);
        } else if (sType === 'month') {
            if (!selectedMonth) onMonthChange('01'); // default to January if none selected
        }
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="flex bg-[#F8F7FF] p-1 rounded-[14px] shrink-0 border border-[#E5E0FF] w-fit">
                {(['month', 'year', 'all'] as const).map((sType) => (
                    <button
                        key={sType}
                        onClick={() => handleScopeButton(sType)}
                        className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${scope === sType
                            ? 'bg-[#6B4EFF] text-white shadow-sm'
                            : 'text-gray-500 hover:text-[#6B4EFF]'
                            }`}
                    >
                        {sType === 'month' ? 'Este Mês' : sType === 'year' ? 'Este Ano' : 'Histórico Total'}
                    </button>
                ))}
            </div>

            {scope !== 'all' && (
                <div className="flex items-center gap-3 bg-white border border-[#E5E0FF] rounded-xl p-2.5 w-fit shadow-sm">
                    <Calendar size={18} className="text-[#6B4EFF]" />

                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">Período:</span>

                    {/* Seletor de Ano */}
                    <select
                        value={selectedYear}
                        onChange={(e) => onYearChange(Number(e.target.value))}
                        className="px-2 py-1 border border-gray-200 rounded-lg text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#6B4EFF]/20 focus:border-[#6B4EFF]/50 bg-gray-50 hover:bg-white transition-colors cursor-pointer"
                    >
                        {availableYears.length === 0 ? (
                            <option value={new Date().getFullYear()}>
                                {new Date().getFullYear()}
                            </option>
                        ) : (
                            availableYears.map(year => (
                                <option key={year} value={year}>
                                    {year}
                                </option>
                            ))
                        )}
                    </select>

                    {/* Seletor de Mês (only if scope is month) */}
                    {scope === 'month' && (
                        <select
                            value={selectedMonth || ''}
                            onChange={(e) => onMonthChange(e.target.value || null)}
                            className="px-2 py-1 border border-gray-200 rounded-lg text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#6B4EFF]/20 focus:border-[#6B4EFF]/50 bg-gray-50 hover:bg-white transition-colors cursor-pointer"
                        >
                            {months.map(month => (
                                <option key={month.label} value={month.value || ''}>
                                    {month.label}
                                </option>
                            ))}
                        </select>
                    )}
                </div>
            )}
        </div>
    );
}
