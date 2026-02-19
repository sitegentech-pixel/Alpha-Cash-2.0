import React, { useState } from 'react';
import { CreditCard, ArrowUpCircle, ArrowDownCircle, ChevronDown, ChevronUp, Link2, MoreVertical, Download } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { formatCurrency } from '@/lib/utils';
import { LineChart, Line, ResponsiveContainer } from 'recharts';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export interface BankSummary {
    transactionCount: number;
    totalAmount: number; // Balance
    credits: number;
    debits: number;
    monthlyBreakdown?: Record<string, number>;
    lastUpdate?: string;
    sparklineData?: { value: number }[];
    internalTransfersCount?: number;
}

interface BankCardProps {
    bankType: 'nubank' | 'picpay';
    accountName: string;
    summary: BankSummary;
    className?: string;
    onViewDetails?: () => void;
}

export const BankCard = ({
    bankType,
    accountName,
    summary,
    className,
    onViewDetails
}: BankCardProps) => {
    const [showDetails, setShowDetails] = useState(false);

    const isNubank = bankType === 'nubank';
    const bgColor = isNubank ? 'bg-[#820AD1]' : 'bg-[#11C76F]';
    // const accentColor = isNubank ? 'bg-purple-400/20' : 'bg-green-400/20'; // Unused

    // Default sparkline if data is missing (flat line)
    const sparklineData = summary.sparklineData || Array(7).fill({ value: 0 });
    const internalTransfers = summary.internalTransfersCount || 0;
    const lastUpdate = summary.lastUpdate || 'Hoje';

    return (
        <div className={cn(
            "relative overflow-hidden rounded-3xl text-white shadow-xl transition-all duration-300 hover:shadow-2xl hover:scale-[1.02]",
            bgColor,
            className
        )}>
            {/* Background Pattern */}
            <div className="absolute inset-0 opacity-10 pointer-events-none">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full -translate-y-32 translate-x-32 blur-3xl" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-black rounded-full translate-y-24 -translate-x-24 blur-2xl" />
            </div>

            {/* Main Content */}
            <div className="relative p-6 z-10">

                {/* Header */}
                <div className="flex justify-between items-start mb-6">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-white/20 backdrop-blur-md rounded-xl shadow-sm">
                            <CreditCard size={24} className="text-white" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold tracking-tight">{accountName}</h3>
                            <p className="text-xs text-white/70 font-medium flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse"></span>
                                Atualizado {lastUpdate}
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={() => setShowDetails(!showDetails)}
                        className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                        aria-label="Opções"
                    >
                        <MoreVertical size={20} />
                    </button>
                </div>

                {/* Balance & Sparkline Row */}
                <div className="grid grid-cols-2 gap-4 items-end mb-6">
                    <div>
                        <span className="text-white/70 text-xs font-bold uppercase tracking-wider block mb-1">
                            Saldo em Conta
                        </span>
                        <h2 className="text-3xl font-extrabold tracking-tight">
                            {formatCurrency(summary.totalAmount)}
                        </h2>
                    </div>

                    {/* Mini Sparkline */}
                    <div className="h-12 w-full opacity-80">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={sparklineData}>
                                <Line
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#fff"
                                    strokeWidth={2}
                                    dot={false}
                                    isAnimationActive={false} // Performance optimization
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="bg-white/10 rounded-2xl p-3 backdrop-blur-sm border border-white/5">
                        <div className="flex items-center justify-between mb-1">
                            <p className="text-[10px] text-white/70 uppercase font-bold">Entradas</p>
                            <ArrowUpCircle size={14} className="text-emerald-300" />
                        </div>
                        <p className="text-lg font-bold">{formatCurrency(summary.credits)}</p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-3 backdrop-blur-sm border border-white/5">
                        <div className="flex items-center justify-between mb-1">
                            <p className="text-[10px] text-white/70 uppercase font-bold">Saídas</p>
                            <ArrowDownCircle size={14} className="text-rose-300" />
                        </div>
                        <p className="text-lg font-bold">{formatCurrency(summary.debits)}</p>
                    </div>
                </div>

                {/* Internal Transfer Notification */}
                {internalTransfers > 0 && (
                    <div className="mb-4 px-3 py-2 bg-white/10 rounded-xl backdrop-blur-sm border border-white/10 flex items-center gap-2">
                        <Link2 size={14} className="text-indigo-200" />
                        <span className="text-xs font-medium text-indigo-50">
                            {internalTransfers} transferência{internalTransfers > 1 ? 's' : ''} interna{internalTransfers > 1 ? 's' : ''}
                        </span>
                    </div>
                )}

                {/* Actions */}
                <div className={cn(
                    "grid transition-all duration-300 ease-in-out",
                    showDetails ? "grid-rows-[1fr] opacity-100 mt-2" : "grid-rows-[0fr] opacity-0 mt-0"
                )}>
                    <div className="overflow-hidden flex gap-2">
                        <button className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-xl py-3 text-sm font-bold transition-all shadow-sm">
                            Ver Extrato
                        </button>
                        <button className="px-4 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-xl transition-all shadow-sm flex items-center justify-center">
                            <Download size={18} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
