import React, { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { formatCurrency } from '@/lib/utils';
import { ChevronRight } from 'lucide-react';

interface CategoryData {
    name: string;
    value: number;
    transactions: number;
    color: string;
}

interface CategoryDistributionChartProps {
    data: CategoryData[];
    type: 'CREDIT' | 'DEBIT';
    onTypeChange: (type: 'CREDIT' | 'DEBIT') => void;
    onAddRequest?: () => void;
}

const COLORS = [
    '#6366f1', // Indigo
    '#8b5cf6', // Violet
    '#ec4899', // Pink
    '#f59e0b', // Amber
    '#10b981', // Emerald
    '#3b82f6', // Blue
    '#ef4444', // Red
    '#6b7280', // Gray
];

const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    const data = payload[0].payload;
    return (
        <div className="bg-white border border-gray-100 rounded-xl shadow-xl p-3 text-xs">
            <p className="font-bold text-gray-800 mb-1">{data.name}</p>
            <p className="text-indigo-600 font-bold text-sm mb-1">{formatCurrency(data.value)}</p>
            <p className="text-gray-500">{data.transactions} transações</p>
        </div>
    );
};

export function CategoryDistributionChart({ data, type, onTypeChange, onAddRequest }: CategoryDistributionChartProps) {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const total = data.reduce((sum, item) => sum + item.value, 0);

    return (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 h-full">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold text-gray-900">Categorias</h3>

                <div className="flex bg-gray-100 p-1 rounded-xl">
                    <button
                        onClick={() => onTypeChange('CREDIT')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${type === 'CREDIT' ? 'bg-white shadow-sm text-emerald-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Entradas
                    </button>
                    <button
                        onClick={() => onTypeChange('DEBIT')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${type === 'DEBIT' ? 'bg-white shadow-sm text-rose-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Saídas
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
                <div className="h-[220px] relative">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={data}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={80}
                                paddingAngle={4}
                                dataKey="value"
                                onMouseEnter={(_, index) => setActiveIndex(index)}
                                onMouseLeave={() => setActiveIndex(null)}
                            >
                                {data.map((entry, index) => (
                                    <Cell
                                        key={`cell-${index}`}
                                        fill={COLORS[index % COLORS.length]}
                                        strokeWidth={0}
                                        opacity={activeIndex === null || activeIndex === index ? 1 : 0.6}
                                        className="transition-all duration-300 outline-none"
                                    />
                                ))}
                            </Pie>
                            <Tooltip content={<CustomTooltip />} />
                        </PieChart>
                    </ResponsiveContainer>

                    {/* Centered Total */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-xs text-gray-400 uppercase font-bold tracking-wider">Total</span>
                        <span className={`text-xl font-bold ${type === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {formatCurrency(total)}
                        </span>
                    </div>
                </div>

                <div className="space-y-3 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                    {data.map((category, index) => {
                        const color = COLORS[index % COLORS.length];
                        const percent = total > 0 ? (category.value / total) * 100 : 0;
                        const isHovered = activeIndex === index;

                        return (
                            <div
                                key={index}
                                className={`flex items-center justify-between p-2 rounded-xl transition-all cursor-pointer ${isHovered ? 'bg-gray-50 scale-[1.02]' : 'hover:bg-gray-50'}`}
                                onMouseEnter={() => setActiveIndex(index)}
                                onMouseLeave={() => setActiveIndex(null)}
                            >
                                <div className="flex items-center gap-3">
                                    <div
                                        className="w-3 h-3 rounded-full shadow-sm"
                                        style={{ backgroundColor: color }}
                                    />
                                    <div>
                                        <p className="text-sm font-bold text-gray-800">{category.name}</p>
                                        <p className="text-[10px] text-gray-400">{category.transactions} transações</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm font-bold text-gray-700">{formatCurrency(category.value)}</p>
                                    <p className="text-[10px] text-gray-400 font-medium">{percent.toFixed(1)}%</p>
                                </div>
                            </div>
                        );
                    })}
                    {data.length === 0 && (
                        <div className="text-center py-8 text-gray-400 text-sm flex flex-col items-center">
                            <span>Adicione um lançamento para ver sua distribuição</span>
                            {onAddRequest && (
                                <button
                                    onClick={onAddRequest}
                                    className="mt-4 text-xs bg-[#A78BFA]/10 text-[#A78BFA] px-4 py-2 rounded-full font-bold hover:bg-[#A78BFA]/20 transition-colors flex items-center gap-1"
                                >
                                    + Lançamento
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
