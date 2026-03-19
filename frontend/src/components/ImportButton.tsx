'use client';

import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import { MassUploadModal } from './MassUploadModal';

interface ImportButtonProps {
    onSuccess: () => void;
}

export const ImportButton = ({ onSuccess }: ImportButtonProps) => {
    const [isModalOpen, setIsModalOpen] = useState(false);

    const handleSuccess = () => {
        setIsModalOpen(false);
        // Delay slight to allow modal close animation
        setTimeout(() => {
            onSuccess?.();
            // Force reload if needed
            window.location.reload();
        }, 500);
    };

    return (
        <>
            <button
                onClick={() => setIsModalOpen(true)}
                className="w-full h-full border-2 border-dashed border-gray-200 rounded-3xl p-6 flex flex-col items-center justify-center text-gray-400 hover:border-indigo-300 hover:text-indigo-400 transition-all group cursor-pointer"
            >
                <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center mb-2 group-hover:bg-indigo-50 transition-all">
                    <Upload size={24} className="group-hover:scale-110 transition-transform" />
                </div>
                <span className="text-sm font-semibold">
                    Importar Extrato
                </span>
                <span className="text-[10px] mt-1 opacity-60">Nubank, Inter (CSV) · PicPay, Pluxee, BB, Caixa (PDF)</span>
            </button>

            <MassUploadModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={handleSuccess}
            />
        </>
    );
};
