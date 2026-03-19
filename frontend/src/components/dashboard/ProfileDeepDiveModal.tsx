'use client';

import React, { useState, useEffect } from 'react';
import { X, Sparkles, Send, Loader2, CheckCircle2, ChevronRight, Target } from 'lucide-react';
import { toast } from 'sonner';

interface Question {
    key: string;
    question: string;
    placeholder: string;
}

interface ProfileDeepDiveModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialQuestion?: Question | null;
}

export function ProfileDeepDiveModal({ isOpen, onClose, initialQuestion }: ProfileDeepDiveModalProps) {
    const [step, setStep] = useState(1);
    const [currentQuestion, setCurrentQuestion] = useState<Question | null>(initialQuestion || null);
    const [answer, setAnswer] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [isFinished, setIsFinished] = useState(false);
    const [totalSteps] = useState(() => Math.floor(Math.random() * 3) + 3); // 3 to 5 questions


    useEffect(() => {
        if (isOpen && !currentQuestion) {
            fetchNewQuestion();
        }
    }, [isOpen]);

    const fetchNewQuestion = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/profiles/generate-question');
            const data = await res.json();
            if (data.success && data.question) {
                setCurrentQuestion(data.question);
            }
        } catch (err) {
            console.error('Error fetching question:', err);
            toast.error('Erro ao gerar próxima pergunta.');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!answer.trim() || !currentQuestion) return;

        setSaving(true);
        try {
            // Salvar resposta da pergunta gerada pela IA
            const res = await fetch(`/api/profiles/answer-question/${currentQuestion.key}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ answer })
            });

            if (!res.ok) throw new Error('Failed to save');

            setAnswer('');

            // Se já respondeu totalSteps perguntas, finaliza. Senão, busca próxima.
            if (step >= totalSteps) {
                setIsFinished(true);
            } else {
                setStep(prev => prev + 1);
                await fetchNewQuestion();
            }
        } catch (err) {
            console.error('Error saving answer:', err);
            toast.error('Erro ao salvar sua resposta.');
        } finally {
            setSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-300"
                onClick={onClose}
            />

            {/* Modal Content */}
            <div className="relative bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 fade-in duration-300">

                {/* Header Gradient */}
                <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-br from-indigo-600 to-purple-700 -z-10" />

                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-10"
                >
                    <X size={20} />
                </button>

                <div className="p-8 pt-12">
                    {/* Progress Bar */}
                    {!isFinished && (
                        <div className="flex items-center gap-4 mb-8">
                            <div className="flex-1 h-1.5 bg-white/20 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-white transition-all duration-700 ease-out"
                                    style={{ width: `${(step / totalSteps) * 100}%` }}
                                />
                            </div>
                            <span className="text-white/80 text-xs font-bold whitespace-nowrap uppercase tracking-widest">
                                Passo {step} de {totalSteps}
                            </span>
                        </div>
                    )}

                    <div className="bg-white rounded-[2rem] p-8 shadow-xl border border-gray-100 min-h-[320px] flex flex-col">
                        {isFinished ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 animate-in zoom-in-95 duration-500">
                                <div className="w-20 h-20 rounded-3xl bg-green-50 flex items-center justify-center text-green-500 shadow-inner">
                                    <CheckCircle2 size={40} />
                                </div>
                                <div className="space-y-2">
                                    <h2 className="text-2xl font-bold text-gray-900">Perfil Refinado!</h2>
                                    <p className="text-gray-500 text-sm leading-relaxed max-w-[240px] mx-auto">
                                        Obrigado! Usei suas respostas para calibrar minha inteligência. Suas análises agora serão muito mais precisas.
                                    </p>
                                </div>
                                <button
                                    onClick={onClose}
                                    className="w-full bg-gray-900 hover:bg-black text-white font-bold py-4 rounded-2xl transition-all hover:scale-[1.02] active:scale-95 shadow-xl shadow-gray-200"
                                >
                                    Voltar ao Dashboard
                                </button>
                            </div>
                        ) : (
                            <>
                                <div className="flex-1 space-y-6">
                                    <div className="flex items-center gap-3 text-indigo-600">
                                        <div className="p-2 bg-indigo-50 rounded-xl">
                                            <Sparkles size={20} />
                                        </div>
                                        <span className="text-xs font-bold uppercase tracking-widest">Inteligência Alpha</span>
                                    </div>

                                    {loading ? (
                                        <div className="flex flex-col items-center justify-center py-12 space-y-4">
                                            <Loader2 className="animate-spin text-indigo-600" size={32} />
                                            <p className="text-sm text-gray-400 animate-pulse">Analisando seu histórico...</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-4 animate-in slide-in-from-bottom-4 duration-500">
                                            <h3 className="text-xl md:text-2xl font-bold text-gray-900 leading-tight">
                                                {currentQuestion?.question}
                                            </h3>
                                            <textarea
                                                autoFocus
                                                value={answer}
                                                onChange={(e) => setAnswer(e.target.value)}
                                                placeholder={currentQuestion?.placeholder}
                                                className="w-full bg-gray-50 border-none rounded-2xl p-4 text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-indigo-500/20 min-h-[120px] resize-none transition-all outline-none"
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="mt-8 pt-6 border-t border-gray-100 flex items-center justify-between">
                                    <button
                                        onClick={onClose}
                                        className="text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors"
                                    >
                                        Pular este passo
                                    </button>

                                    <button
                                        onClick={handleSave}
                                        disabled={!answer.trim() || saving || loading}
                                        className={`
                                            flex items-center gap-2 font-bold py-3 px-6 rounded-2xl transition-all shadow-lg
                                            ${!answer.trim() || saving || loading
                                                ? 'bg-gray-100 text-gray-300 cursor-not-allowed shadow-none'
                                                : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-100 hover:translate-x-1 active:scale-95'
                                            }
                                        `}
                                    >
                                        {saving ? (
                                            <Loader2 className="animate-spin" size={18} />
                                        ) : (
                                            <>
                                                {step === totalSteps ? 'Finalizar' : 'Próxima'}
                                                <ChevronRight size={18} />
                                            </>
                                        )}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Footer Tip */}
                {!isFinished && (
                    <div className="px-8 pb-8 text-center">
                        <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest">
                            Dica: Quanto mais detalhes você der, melhores serão meus conselhos.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
