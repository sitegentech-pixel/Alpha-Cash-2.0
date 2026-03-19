'use client';

import React, { useState, useEffect } from 'react';
import { Sparkles, X, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';

interface ProfileInvitationProps {
    onAccept: () => void;
}

export function ProfileInvitation({ onAccept }: ProfileInvitationProps) {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        // Logica de exibição "aleatória" e snooze
        const checkVisibility = () => {
            const snoozeUntil = localStorage.getItem('profile_prompt_snoozed_until');
            const now = Date.now();

            if (snoozeUntil && parseInt(snoozeUntil) > now) {
                return;
            }

            // 30% de chance de aparecer se não houver snooze
            if (Math.random() < 0.3) {
                setTimeout(() => setIsVisible(true), 3000); // Delay de 3s após carregar
            }
        };

        checkVisibility();
    }, []);

    const handleDismiss = () => {
        setIsVisible(false);
        // Snooze por 24 horas
        const snoozeTime = Date.now() + 24 * 60 * 60 * 1000;
        localStorage.setItem('profile_prompt_snoozed_until', snoozeTime.toString());

        toast.info('Tudo bem! Você pode preencher seu perfil financeiro quando quiser clicando no ícone de IA.', {
            duration: 5000,
        });
    };

    if (!isVisible) return null;

    return (
        <div className="fixed bottom-24 right-8 z-50 animate-in fade-in slide-in-from-bottom-5 duration-500">
            <div className="bg-white/90 backdrop-blur-xl border border-indigo-100 shadow-2xl rounded-3xl p-5 w-80 group relative overflow-hidden">
                {/* Background Glow */}
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-indigo-500/10 blur-3xl rounded-full group-hover:bg-indigo-500/20 transition-colors" />

                <button
                    onClick={handleDismiss}
                    className="absolute top-3 right-3 p-1 hover:bg-gray-100 rounded-full text-gray-400 transition-colors"
                >
                    <X size={16} />
                </button>

                <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-indigo-200">
                        <Sparkles size={20} />
                    </div>

                    <div className="flex-1 space-y-1 pr-4">
                        <h4 className="text-sm font-bold text-gray-900 leading-tight">Melhore sua Análise</h4>
                        <p className="text-xs text-gray-500 leading-relaxed">
                            Responda algumas perguntas rápidas para que eu possa te dar conselhos mais precisos.
                        </p>
                    </div>
                </div>

                <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                    <button
                        onClick={handleDismiss}
                        className="text-xs font-semibold text-gray-400 hover:text-gray-600 transition-colors px-2"
                    >
                        Agora não
                    </button>

                    <button
                        onClick={() => {
                            setIsVisible(false);
                            onAccept();
                        }}
                        className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2 px-4 rounded-xl transition-all hover:translate-x-1 shadow-md shadow-indigo-100"
                    >
                        Vamos lá
                        <ChevronRight size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
}
