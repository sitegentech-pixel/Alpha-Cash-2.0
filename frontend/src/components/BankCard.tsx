import React from 'react';
import { CreditCard, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { formatCurrency } from '@/lib/utils';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

interface BankCardProps {
    bankType: 'nubank' | 'picpay';
    accountName: string;
    balance: number;
    creditTotal: number;
    debitTotal: number;
    className?: string;
}

export const BankCard = ({
    bankType,
    accountName,
    balance,
    creditTotal,
    debitTotal,
    className,
}: BankCardProps) => {
    const isNubank = bankType === 'nubank';
    const bgColor = isNubank ? 'bg-[#820AD1]' : 'bg-[#11C76F]';
    const accentColor = isNubank ? 'bg-purple-400/20' : 'bg-green-400/20';

    return (
        <div className={cn(
            "relative overflow-hidden rounded-3xl p-6 text-white shadow-lg transition-transform hover:scale-[1.02]",
            bgColor,
            className
        )}>
            {/* Background patterns/effects */}
            <div className="absolute -right-4 -top-4 opacity-10">
                <CreditCard size={120} />
            </div>

            <div className="flex justify-between items-start mb-8">
                <div className="flex flex-col">
                    <span className="text-white/70 text-sm font-medium uppercase tracking-wider">{accountName}</span>
                    <div className="flex items-center gap-1 mt-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
                        <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
                        <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
                        <span className="text-xs text-white/60 ml-1">8832</span>
                    </div>
                </div>
                <div className={cn("p-2 rounded-xl", accentColor)}>
                    <CreditCard size={20} />
                </div>
            </div>

            <div className="mb-6">
                <span className="text-white/80 text-xs font-semibold uppercase tracking-tight">Saldo Atual</span>
                <h2 className="text-3xl font-bold mt-1">
                    {formatCurrency(balance)}
                </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-auto">
                <div className="flex items-center gap-2">
                    <ArrowUpCircle size={16} className="text-white/70" />
                    <div className="flex flex-col">
                        <span className="text-[10px] text-white/60 uppercase">Entradas</span>
                        <span className="text-sm font-bold">
                            {formatCurrency(creditTotal)}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <ArrowDownCircle size={16} className="text-white/70" />
                    <div className="flex flex-col">
                        <span className="text-[10px] text-white/60 uppercase">Saídas</span>
                        <span className="text-sm font-bold">
                            {formatCurrency(debitTotal)}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};
