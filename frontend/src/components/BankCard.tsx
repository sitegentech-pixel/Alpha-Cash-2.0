import React, { useState, useRef, useEffect } from 'react';
import { CreditCard, ArrowUpCircle, ArrowDownCircle, Link2, MoreVertical, Download, Wallet, Landmark, Building2, Trash2 } from 'lucide-react';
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

const LetterIcon = ({ letter, color, className, size = 24 }: { letter: string, color?: string, className?: string, size?: number }) => (
    <div
        style={{ width: size, height: size, color: color }}
        className={cn("flex items-center justify-center font-black text-2xl leading-none", className)}
    >
        {letter}
    </div>
);

const NubankIcon = (props: any) => <LetterIcon letter="N" {...props} />;
const BBIcon = (props: any) => <LetterIcon letter="B" color="#FCE600" {...props} className={cn(props.className, "!text-[#FCE600]")} />;
const PicPayIcon = (props: any) => <LetterIcon letter="P" color="#11C76F" {...props} className={cn(props.className, "!text-[#11C76F]")} />;
const PluxeeIcon = (props: any) => <LetterIcon letter="X" color="#FE3400" {...props} className={cn(props.className, "!text-[#FE3400] font-sans italic")} />;
const BradescoIcon = (props: any) => <LetterIcon letter="Bd" {...props} className={cn(props.className, "!text-base !font-black tracking-tighter")} />;

interface BankCardProps {
    bankType: 'nubank' | 'picpay' | 'inter' | 'pluxee' | 'bb' | 'caixa' | 'bradesco' | 'custom';
    accountName: string;
    summary: BankSummary;
    className?: string;
    customColor?: string;
    walletId?: string;        // For custom wallets (bank_wallets.id)
    onViewDetails?: () => void;
    onDelete?: (walletId: string | undefined, name: string, txCount: number) => void;
}

export const BankCard = ({
    bankType,
    accountName,
    summary,
    className,
    customColor,
    walletId,
    onViewDetails,
    onDelete,
}: BankCardProps) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    // Close menu on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        if (menuOpen) document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [menuOpen]);

    useEffect(() => {
        const handleTransactionCreated = () => {
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('reload-bank-data'));
            }
        };

        window.addEventListener('transaction-created', handleTransactionCreated);

        return () => {
            window.removeEventListener('transaction-created', handleTransactionCreated);
        };
    }, []);

    let bgColor = 'bg-gray-800';
    let Icon: any = CreditCard;
    let titleLabel = 'Saldo em Conta';

    if (bankType === 'nubank') {
        bgColor = 'bg-[#820AD1]';
        Icon = NubankIcon;
    } else if (bankType === 'picpay') {
        bgColor = 'bg-[#11C76F]';
        Icon = PicPayIcon;
    } else if (bankType === 'inter') {
        bgColor = 'bg-[#FF7A00]';
        Icon = Landmark;
    } else if (bankType === 'pluxee') {
        bgColor = 'bg-[#00A99D]';
        Icon = PluxeeIcon;
        titleLabel = 'Benefícios';
    } else if (bankType === 'bb') {
        bgColor = 'bg-[#003F8A]';
        Icon = BBIcon;
        titleLabel = 'Banco do Brasil';
    } else if (bankType === 'caixa') {
        bgColor = 'bg-[#0064A0]';
        Icon = Building2;
        titleLabel = 'Caixa Econômica';
    } else if (bankType === 'bradesco') {
        bgColor = 'bg-[#CC092F]';
        Icon = BradescoIcon;
        titleLabel = 'Bradesco';
    } else if (bankType === 'custom') {
        bgColor = '';
        Icon = Wallet;
    }

    const sparklineData = summary.sparklineData || Array(7).fill({ value: 0 });
    const internalTransfers = summary.internalTransfersCount || 0;
    const lastUpdate = summary.lastUpdate || 'Hoje';

    return (
        <div
            className={cn(
                "relative overflow-hidden rounded-3xl text-white shadow-xl transition-all duration-300 hover:shadow-2xl hover:scale-[1.02]",
                bgColor,
                className
            )}
            style={bankType === 'custom' ? { backgroundColor: customColor ?? '#6366f1' } : undefined}
        >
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
                            <Icon size={24} className="text-white" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold tracking-tight">{accountName}</h3>
                            <p className="text-xs text-white/70 font-medium flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse"></span>
                                Atualizado {lastUpdate}
                            </p>
                        </div>
                    </div>

                    {/* Dropdown menu */}
                    <div className="relative" ref={menuRef}>
                        <button
                            onClick={() => setMenuOpen(prev => !prev)}
                            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                            aria-label="Opções"
                        >
                            <MoreVertical size={20} />
                        </button>

                        {menuOpen && (
                            <div className="absolute right-0 top-10 bg-white text-gray-800 rounded-2xl shadow-2xl z-50 min-w-[160px] overflow-hidden border border-gray-100 animate-in fade-in slide-in-from-top-2 duration-150">
                                <button
                                    className="w-full text-left px-4 py-3 text-sm font-medium hover:bg-gray-50 flex items-center gap-2 transition-colors"
                                    onClick={() => setMenuOpen(false)}
                                >
                                    <Download size={15} className="text-gray-500" />
                                    Ver Extrato
                                </button>
                                {onDelete && (
                                    <button
                                        className="w-full text-left px-4 py-3 text-sm font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors border-t border-gray-100"
                                        onClick={() => {
                                            setMenuOpen(false);
                                            onDelete(walletId, accountName, summary.transactionCount || 0);
                                        }}
                                    >
                                        <Trash2 size={15} />
                                        Excluir Banco
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Balance & Sparkline Row */}
                <div className="flex justify-between items-end gap-3 mb-6">
                    <div className="flex-1 min-w-0">
                        <span className="text-white/70 text-xs font-bold uppercase tracking-wider block mb-1 truncate">
                            {titleLabel}
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight truncate">
                            {formatCurrency(summary.totalAmount)}
                        </h2>
                    </div>

                    {/* Mini Sparkline */}
                    <div className="h-10 w-20 opacity-80 shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={sparklineData}>
                                <Line
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#fff"
                                    strokeWidth={2}
                                    dot={false}
                                    isAnimationActive={false}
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
                    <div className="px-3 py-2 bg-white/10 rounded-xl backdrop-blur-sm border border-white/10 flex items-center gap-2">
                        <Link2 size={14} className="text-indigo-200" />
                        <span className="text-xs font-medium text-indigo-50">
                            {internalTransfers} transferência{internalTransfers > 1 ? 's' : ''} interna{internalTransfers > 1 ? 's' : ''}
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
};
