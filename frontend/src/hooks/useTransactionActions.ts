import { useState } from 'react';
import { Transaction } from '@/services/transactionService';

export type { Transaction };

export function useTransactionActions(onSuccess?: () => void) {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    async function toggleInternalTransfer(transactionId: string, isInternal: boolean) {
        setIsLoading(true);
        try {
            const response = await fetch(
                `/api/transactions/${transactionId}/mark-internal`,
                {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isInternal })
                }
            );

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to update transaction');
            }

            if (onSuccess) onSuccess();
            return true;
        } catch (error) {
            console.error('Error in toggleInternalTransfer:', error);
            alert('Erro ao processar transferência interna: ' + (error instanceof Error ? error.message : String(error)));
            return false;
        } finally {
            setIsLoading(false);
        }
    }

    const openMarkModal = (transaction: Transaction) => {
        setSelectedTransaction(transaction);
        setIsModalOpen(true);
    };

    const closeMarkModal = () => {
        setSelectedTransaction(null);
        setIsModalOpen(false);
    };

    async function updateTransaction(transactionId: string, updates: Partial<Transaction>) {
        setIsLoading(true);
        try {
            const response = await fetch(`/api/transactions/${transactionId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to update transaction');
            }

            if (onSuccess) onSuccess();
            return true;
        } catch (error) {
            console.error('Error in updateTransaction:', error);
            alert('Erro ao atualizar transação: ' + (error instanceof Error ? error.message : String(error)));
            return false;
        } finally {
            setIsLoading(false);
        }
    }

    async function deleteTransaction(transactionId: string) {
        if (!confirm('Tem certeza que deseja excluir esta transação?')) return false;

        setIsLoading(true);
        try {
            const response = await fetch(`/api/transactions/${transactionId}`, {
                method: 'DELETE'
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to delete transaction');
            }

            if (onSuccess) onSuccess();
            return true;
        } catch (error) {
            console.error('Error in deleteTransaction:', error);
            alert('Erro ao excluir transação: ' + (error instanceof Error ? error.message : String(error)));
            return false;
        } finally {
            setIsLoading(false);
        }
    }

    return {
        isModalOpen,
        setIsModalOpen,
        selectedTransaction,
        setSelectedTransaction,
        openMarkModal,
        closeMarkModal,
        toggleInternalTransfer,
        updateTransaction,
        deleteTransaction,
        isLoading
    };
}
