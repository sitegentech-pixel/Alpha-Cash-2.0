'use client';

import React from 'react';
import { DollarSign, ArrowRight, Tag, TrendingUp } from 'lucide-react';

interface ContextCardProps {
    type: 'transactions' | 'categories' | 'trends';
    data: {
        total: number;
        examples: Array<{
            date: string;
            description: string;
            amount: number;
            beneficiary?: string;
        }>;
        hasMore: boolean;
    };
}

export function ContextCard({ type, data }: ContextCardProps) {
    if (!data || !data.examples || data.examples.length === 0) {
        return null;
    }

    const Icons = {
        transactions: DollarSign,
        categories: Tag,
        trends: TrendingUp
    };

    const HeaderIcon = Icons[type] || DollarSign;
    const headerTitle = type === 'transactions' ? 'Transações Analisadas'
        : type === 'categories' ? 'Categorias de Gastos'
            : 'Tendências Identificadas';

    return (
        <div className="mt-4 p-4 bg-white border border-zinc-200 rounded-sm shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-300 relative overflow-hidden group">
            <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500 rounded-l-sm" />

            {/* Header */}
            <div className="flex items-center gap-3 mb-4 pl-2">
                <div className="w-8 h-8 bg-zinc-100 rounded-sm flex items-center justify-center">
                    <HeaderIcon size={16} className="text-zinc-700" />
                </div>
                <div className="flex-1">
                    <h4 className="font-bold text-xs text-zinc-900 uppercase tracking-widest">
                        {headerTitle}
                    </h4>
                    <p className="text-[10px] text-zinc-500 font-medium">
                        Mostrando {data.examples.length} de {data.total}
                    </p>
                </div>
            </div>

            {/* Lista de Exemplos */}
            <div className="space-y-1.5 pl-2 relative">
                <div className="absolute left-6 top-2 bottom-2 w-px bg-zinc-100 -z-10" />

                {data.examples.map((transaction, index) => (
                    <div
                        key={index}
                        className="flex items-center gap-3 p-2.5 bg-zinc-50/50 border border-zinc-100 hover:border-zinc-200 hover:bg-zinc-50 rounded-sm transition-all shadow-sm"
                        style={{ animationDelay: `${index * 50}ms` }}
                    >
                        {/* Indicador Linha do tempo */}
                        <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 ml-1 shrink-0" />

                        {/* Data */}
                        <div className="flex flex-col items-center justify-center min-w-[40px] shrink-0">
                            <span className="text-[10px] text-zinc-400 font-bold uppercase">{formatMonth(transaction.date)}</span>
                            <span className="text-xs text-zinc-700 font-black">{formatDay(transaction.date)}</span>
                        </div>

                        {/* Descrição/Beneficiário */}
                        <div className="flex-1 min-w-0 pr-2 border-l border-zinc-200 pl-3 py-1">
                            <p className="font-bold text-xs text-zinc-900 truncate">
                                {transaction.beneficiary || transaction.description}
                            </p>
                            {transaction.beneficiary && (
                                <p className="text-[10px] text-zinc-500 truncate font-medium">
                                    {transaction.description}
                                </p>
                            )}
                        </div>

                        {/* Valor */}
                        <div className={`font-black tracking-tight text-[11px] shrink-0 ${transaction.amount < 0 ? 'text-rose-600' : 'text-emerald-600'
                            }`}>
                            {transaction.amount < 0 ? '-' : '+'} R$ {Math.abs(transaction.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </div>
                    </div>
                ))}
            </div>

            {/* Indicador de Mais Transações */}
            {data.hasMore && (
                <div className="mt-4 pt-3 border-t border-zinc-100 pl-2">
                    <p className="text-[11px] text-zinc-500 font-semibold flex items-center gap-1.5 hover:text-zinc-700 transition-colors cursor-default">
                        <ArrowRight size={12} />
                        Mais {data.total - data.examples.length} ocorrências similares omitidas
                    </p>
                </div>
            )}
        </div>
    );
}

function formatDay(dateString: string): string {
    const date = new Date(dateString);
    // Adiciona timezone UTC forçado para evitar que a data caia um dia antes dependendo do fuso
    const utcDate = new Date(date.getTime() + date.getTimezoneOffset() * 60000);
    return utcDate.getDate().toString().padStart(2, '0');
}

function formatMonth(dateString: string): string {
    const date = new Date(dateString);
    const utcDate = new Date(date.getTime() + date.getTimezoneOffset() * 60000);
    return utcDate.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
}
