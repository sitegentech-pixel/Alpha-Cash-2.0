import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import { AI_PERSONALITIES } from '@/lib/ai-personalities';

const CAPABILITIES_LIST = [
    { id: 'monthly_analysis', title: 'Análise Mensal Detalhada', description: 'Gera resumos fechados para o mês.' },
    { id: 'annual_analysis', title: 'Análise Anual de Tendências', description: 'Avalia tendências de longo prazo.' },
    { id: 'detect_waste', title: 'Detector de Desperdícios', description: 'Identifica gastos supérfluos e alerta.' },
    { id: 'goal_tracking', title: 'Acompanhamento de Metas', description: 'Foco e avisos sobre a progressão das suas metas.' },
    { id: 'proactive_suggestions', title: 'Sugestões Proativas', description: 'Permitir que a IA sugira atitudes de ofício.' }
];

export interface ChatConfig {
    personality: string;
    capabilities: string[];
    autoAnalyze: boolean;
}

interface ChatSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentConfig: ChatConfig | null;
    onSave: (config: ChatConfig) => Promise<void>;
}

export function ChatSettingsModal({ isOpen, onClose, currentConfig, onSave }: ChatSettingsModalProps) {
    const [config, setConfig] = useState<ChatConfig>({
        personality: 'pure',
        capabilities: [],
        autoAnalyze: false
    });
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (isOpen && currentConfig) {
            setConfig(currentConfig);
        }
    }, [isOpen, currentConfig]);

    if (!isOpen) return null;

    const toggleCapability = (id: string) => {
        setConfig(prev => {
            const caps = prev.capabilities.includes(id)
                ? prev.capabilities.filter(c => c !== id)
                : [...prev.capabilities, id];
            return { ...prev, capabilities: caps };
        });
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await onSave(config);
            onClose();
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
                    <h2 className="text-lg font-bold text-gray-900">Configurações da IA</h2>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-8 flex-1 scrollbar-thin scrollbar-thumb-gray-200">

                    {/* Personality */}
                    <section>
                        <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                            Personalidade Principal
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {Object.entries(AI_PERSONALITIES).map(([key, p]) => {
                                const isSelected = config.personality === key;
                                return (
                                    <button
                                        key={key}
                                        onClick={() => setConfig({ ...config, personality: key })}
                                        className={`flex flex-col items-start p-4 rounded-xl border-2 transition-all ${isSelected
                                                ? 'border-[#8B5CF6] bg-[#8B5CF6]/5'
                                                : 'border-gray-100 bg-white hover:border-[#8B5CF6]/30 hover:bg-gray-50'
                                            }`}
                                    >
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xl leading-none">{p.icon}</span>
                                            <span className={`font-bold text-sm ${isSelected ? 'text-[#8B5CF6]' : 'text-gray-700'}`}>
                                                {p.name}
                                            </span>
                                        </div>
                                        <span className="text-xs text-gray-500 text-left line-clamp-2 leading-relaxed">
                                            {p.description}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* Capabilities */}
                    <section>
                        <div className="flex items-end justify-between mb-4">
                            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                                Capacidades (Add-ons)
                            </h3>
                            <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-md">
                                {config.capabilities.length} ativas
                            </span>
                        </div>
                        <div className="space-y-3">
                            {CAPABILITIES_LIST.map((cap) => {
                                const isEnabled = config.capabilities.includes(cap.id);
                                return (
                                    <label key={cap.id} className="flex items-start gap-3 p-4 rounded-xl border border-gray-100 bg-white hover:bg-gray-50 cursor-pointer transition-colors">
                                        <div className="relative flex items-center justify-center pt-0.5">
                                            <input
                                                type="checkbox"
                                                className="sr-only"
                                                checked={isEnabled}
                                                onChange={() => toggleCapability(cap.id)}
                                            />
                                            <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${isEnabled ? 'bg-[#8B5CF6] border-[#8B5CF6]' : 'border-gray-300 bg-white'
                                                }`}>
                                                {isEnabled && <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                                            </div>
                                        </div>
                                        <div>
                                            <div className={`font-semibold text-sm ${isEnabled ? 'text-gray-900' : 'text-gray-700'}`}>{cap.title}</div>
                                            <div className="text-xs text-gray-500 mt-0.5">{cap.description}</div>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
                    </section>
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-3 shrink-0">
                    <button
                        onClick={onClose}
                        className="px-5 py-2.5 text-sm font-bold text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors"
                        disabled={isSaving}
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={isSaving}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#8B5CF6] text-white text-sm font-bold rounded-xl shadow-md hover:bg-[#7C3AED] transition-colors disabled:opacity-50"
                    >
                        {isSaving ? 'Salvando...' : 'Salvar Preferências'}
                        {!isSaving && <Save size={16} />}
                    </button>
                </div>
            </div>
        </div>
    );
}
