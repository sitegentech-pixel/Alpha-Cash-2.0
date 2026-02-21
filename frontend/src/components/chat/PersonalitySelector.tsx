'use client';

import React from 'react';
import { AI_PERSONALITIES } from '@/lib/ai-personalities';
import { X, ArrowRight } from 'lucide-react';
import { PersonalityCard } from './PersonalityCard';

interface PersonalitySelectorProps {
    selected: string;
    onSelect: (id: string) => void;
    onClose: () => void;
}

export function PersonalitySelector({ selected, onSelect, onClose }: PersonalitySelectorProps) {
    const [tempSelected, setTempSelected] = React.useState(selected);

    const handleConfirm = () => {
        onSelect(tempSelected);
    };

    return (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md flex items-center justify-center z-[100] p-4 transition-all animate-in fade-in duration-300">
            <div className="bg-white rounded-[24px] max-w-5xl w-full p-8 md:p-10 shadow-2xl relative max-h-[95vh] overflow-y-auto ring-1 ring-gray-200/50">
                <button
                    onClick={onClose}
                    className="absolute top-6 right-6 p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    aria-label="Cerrar modal"
                >
                    <X size={24} />
                </button>

                <div className="text-center mb-10 mt-2">
                    <h2 className="text-3xl font-extrabold text-gray-900 mb-3 tracking-tight">
                        Escolha uma Personalidade
                    </h2>
                    <p className="text-gray-500 text-base max-w-2xl mx-auto">
                        Selecione o estilo de comunicação e análise que melhor se adapta aos seus objetivos financeiros. Cada consultor possui uma abordagem única para seus dados.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-10">
                    {Object.entries(AI_PERSONALITIES).map(([id, personality]) => (
                        <PersonalityCard
                            key={id}
                            personality={personality}
                            isSelected={tempSelected === id}
                            onSelect={setTempSelected}
                        />
                    ))}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-end gap-4 border-t border-gray-100 pt-8 mt-4">
                    <button
                        onClick={onClose}
                        className="w-full sm:w-auto px-8 py-3.5 text-gray-600 font-semibold hover:text-gray-900 hover:bg-gray-50 rounded-xl transition-colors text-sm"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleConfirm}
                        className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3.5 bg-[#6B4EFF] text-white rounded-xl font-semibold hover:bg-[#5A3EE0] hover:shadow-lg hover:shadow-indigo-500/25 transition-all text-sm active:scale-[0.98]"
                    >
                        Confirmar Seleção <ArrowRight size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
}
