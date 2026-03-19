'use client';

import { useState, useEffect } from 'react';
import { DeepDiveContextCard } from './DeepDiveContextCard';
import { X, ChevronRight, ChevronLeft, Sparkles, Loader2, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';

interface DeepDiveQuestion {
    id: string;
    question: string;
    needsContext: boolean;
    contextType?: string;
    contextData?: any;
}

interface QuotaError {
    retryAfter: number;
    isGlobal: boolean;
}

interface DailyUsage {
    used: number;
    limit: number;
    remaining: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatCountdown(seconds: number): string {
    if (seconds <= 0) return '0s';
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m}m`;
}

function todayString(): string {
    return new Date().toISOString().split('T')[0];
}

function usageKey(userId: string): string {
    return `deepdive_usage_${userId}_${todayString()}`;
}

function loadStoredUsage(userId: string): DailyUsage | null {
    try {
        const raw = localStorage.getItem(usageKey(userId));
        if (!raw) return null;
        return JSON.parse(raw) as DailyUsage;
    } catch {
        return null;
    }
}

function persistUsage(userId: string, usage: DailyUsage): void {
    localStorage.setItem(usageKey(userId), JSON.stringify(usage));
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DeepDiveModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const [questions, setQuestions] = useState<DeepDiveQuestion[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [answer, setAnswer] = useState('');
    const [loading, setLoading] = useState(false);
    const [quota, setQuota] = useState<any>(null);
    const [quotaError, setQuotaError] = useState<QuotaError | null>(null);
    const [countdown, setCountdown] = useState(0);
    const [dailyUsage, setDailyUsage] = useState<DailyUsage | null>(null);
    const [dailyLimitReached, setDailyLimitReached] = useState(false);

    // Ao abrir: restaurar estado do localStorage ou carregar perguntas
    useEffect(() => {
        if (!isOpen) return;

        async function init() {
            const { data: { user } } = await supabase.auth.getUser();
            const userId = user?.id;

            // Restaurar uso diário do localStorage (invalida se data mudou via key)
            if (userId) {
                const stored = loadStoredUsage(userId);
                if (stored) {
                    setDailyUsage(stored);
                    if (stored.remaining === 0) {
                        setDailyLimitReached(true);
                    }
                }

                // Restaurar countdown de quota excedida (Gemini/global)
                const retryStored = localStorage.getItem(`deepdive_retry_${userId}`);
                if (retryStored) {
                    try {
                        const { until, isGlobal } = JSON.parse(retryStored);
                        const remaining = Math.max(0, Math.floor((until - Date.now()) / 1000));
                        if (remaining > 0) {
                            setQuotaError({ retryAfter: remaining, isGlobal });
                            setCountdown(remaining);
                            return;
                        } else {
                            localStorage.removeItem(`deepdive_retry_${userId}`);
                        }
                    } catch {
                        localStorage.removeItem(`deepdive_retry_${userId}`);
                    }
                }
            }

            setQuestions([]);
            setCurrentIndex(0);
            setAnswer('');
            setQuota(null);
            setQuotaError(null);
            setDailyLimitReached(false);
            loadQuestions(userId);
        }

        init();
    }, [isOpen]);

    // Countdown decrescente para quota global/Gemini
    useEffect(() => {
        if (countdown <= 0) return;
        const timer = setInterval(() => {
            setCountdown(prev => {
                if (prev <= 1) {
                    clearInterval(timer);
                    setQuotaError(null);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [countdown]);

    async function loadQuestions(userId?: string) {
        setLoading(true);
        try {
            const response = await fetch('/api/deep-dive/questions');

            if (response.status === 429) {
                const data = await response.json();

                // ── Limite diário (Upstash) — banner sutil, não bloqueia ──────
                if (data.error === 'daily_limit') {
                    const usage: DailyUsage = {
                        used: data.used ?? data.limit ?? 10,
                        limit: data.limit ?? 10,
                        remaining: 0,
                    };
                    setDailyUsage(usage);
                    setDailyLimitReached(true);
                    if (userId) persistUsage(userId, usage);
                    return;
                }

                // ── Quota Gemini / global — full-screen warning ───────────────
                const retryAfter: number = data.retryAfter ?? 3600;
                const isGlobal = data.error === 'global_quota_exceeded';

                if (userId) {
                    localStorage.setItem(`deepdive_retry_${userId}`, JSON.stringify({
                        until: Date.now() + retryAfter * 1000,
                        isGlobal,
                    }));
                }

                setQuotaError({ retryAfter, isGlobal });
                setCountdown(retryAfter);
                return;
            }

            const data = await response.json();
            setQuestions(data.questions || []);
            setQuota(data.quota);

            // Persistir uso diário retornado pela API
            if (data.usage && userId) {
                const usage: DailyUsage = {
                    used: data.usage.used,
                    limit: data.usage.limit,
                    remaining: data.usage.remaining,
                };
                setDailyUsage(usage);
                persistUsage(userId, usage);
            }
        } catch (error) {
            console.error('❌ Erro ao carregar Deep Dive:', error);
        } finally {
            setLoading(false);
        }
    }

    async function handleSubmit() {
        if (!answer.trim() || dailyLimitReached) return;

        const currentQuestion = questions[currentIndex];

        await fetch('/api/deep-dive/answer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                question_id: currentQuestion.id,
                question: currentQuestion.question,
                answer,
                context_type: currentQuestion.contextType,
                transaction_ids: currentQuestion.contextData?.transactions?.map((t: any) => t.id) || []
            })
        });

        if (currentIndex < questions.length - 1) {
            setCurrentIndex(currentIndex + 1);
            setAnswer('');
        } else {
            onClose();
        }
    }

    function handleSkip() {
        if (currentIndex < questions.length - 1) {
            setCurrentIndex(currentIndex + 1);
            setAnswer('');
        } else {
            onClose();
        }
    }

    if (!isOpen) return null;

    // ── Loading ───────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md flex items-center justify-center z-[100] p-4 transition-all animate-in fade-in duration-300">
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="bg-white rounded-[24px] p-8 max-w-sm w-full shadow-2xl flex flex-col items-center justify-center text-center ring-1 ring-gray-200/50"
                >
                    <div className="w-16 h-16 bg-[#8B5CF6]/10 text-[#8B5CF6] rounded-full flex items-center justify-center mb-6">
                        <Loader2 size={32} className="animate-spin" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 tracking-tight mb-2">
                        Analisando Histórico
                    </h3>
                    <p className="text-gray-500 text-[15px] font-medium leading-relaxed">
                        Preparando perguntas personalizadas para você...
                    </p>
                </motion.div>
            </div>
        );
    }

    // ── 429: quota Gemini/global — full-screen warning ────────────────────────
    if (quotaError) {
        const isGlobal = quotaError.isGlobal;
        const message = isGlobal
            ? 'Sistema temporariamente sobrecarregado. Tente em alguns minutos.'
            : 'Você atingiu o limite de análises de hoje.';

        return (
            <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md flex items-center justify-center z-[100] p-4 transition-all animate-in fade-in duration-300">
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="bg-white rounded-[24px] p-8 max-w-sm w-full shadow-2xl flex flex-col items-center justify-center text-center ring-1 ring-amber-100"
                >
                    <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-2xl flex items-center justify-center mb-6 ring-1 ring-amber-200 shadow-sm">
                        {isGlobal ? <AlertTriangle size={28} /> : <Clock size={28} />}
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 tracking-tight mb-3">
                        {isGlobal ? 'Sistema Sobrecarregado' : 'Limite de Análises Atingido'}
                    </h3>
                    <p className="text-gray-500 text-[15px] font-medium leading-relaxed">
                        {message}
                    </p>
                    {!isGlobal && countdown > 0 && (
                        <div className="mt-4 mb-6 px-5 py-3 bg-amber-50 border border-amber-200 rounded-xl">
                            <p className="text-amber-700 font-mono font-bold text-2xl tabular-nums leading-none">
                                {formatCountdown(countdown)}
                            </p>
                            <p className="text-amber-500 text-xs font-semibold mt-1 uppercase tracking-wide">
                                disponível novamente em
                            </p>
                        </div>
                    )}
                    {(isGlobal || countdown <= 0) && <div className="mb-6" />}
                    <button
                        onClick={onClose}
                        className="w-full px-6 py-3.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold transition-colors shadow-sm shadow-amber-200 active:scale-[0.98]"
                    >
                        Voltar ao Dashboard
                    </button>
                </motion.div>
            </div>
        );
    }

    // ── Quota semanal/diária do deep-dive esgotada ────────────────────────────
    if (!loading && questions.length === 0 && !dailyLimitReached) {
        if (quota?.available === 0) {
            return (
                <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md flex items-center justify-center z-[100] p-4 transition-all animate-in fade-in duration-300">
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="bg-white rounded-[24px] p-8 max-w-sm w-full shadow-2xl flex flex-col items-center justify-center text-center ring-1 ring-gray-200/50"
                    >
                        <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-2xl flex items-center justify-center mb-6 ring-1 ring-amber-100 shadow-sm">
                            <span className="text-3xl">⏳</span>
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 tracking-tight mb-3">
                            Cota {quota.mode === 'weekly' ? 'Semanal' : 'Diária'} Atingida
                        </h3>
                        <p className="text-gray-500 text-[15px] font-medium leading-relaxed mb-6">
                            Você já respondeu <strong>{quota.used}</strong> perguntas {quota.mode === 'weekly' ? 'nesta semana' : 'hoje'}. Volte no próximo reset!
                        </p>
                        <button
                            onClick={onClose}
                            className="w-full px-6 py-3.5 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors"
                        >
                            Voltar ao Dashboard
                        </button>
                    </motion.div>
                </div>
            );
        }

        return (
            <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md flex items-center justify-center z-[100] p-4 transition-all animate-in fade-in duration-300">
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="bg-white rounded-[24px] p-8 max-w-sm w-full shadow-2xl flex flex-col items-center justify-center text-center ring-1 ring-gray-200/50"
                >
                    <div className="w-16 h-16 bg-emerald-50 text-emerald-500 rounded-2xl flex items-center justify-center mb-6 ring-1 ring-emerald-100 shadow-sm">
                        <CheckCircle2 size={32} />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 tracking-tight mb-3">Tudo Certo!</h3>
                    <p className="text-gray-500 text-[15px] font-medium leading-relaxed mb-6">
                        No momento, não encontramos nenhuma transação ou padrão que exija sua revisão.
                    </p>
                    <button
                        onClick={onClose}
                        className="w-full px-6 py-3.5 bg-[#8B5CF6] text-white rounded-xl font-bold hover:bg-[#7C3AED] transition-colors shadow-sm hover:shadow-md active:scale-[0.98]"
                    >
                        Excelente
                    </button>
                </motion.div>
            </div>
        );
    }

    // ── Helpers de estilo do badge de uso diário ──────────────────────────────
    function usageBadgeStyles(remaining: number) {
        if (remaining === 0) return {
            wrapper: 'bg-red-50 border-red-200',
            label: 'text-red-400',
            value: 'text-red-600',
        };
        if (remaining <= 4) return {
            wrapper: 'bg-amber-50 border-amber-200',
            label: 'text-amber-400',
            value: 'text-amber-600',
        };
        return {
            wrapper: 'bg-emerald-50 border-emerald-200',
            label: 'text-emerald-400',
            value: 'text-emerald-600',
        };
    }

    const currentQuestion = dailyLimitReached ? null : questions[currentIndex];
    const badgeStyles = dailyUsage ? usageBadgeStyles(dailyUsage.remaining) : null;

    // ── Modal principal ───────────────────────────────────────────────────────
    return (
        <AnimatePresence>
            <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md flex items-center justify-center z-[100] p-4 sm:p-6 transition-all animate-in fade-in duration-300">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="absolute inset-0"
                />
                <motion.div
                    initial={{ scale: 0.95, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.95, opacity: 0, y: 20 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                    className="relative bg-white rounded-[24px] shadow-2xl ring-1 ring-gray-200/50 max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col"
                >
                    {/* Header */}
                    <div className="flex-shrink-0 bg-white px-6 sm:px-8 py-6 border-b border-gray-100 relative z-10">
                        <div className="flex items-center justify-between w-full">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-xl bg-[#8B5CF6]/10 text-[#8B5CF6] flex items-center justify-center shadow-sm">
                                    <Sparkles size={22} fill="currentColor" className="opacity-80" />
                                </div>
                                <div className="hidden sm:block">
                                    <h2 className="text-xl font-extrabold text-[#1A1A2E] tracking-tight">Alpha Deep Dive</h2>
                                    <p className="text-[11px] font-bold text-gray-400 tracking-widest uppercase mt-0.5">
                                        Análise Guiada assistida por IA
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                {/* Badge de uso diário */}
                                {dailyUsage && badgeStyles && (
                                    <div className={`px-4 py-2 rounded-xl border shadow-sm hidden sm:block ${badgeStyles.wrapper}`}>
                                        <p className={`text-[10px] font-bold uppercase tracking-wider mb-0.5 ${badgeStyles.label}`}>
                                            Uso Diário
                                        </p>
                                        <p className={`text-base font-black tabular-nums leading-none ${badgeStyles.value}`}>
                                            {dailyUsage.used} de {dailyUsage.limit}
                                        </p>
                                    </div>
                                )}

                                {/* Badge de cota semanal/diária do deep-dive */}
                                {quota && questions.length > 0 && (
                                    <div className="bg-gray-50 px-4 py-2 rounded-xl border border-gray-100 shadow-sm hidden sm:block">
                                        <div className="text-center">
                                            <p className="text-gray-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                                                Cota {quota.mode === 'weekly' ? 'Semanal' : 'Diária'}
                                            </p>
                                            <p className="text-gray-900 text-base font-black tabular-nums leading-none">
                                                {quota.used}/{quota.limit}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                <button
                                    onClick={onClose}
                                    className="p-2.5 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors focus:ring-2 focus:ring-[#8B5CF6] focus:outline-none"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {currentQuestion && (
                            <div className="mt-6 mb-1">
                                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                    <motion.div
                                        className="h-full bg-[#8B5CF6] relative rounded-full"
                                        initial={{ width: 0 }}
                                        animate={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
                                        transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                                    />
                                </div>
                                <p className="text-right text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-2">
                                    Passo {currentIndex + 1} de {questions.length}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Banner sutil de limite diário atingido */}
                    {dailyLimitReached && (
                        <div className="flex items-center gap-3 px-6 py-3 bg-amber-50 border-b border-amber-100">
                            <Clock size={16} className="text-amber-500 flex-shrink-0" />
                            <p className="text-amber-700 text-sm font-medium">
                                Limite diário atingido. Renova à meia-noite.
                            </p>
                        </div>
                    )}

                    {/* Conteúdo */}
                    {currentQuestion ? (
                        <>
                            <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 custom-scrollbar space-y-6">
                                <motion.div
                                    key={currentQuestion.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                >
                                    <h3 className="text-xl sm:text-[22px] font-extrabold text-[#1A1A2E] leading-snug tracking-tight">
                                        {currentQuestion.question}
                                    </h3>
                                </motion.div>

                                <AnimatePresence mode="wait">
                                    {currentQuestion.needsContext && currentQuestion.contextData && (
                                        <DeepDiveContextCard
                                            type={currentQuestion.contextType as any}
                                            transactions={currentQuestion.contextData.transactions}
                                            summary={currentQuestion.contextData.summary}
                                        />
                                    )}
                                </AnimatePresence>

                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
                                    <textarea
                                        value={answer}
                                        onChange={(e) => setAnswer(e.target.value)}
                                        placeholder="Descreva mais detalhes sobre essa transação ou hábito para que a IA possa entender melhor o seu perfil..."
                                        className="w-full min-h-[140px] p-5
                                          bg-white
                                          border border-gray-200 rounded-2xl resize-none
                                          focus:ring-4 focus:ring-[#8B5CF6]/10 focus:border-[#8B5CF6]/40
                                          transition-all duration-300
                                          font-medium text-[15px] text-gray-700 leading-relaxed shadow-sm
                                          placeholder:text-gray-400 placeholder:font-normal"
                                    />
                                </motion.div>
                            </div>

                            {/* Footer */}
                            <div className="flex-shrink-0 p-6 sm:px-8 py-5 border-t border-gray-100 bg-gray-50/50 flex items-center justify-between gap-4">
                                <button
                                    onClick={handleSkip}
                                    className="px-6 py-2.5 text-[15px] font-semibold text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-colors active:scale-95"
                                >
                                    Pular
                                </button>

                                <div className="flex items-center gap-3">
                                    {currentIndex > 0 && (
                                        <button
                                            onClick={() => setCurrentIndex(currentIndex - 1)}
                                            className="px-5 py-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors font-semibold text-gray-600 flex items-center gap-1.5 active:scale-95 text-[15px] shadow-sm"
                                        >
                                            <ChevronLeft size={18} />
                                            Voltar
                                        </button>
                                    )}

                                    <button
                                        onClick={handleSubmit}
                                        disabled={!answer.trim() || dailyLimitReached}
                                        className="group flex items-center gap-1.5 px-8 py-2.5
                                          bg-[#8B5CF6] hover:bg-[#7C3AED]
                                          disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#8B5CF6]
                                          text-white text-[15px] font-bold rounded-xl
                                          transition-all duration-200
                                          shadow-[0_4px_14px_rgba(139,92,246,0.3)] hover:shadow-[0_6px_20px_rgba(139,92,246,0.4)]
                                          active:scale-95"
                                    >
                                        <span>{currentIndex === questions.length - 1 ? 'Concluir' : 'Próximo'}</span>
                                        <ChevronRight size={18} className="group-hover:translate-x-0.5 transition-transform" />
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : (
                        /* Estado de limite diário atingido sem perguntas carregadas */
                        <div className="flex-1 flex flex-col items-center justify-center px-8 py-12 text-center">
                            <div className="w-16 h-16 bg-amber-50 text-amber-400 rounded-2xl flex items-center justify-center mb-6 ring-1 ring-amber-100 shadow-sm">
                                <Clock size={28} />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 tracking-tight mb-3">
                                Limite Diário Atingido
                            </h3>
                            <p className="text-gray-500 text-[15px] font-medium leading-relaxed mb-8 max-w-xs">
                                Você usou todas as {dailyUsage?.limit ?? 10} análises de hoje. O contador renova à meia-noite.
                            </p>
                            <button
                                onClick={onClose}
                                className="px-8 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors"
                            >
                                Voltar ao Dashboard
                            </button>
                        </div>
                    )}
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
