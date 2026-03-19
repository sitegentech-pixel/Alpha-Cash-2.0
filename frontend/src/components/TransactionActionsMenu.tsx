'use client';

import React, { useState, useRef, useEffect } from 'react';
import { MoreVertical, Edit2, Link, Link2Off, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Transaction {
    id: string;
    is_internal_transfer?: boolean;
}

interface TransactionActionsMenuProps {
    transaction: Transaction;
    onEdit?: () => void;
    onMarkInternal: () => void;
    onUnmarkInternal: () => void;
    onDelete?: () => void;
}

export function TransactionActionsMenu({
    transaction,
    onEdit,
    onMarkInternal,
    onUnmarkInternal,
    onDelete
}: TransactionActionsMenuProps) {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const isInternal = transaction.is_internal_transfer;

    // Fechar dropdown ao clicar fora
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={menuRef}>
            <button
                onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(!isOpen);
                }}
                className={cn(
                    "p-2 rounded-full transition-all hover:bg-gray-100",
                    isOpen ? "bg-gray-100 text-indigo-600 shadow-sm" : "text-gray-400"
                )}
            >
                <MoreVertical size={18} />
            </button>

            {isOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                    <button
                        className="w-full px-4 py-2.5 text-left text-sm font-semibold text-gray-700 hover:bg-indigo-50 hover:text-indigo-600 flex items-center gap-3 transition-colors"
                        onClick={() => {
                            setIsOpen(false);
                            if (onEdit) onEdit();
                        }}
                    >
                        <Edit2 size={16} className="text-gray-400" />
                        Editar transação
                    </button>

                    {isInternal ? (
                        <button
                            className="w-full px-4 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50 flex items-center gap-3 transition-colors"
                            onClick={() => {
                                setIsOpen(false);
                                onUnmarkInternal();
                            }}
                        >
                            <Link2Off size={16} />
                            Desmarcar Transferência
                        </button>
                    ) : (
                        <button
                            className="w-full px-4 py-2.5 text-left text-sm font-semibold text-indigo-600 hover:bg-indigo-50 flex items-center gap-3 transition-colors"
                            onClick={() => {
                                setIsOpen(false);
                                onMarkInternal();
                            }}
                        >
                            <Link size={16} />
                            Marcar Transferência
                        </button>
                    )}

                    <div className="h-px bg-gray-50 my-1 mx-2" />

                    <button
                        className="w-full px-4 py-2.5 text-left text-sm font-semibold text-gray-400 hover:bg-red-50 hover:text-red-700 flex items-center gap-3 transition-colors"
                        onClick={() => {
                            setIsOpen(false);
                            if (onDelete) onDelete();
                        }}
                    >
                        <Trash2 size={16} />
                        Excluir
                    </button>
                </div>
            )}
        </div>
    );
}
