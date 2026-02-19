'use client';

import { Check, X, ArrowDown, Loader2 } from 'lucide-react';
import type { TransferPair } from '@/hooks/useTransferAnalysis';
import { cn } from '@/lib/utils'; // Assumindo utilitário cn existente ou similar

interface Props {
    isOpen: boolean;
    pairs: TransferPair[];
    selectedPairs: Set<number>;
    isConfirming: boolean;
    onClose: () => void;
    onConfirm: () => void;
    onTogglePair: (index: number) => void;
    onSelectAll: () => void;
    onDeselectAll: () => void;
}

export function TransferAnalysisModal({
    isOpen,
    pairs,
    selectedPairs,
    isConfirming,
    onClose,
    onConfirm,
    onTogglePair,
    onSelectAll,
    onDeselectAll
}: Props) {
    if (!isOpen) return null;

    const selectedCount = selectedPairs.size;

    // Helper para formatar moeda e data
    const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Math.abs(val));
    const formatDate = (dateStr: string) => {
        if (!dateStr) return '-';
        const [y, m, d] = dateStr.split('-');
        return `${d}/${m}/${y}`;
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">

                {/* Header */}
                <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-6 text-white shrink-0">
                    <div className="flex justify-between items-start">
                        <div>
                            <h2 className="text-2xl font-bold mb-1 flex items-center gap-2">
                                🔍 Análise de Transferências
                            </h2>
                            <p className="text-white/90 text-sm">
                                {pairs.length} par{pairs.length !== 1 ? 'es' : ''} de transferências detectado{pairs.length !== 1 ? 's' : ''} com alta probabilidade.
                            </p>
                        </div>
                        <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-full transition-colors">
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto flex-1 bg-gray-50/50">

                    {/* Ações em Massa */}
                    <div className="flex flex-wrap gap-2 mb-6 sticky top-0 bg-gray-50/50 backdrop-blur-md py-2 z-10 border-b border-gray-100">
                        <button
                            onClick={onSelectAll}
                            className="px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100 transition text-sm font-medium border border-indigo-100"
                        >
                            ✓ Selecionar Todos
                        </button>
                        <button
                            onClick={onDeselectAll}
                            className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition text-sm font-medium border border-gray-200"
                        >
                            ✗ Desselecionar Todos
                        </button>
                    </div>

                    {/* Lista de Pares */}
                    <div className="space-y-4">
                        {pairs.map((pair, index) => (
                            <div
                                key={index}
                                className={cn(
                                    "border rounded-xl p-4 transition-all duration-200",
                                    selectedPairs.has(index)
                                        ? "border-indigo-500 bg-white ring-2 ring-indigo-500/10 shadow-md"
                                        : "border-gray-200 bg-gray-50 hover:bg-white hover:border-gray-300"
                                )}
                            >
                                {/* Checkbox de Seleção */}
                                <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100 border-dashed">
                                    <label className="flex items-center gap-3 cursor-pointer select-none group">
                                        <div className={cn(
                                            "w-5 h-5 rounded border flex items-center justify-center transition-colors",
                                            selectedPairs.has(index) ? "bg-indigo-600 border-indigo-600 text-white" : "border-gray-400 group-hover:border-indigo-500"
                                        )}>
                                            {selectedPairs.has(index) && <Check size={14} strokeWidth={3} />}
                                        </div>
                                        <span className={cn(
                                            "font-semibold text-sm",
                                            selectedPairs.has(index) ? "text-indigo-900" : "text-gray-600"
                                        )}>
                                            Par #{index + 1}
                                        </span>
                                    </label>

                                    <span className={cn(
                                        "px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider",
                                        pair.confidence >= 90 ? "bg-green-100 text-green-800" :
                                            pair.confidence >= 70 ? "bg-yellow-100 text-yellow-800" :
                                                "bg-red-100 text-red-800"
                                    )}>
                                        {pair.confidence}% Confiança
                                    </span>
                                </div>

                                <div className="grid md:grid-cols-[1fr,auto,1fr] gap-4 items-center">

                                    {/* Transação de Saída */}
                                    <div className="bg-red-50/50 border border-red-100 rounded-lg p-3 relative group/card">
                                        <div className="absolute top-2 right-2 text-xs font-bold text-red-300 group-hover/card:text-red-400 transition-colors">SAÍDA</div>
                                        <div className="flex items-start gap-3">
                                            <div className="bg-red-100 text-red-600 rounded-full p-2 mt-1 shrink-0">
                                                <ArrowDown className="rotate-45" size={16} />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-gray-900 truncate" title={pair.source.description}>
                                                    {pair.source.description}
                                                </p>
                                                <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                                                    <span className="uppercase font-bold bg-white border border-gray-200 px-1.5 py-0.5 rounded text-[10px] tracking-wide">
                                                        {pair.source.bank}
                                                    </span>
                                                    <span>{formatDate(pair.source.date)}</span>
                                                </div>
                                                <p className="text-lg font-bold text-red-600 mt-2">
                                                    {formatCurrency(pair.source.amount)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Seta de Ligação */}
                                    <div className="flex justify-center">
                                        <div className="bg-gray-100 p-2 rounded-full text-gray-400">
                                            <ArrowDown size={20} className="md:-rotate-90 md:block hidden" /> {/* Seta p/ direita em desktop? ArrowRight seria melhor mas ArrowDown rotate funciona */}
                                            <ArrowDown size={20} className="md:hidden block" />
                                        </div>
                                    </div>

                                    {/* Transação de Entrada */}
                                    <div className="bg-green-50/50 border border-green-100 rounded-lg p-3 relative group/card">
                                        <div className="absolute top-2 right-2 text-xs font-bold text-green-300 group-hover/card:text-green-400 transition-colors">ENTRADA</div>
                                        <div className="flex items-start gap-3">
                                            <div className="bg-green-100 text-green-600 rounded-full p-2 mt-1 shrink-0">
                                                <ArrowDown className="rotate-[225deg]" size={16} /> {/* Seta entrando */}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-gray-900 truncate" title={pair.target.description}>
                                                    {pair.target.description}
                                                </p>
                                                <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                                                    <span className="uppercase font-bold bg-white border border-gray-200 px-1.5 py-0.5 rounded text-[10px] tracking-wide">
                                                        {pair.target.bank}
                                                    </span>
                                                    <span>{formatDate(pair.target.date)}</span>
                                                </div>
                                                <p className="text-lg font-bold text-green-600 mt-2">
                                                    {formatCurrency(pair.target.amount)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Footer */}
                <div className="bg-white p-6 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4 shrink-0">
                    <div className="text-sm font-medium text-gray-500">
                        <span className="text-gray-900 font-bold">{selectedCount}</span> selecionado{selectedCount !== 1 ? 's' : ''} de {pairs.length}
                    </div>

                    <div className="flex w-full sm:w-auto gap-3">
                        <button
                            onClick={onClose}
                            disabled={isConfirming}
                            className="flex-1 sm:flex-none px-6 py-3 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition font-semibold disabled:opacity-50"
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={onConfirm}
                            disabled={selectedCount === 0 || isConfirming}
                            className="flex-1 sm:flex-none px-8 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 transition font-bold shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:shadow-none min-w-[160px] flex justify-center items-center"
                        >
                            {isConfirming ? (
                                <>
                                    <Loader2 className="animate-spin mr-2" size={18} />
                                    Confirmando...
                                </>
                            ) : (
                                <>
                                    Confirmar {selectedCount > 0 && `(${selectedCount})`}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
