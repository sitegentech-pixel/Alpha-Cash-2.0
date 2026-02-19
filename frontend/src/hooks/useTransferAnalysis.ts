import { useState } from 'react';
import { toast } from 'sonner';

export interface TransferPair {
    source: {
        id: string;
        date: string;
        time?: string;
        bank: string;
        amount: number;
        description: string;
    };
    target: {
        id: string;
        date: string;
        time?: string;
        bank: string;
        amount: number;
        description: string;
    };
    confidence: number;
    matchedOn: string[];
}

interface UseTransferAnalysisProps {
    onSuccess?: () => void;
}

export function useTransferAnalysis({ onSuccess }: UseTransferAnalysisProps = {}) {
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isConfirming, setIsConfirming] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [pairs, setPairs] = useState<TransferPair[]>([]);
    const [selectedPairs, setSelectedPairs] = useState<Set<number>>(new Set());

    /**
     * Executar análise automática
     */
    async function analyzeTransfers() {
        setIsAnalyzing(true);

        try {
            const response = await fetch('/api/analyze-transfers', {
                method: 'POST'
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Erro ao analisar transações');
            }

            if (!data.pairsFound || data.pairsFound === 0) {
                toast.info(data.message || 'Nenhuma transferência interna detectada! ✅');
                return;
            }

            // Exibir modal com resultados
            setPairs(data.pairs);
            setSelectedPairs(new Set(data.pairs.map((_: any, i: number) => i))); // Selecionar todos por padrão
            setIsModalOpen(true);
            toast.success(`${data.pairsFound} pares de transferência detectados!`);

        } catch (error: any) {
            console.error('Erro na análise:', error);
            toast.error('Erro ao analisar transações. Tente novamente.');
        } finally {
            setIsAnalyzing(false);
        }
    }

    /**
     * Confirmar pares selecionados
     */
    async function confirmSelectedPairs() {
        if (selectedPairs.size === 0) return;

        setIsConfirming(true);
        const toastId = toast.loading('Confirmando transferências...');

        const pairsToConfirm = Array.from(selectedPairs).map(index => ({
            sourceId: pairs[index].source.id,
            targetId: pairs[index].target.id
        }));

        try {
            const response = await fetch('/api/confirm-transfers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pairs: pairsToConfirm })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Erro ao confirmar transferências');
            }

            // Sucesso
            toast.dismiss(toastId);

            // Detalhes sobre falhas parciais (se implementado no backend)
            if (data.failedPairs > 0) {
                toast.warning(`✅ ${data.confirmedPairs} confirmadas. ⚠️ ${data.failedPairs} falharam.`);
            } else {
                toast.success(`✅ ${data.confirmedPairs} transferência(s) confirmada(s)!`);
            }

            // Fechar modal
            setIsModalOpen(false);

            // Trigger callback para atualizar dados sem reload
            if (onSuccess) {
                onSuccess();
            }

        } catch (error: any) {
            console.error('Erro ao confirmar:', error);
            toast.dismiss(toastId);
            toast.error('Erro ao confirmar transferências.');
        } finally {
            setIsConfirming(false);
        }
    }

    /**
     * Toggle seleção de par
     */
    function togglePairSelection(index: number) {
        setSelectedPairs(prev => {
            const next = new Set(prev);
            if (next.has(index)) {
                next.delete(index);
            } else {
                next.add(index);
            }
            return next;
        });
    }

    /**
     * Selecionar/Desselecionar todos
     */
    function selectAll() {
        setSelectedPairs(new Set(pairs.map((_, i) => i)));
    }

    function deselectAll() {
        setSelectedPairs(new Set());
    }

    return {
        // Estado
        isAnalyzing,
        isConfirming,
        isModalOpen,
        pairs,
        selectedPairs,

        // Ações
        analyzeTransfers,
        confirmSelectedPairs,
        togglePairSelection,
        selectAll,
        deselectAll,
        setIsModalOpen
    };
}
