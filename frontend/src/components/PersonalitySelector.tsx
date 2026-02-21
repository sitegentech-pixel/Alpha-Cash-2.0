'use client';

import { AI_PERSONALITIES } from '@/lib/ai-personalities';
import { X, Check } from 'lucide-react';

interface PersonalitySelectorProps {
    selected: string;
    onSelect: (id: string) => void;
    onClose: () => void;
}

export function PersonalitySelector({ selected, onSelect, onClose }: PersonalitySelectorProps) {
    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 transition-all animate-in fade-in duration-300">
            <div className="bg-white rounded-3xl max-w-4xl w-full p-8 shadow-2xl border border-gray-100 relative max-h-[90vh] overflow-y-auto">
                <button
                    onClick={onClose}
                    className="absolute top-6 right-6 p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
                >
                    <X size={24} />
                </button>

                <div className="mb-8">
                    <h2 className="text-3xl font-bold text-gray-900 mb-2">Escolha uma Personalidade</h2>
                    <p className="text-gray-600 text-lg">
                        Cada personalidade tem um estilo diferente de comunicação e análise financeira.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                    {Object.entries(AI_PERSONALITIES).map(([id, personality]) => (
                        <button
                            key={id}
                            onClick={() => onSelect(id)}
                            className={`text-left p-6 rounded-2xl border-2 transition-all duration-200 group relative ${selected === id
                                    ? 'border-indigo-500 bg-indigo-50/50 shadow-md ring-1 ring-indigo-500/20'
                                    : 'border-gray-100 bg-gray-50/50 hover:border-gray-200 hover:bg-white hover:shadow-lg'
                                }`}
                        >
                            <div className="flex items-start gap-5">
                                <div
                                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shadow-sm transition-transform duration-200 group-hover:scale-110`}
                                    style={{ backgroundColor: `${personality.color}20`, color: personality.color }}
                                >
                                    {personality.icon}
                                </div>

                                <div className="flex-1">
                                    <div className="flex items-center justify-between mb-1">
                                        <h3 className="font-bold text-xl text-gray-900">
                                            {personality.name}
                                        </h3>
                                    </div>
                                    <p className="text-sm text-gray-600 leading-relaxed">
                                        {personality.description}
                                    </p>
                                </div>
                            </div>

                            {selected === id && (
                                <div className="absolute top-4 right-4 text-indigo-600 bg-white rounded-full p-1 shadow-sm">
                                    <Check size={16} strokeWidth={3} />
                                </div>
                            )}
                        </button>
                    ))}
                </div>

                <div className="flex gap-4">
                    <button
                        onClick={onClose}
                        className="flex-1 px-8 py-4 bg-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-gray-200 transition-colors text-lg"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={onClose}
                        className="flex-1 px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-2xl font-bold hover:shadow-xl hover:scale-[1.02] transition-all text-lg shadow-indigo-200"
                    >
                        Confirmar Seleção
                    </button>
                </div>
            </div>
        </div>
    );
}
