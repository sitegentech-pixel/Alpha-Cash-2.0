'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, X, Sparkles, CreditCard, PlayCircle } from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';

// Update this URL once the tutorial video is published.
// Leave empty ('') to hide the button.
const YOUTUBE_TUTORIAL_URL = '';

interface TourStep {
    target: string;
    path: string;
    title: string;
    description: string;
    position: 'top' | 'bottom' | 'left' | 'right' | 'center';
    showDemo?: boolean;
}

const TOUR_STEPS: TourStep[] = [
    {
        target: 'body',
        path: '/dashboard',
        title: 'Boas-vindas ao Alpha Cash!',
        description: 'Estamos prontos para organizar sua vida financeira com o poder da inteligência artificial. Vamos dar uma olhada rápida nas principais ferramentas?',
        position: 'center',
    },
    {
        target: '#kpi-section',
        path: '/dashboard',
        title: 'Seus Indicadores Visíveis',
        description: 'Aqui você acompanha seu saldo atual, receitas e despesas do mês em tempo real. O Alpha Cash consolida todos os dados para você.',
        position: 'bottom',
    },
    {
        target: '#date-navigation',
        path: '/dashboard',
        title: 'Navegação Temporal',
        description: 'Alterne entre os meses para comparar seu desempenho. Dica: Clique no botão de análise para que nossa IA gere insights automáticos.',
        position: 'bottom',
    },
    {
        target: '#btn-add-transaction',
        path: '/dashboard',
        title: 'Lançamento Rápido',
        description: 'Fez um gasto manual ou recebeu em dinheiro? Registre tudo aqui para não perder o controle do seu fluxo de caixa.',
        position: 'left',
    },
    {
        target: '#bank-accounts-section',
        path: '/dashboard',
        title: 'Integração Bancária',
        description: 'Gerencie seus bancos conectados. Aqui você verá cartões como Nubank, PicPay e outros para importar seus gastos automaticamente.',
        position: 'top',
        showDemo: true,
    },
    {
        target: '#btn-analyze-transfers',
        path: '/dashboard',
        title: 'Analisar Transferências',
        description: 'Esta função inteligente identifica transferências entre suas próprias contas (ex: Pix do Nubank para o Inter) e evita que elas sejam contadas como despesas duplicadas.',
        position: 'bottom',
    },
    {
        target: '#btn-beneficiary-extract',
        path: '/beneficiaries',
        title: 'Identificar Beneficiários',
        description: 'Aqui a IA analisa quem recebeu seus pagamentos (Amazon, Uber, etc) e organiza todas as transações de forma inteligente.',
        position: 'bottom',
    },
    {
        target: '#chat-sidebar',
        path: '/chat',
        title: 'Histórico e Conversas',
        description: 'Na barra lateral você acessa suas conversas anteriores. Você pode criar novos chats para organizar diferentes temas financeiros.',
        position: 'right',
    },
    {
        target: '#chat-personalities',
        path: '/chat',
        title: 'Personalidades da IA',
        description: 'Escolha quem fala com você: um consultor rígido para economizar, ou um assistente focado em investimentos. Cada um tem um tom e foco diferente.',
        position: 'bottom',
    },
    {
        target: '#chat-deep-dive',
        path: '/chat',
        title: 'Deep Dive (Análise de Perfil)',
        description: 'Ative esta função para que a IA faça perguntas profundas sobre seu comportamento e gere um perfil psicológico financeiro detalhado.',
        position: 'right',
    },
    {
        target: '#goals-widget',
        path: '/dashboard',
        title: 'Suas Metas Financeiras',
        description: 'Acompanhe o progresso dos seus objetivos. Cada economia te deixa mais perto de realizar seus sonhos. Pronto para começar?',
        position: 'top',
    },
];

const CARD_W = 380;
const CARD_H = 340;

function computeTooltipStyle(rect: DOMRect, position: string): React.CSSProperties {
    const spacing = 28;
    const pad = 16;
    const wW = window.innerWidth;
    const wH = window.innerHeight;

    let top: number;
    let left: number;

    switch (position) {
        case 'bottom':
            top = Math.min(rect.bottom + spacing, wH - CARD_H - pad);
            left = Math.max(pad, Math.min(rect.left + rect.width / 2 - CARD_W / 2, wW - CARD_W - pad));
            break;
        case 'top':
            top = Math.max(pad, rect.top - CARD_H - spacing);
            left = Math.max(pad, Math.min(rect.left + rect.width / 2 - CARD_W / 2, wW - CARD_W - pad));
            break;
        case 'left':
            left = Math.max(pad, rect.left - CARD_W - spacing);
            top = Math.max(pad, Math.min(rect.top + rect.height / 2 - CARD_H / 2, wH - CARD_H - pad));
            break;
        case 'right':
            left = Math.min(rect.right + spacing, wW - CARD_W - pad);
            top = Math.max(pad, Math.min(rect.top + rect.height / 2 - CARD_H / 2, wH - CARD_H - pad));
            break;
        default:
            return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
    }

    return { top, left };
}

// Module-level cache — reset on pathname changes (see useEffect below)
// so that post-login API calls use the newly authenticated session.
let tourApiChecked = false;
let tourApiResult: boolean | null = null;

export function GuidedTour() {
    const [currentStep, setCurrentStep] = useState(0);
    const [isVisible, setIsVisible] = useState(false);
    const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
    const [isNavigating, setIsNavigating] = useState(false);
    const [isDemoActive, setIsDemoActive] = useState(false);
    const [isInitialized, setIsInitialized] = useState(false);

    const router = useRouter();
    const pathname = usePathname();

    const checkTourStatus = useCallback(async () => {
        const savedStep = localStorage.getItem('alpha_cash_tour_step');
        if (savedStep) setCurrentStep(parseInt(savedStep, 10));
        setIsInitialized(true);

        // Use cached API result within the same path-segment to avoid duplicate calls.
        // tourApiChecked is reset on every pathname change so post-login the API
        // is always re-queried with the now-authenticated session.
        if (tourApiChecked) {
            if (tourApiResult === false) setTimeout(() => setIsVisible(true), 1500);
            return;
        }

        try {
            const res = await fetch('/api/tour');
            if (res.ok) {
                const data = await res.json();
                tourApiChecked = true;
                tourApiResult = data.has_seen_tour;

                if (data.has_seen_tour) {
                    // Keep/set localStorage so future page loads skip even faster
                    localStorage.setItem('alpha_cash_tour_completed', 'true');
                    return;
                }

                // API says not seen — clear any stale flag left by a previous account
                // on the same browser so the tour actually shows.
                localStorage.removeItem('alpha_cash_tour_completed');
            }
        } catch (err) {
            console.error('[GuidedTour] checkTourStatus failed:', err);
            // On network error fall back to localStorage to avoid showing the tour
            // to users who already completed it on this device.
            if (localStorage.getItem('alpha_cash_tour_completed') === 'true') return;
            return;
        }

        setTimeout(() => setIsVisible(true), 1500);
    }, []);

    const updateTargetRect = useCallback((attempts = 0) => {
        const step = TOUR_STEPS[currentStep];
        if (step.target === 'body') {
            setTargetRect(null);
            setIsDemoActive(false);
            setIsNavigating(false);
            return;
        }

        const element = document.querySelector(step.target);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });

            if (step.showDemo) {
                const innerCards = element.querySelectorAll('.bank-card');
                setIsDemoActive(innerCards.length === 0);
            } else {
                setIsDemoActive(false);
            }

            setTimeout(() => {
                setTargetRect(element.getBoundingClientRect());
                setIsNavigating(false);
            }, 600);
        } else if (attempts < 12) {
            setTimeout(() => updateTargetRect(attempts + 1), 400);
        } else {
            console.warn('[GuidedTour] Target not found:', step.target);
            setIsNavigating(false);
        }
    }, [currentStep]);

    // Run once on mount
    useEffect(() => {
        checkTourStatus();
    }, [checkTourStatus]);

    // Re-run when the path changes (catches post-login redirects: /login → /dashboard).
    // Reset the module-level cache so the API is re-queried with the current auth state.
    useEffect(() => {
        if (!isVisible) {
            tourApiChecked = false;
            tourApiResult = null;
            checkTourStatus();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathname]);

    useEffect(() => {
        if (!isVisible || !isInitialized) return;

        const step = TOUR_STEPS[currentStep];
        if (pathname !== step.path) {
            // Only trigger navigation once — avoid re-pushing the same route
            if (!isNavigating) {
                setIsNavigating(true);
                setTargetRect(null);
                router.push(step.path);
            }
        } else {
            // On the correct page: find the element (clears isNavigating internally)
            updateTargetRect();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isVisible, isInitialized, currentStep, pathname]);

    useEffect(() => {
        if (!isVisible) return;
        const onResize = () => updateTargetRect(0);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [isVisible, updateTargetRect]);

    const handleNext = () => {
        if (isNavigating) return;
        if (currentStep < TOUR_STEPS.length - 1) {
            const next = currentStep + 1;
            setCurrentStep(next);
            setTargetRect(null);
            localStorage.setItem('alpha_cash_tour_step', next.toString());
        } else {
            handleComplete();
        }
    };

    const handlePrev = () => {
        if (isNavigating || currentStep === 0) return;
        const prev = currentStep - 1;
        setCurrentStep(prev);
        setTargetRect(null);
        localStorage.setItem('alpha_cash_tour_step', prev.toString());
    };

    const handleComplete = async () => {
        setIsVisible(false);
        localStorage.setItem('alpha_cash_tour_completed', 'true');
        localStorage.removeItem('alpha_cash_tour_step');

        try {
            await fetch('/api/tour', { method: 'POST' });
        } catch (err) {
            console.error('[GuidedTour] Failed to persist completion:', err);
        }
    };

    if (!isVisible) return null;

    const currentStepData = TOUR_STEPS[currentStep];
    const isCenter = currentStepData.position === 'center' || !targetRect;
    const tooltipPositionStyle: React.CSSProperties = isCenter
        ? { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
        : computeTooltipStyle(targetRect!, currentStepData.position);

    // Only show spinner when actually crossing pages (not same-page element lookup)
    const isChangingPage = isNavigating && pathname !== currentStepData.path;

    return (
        <div className="fixed inset-0 z-[10000] overflow-hidden pointer-events-none">
            {/* Backdrop */}
            <div className="absolute inset-0 pointer-events-auto">
                <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                        <mask id="tour-spotlight-mask">
                            <rect width="100%" height="100%" fill="white" />
                            {targetRect && (
                                <motion.rect
                                    animate={{
                                        x: targetRect.x - 12,
                                        y: targetRect.y - 12,
                                        width: targetRect.width + 24,
                                        height: targetRect.height + 24,
                                    }}
                                    rx={20}
                                    transition={{ type: 'spring', damping: 30, stiffness: 240 }}
                                    fill="black"
                                />
                            )}
                        </mask>
                    </defs>
                    <rect
                        width="100%"
                        height="100%"
                        fill="rgba(8, 10, 24, 0.55)"
                        mask="url(#tour-spotlight-mask)"
                    />
                </svg>
            </div>

            {/* Demo Bank Cards Overlay */}
            <AnimatePresence>
                {isDemoActive && targetRect && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="fixed pointer-events-none grid grid-cols-2 md:grid-cols-4 gap-3"
                        style={{
                            top: targetRect.y + 8,
                            left: targetRect.x + 8,
                            width: targetRect.width - 16,
                            zIndex: 10002,
                        }}
                    >
                        {['Nubank', 'PicPay', 'Banco do Brasil', 'Pluxee'].map((bank, i) => (
                            <div
                                key={bank}
                                className="bg-white/90 backdrop-blur rounded-2xl p-4 shadow-xl border border-white/50"
                                style={{ animationDelay: `${i * 120}ms` }}
                            >
                                <div className="w-9 h-9 bg-indigo-100 rounded-xl mb-3 flex items-center justify-center text-indigo-600">
                                    <CreditCard size={18} />
                                </div>
                                <div className="h-3 bg-gray-200 rounded w-2/3 mb-2" />
                                <div className="h-5 bg-gray-100 rounded w-full" />
                            </div>
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Tooltip Card */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={currentStep}
                    initial={{ opacity: 0, scale: 0.93 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.93 }}
                    transition={{ type: 'spring', damping: 26, stiffness: 260 }}
                    style={{
                        position: 'fixed',
                        width: CARD_W,
                        zIndex: 10005,
                        ...tooltipPositionStyle,
                    }}
                    className="bg-white/96 backdrop-blur-xl rounded-[36px] shadow-[0_28px_72px_rgba(0,0,0,0.28)] p-10 border border-white/30 pointer-events-auto"
                >
                    {/* Step badge */}
                    <div className="absolute -top-5 -left-5 w-14 h-14 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-[20px] flex items-center justify-center text-white shadow-xl shadow-indigo-200 rotate-[-8deg]">
                        {currentStep === 0 ? <Sparkles size={28} /> : <span className="font-black text-xl">{currentStep}</span>}
                    </div>

                    {/* Close button */}
                    <button
                        onClick={handleComplete}
                        className="absolute top-5 right-5 p-2 text-gray-300 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-all"
                        aria-label="Fechar tour"
                    >
                        <X size={20} />
                    </button>

                    <h3 className="text-[1.35rem] font-black text-slate-900 mb-3 tracking-tight leading-tight mt-1">
                        {currentStepData.title}
                    </h3>

                    <p className="text-slate-500 leading-relaxed text-[0.92rem] font-medium" style={{ marginBottom: currentStep === 0 && YOUTUBE_TUTORIAL_URL ? '1rem' : '2rem' }}>
                        {currentStepData.description}
                    </p>

                    {/* YouTube tutorial link — only on welcome step and when URL is configured */}
                    {currentStep === 0 && YOUTUBE_TUTORIAL_URL && (
                        <a
                            href={YOUTUBE_TUTORIAL_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 w-full mb-6 px-4 py-3 rounded-2xl bg-red-50 hover:bg-red-100 border border-red-100 text-red-600 font-bold text-sm transition-all group"
                        >
                            <PlayCircle size={20} className="flex-shrink-0" />
                            <span className="flex-1">Assistir ao tutorial em vídeo</span>
                            <ChevronRight size={16} className="opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                        </a>
                    )}

                    <div className="flex items-center justify-between">
                        {/* Progress dots */}
                        <div className="flex gap-1.5">
                            {TOUR_STEPS.map((_, i) => (
                                <div
                                    key={i}
                                    className={`h-1.5 rounded-full transition-all duration-400 ${
                                        i === currentStep ? 'w-7 bg-indigo-600' : 'w-1.5 bg-indigo-100'
                                    }`}
                                />
                            ))}
                        </div>

                        {/* Navigation buttons */}
                        <div className="flex gap-3">
                            {currentStep > 0 && (
                                <button
                                    onClick={handlePrev}
                                    disabled={isChangingPage}
                                    className="p-3 rounded-2xl bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-all active:scale-90 disabled:opacity-40 disabled:cursor-not-allowed"
                                    aria-label="Passo anterior"
                                >
                                    <ChevronLeft size={22} />
                                </button>
                            )}
                            <button
                                onClick={handleNext}
                                disabled={isChangingPage}
                                className="flex items-center gap-2.5 bg-indigo-600 hover:bg-indigo-700 text-white px-7 py-3 rounded-2xl font-black shadow-lg shadow-indigo-200 transition-all active:scale-95 group disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100"
                            >
                                {isChangingPage ? (
                                    <>
                                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        Aguarde...
                                    </>
                                ) : (
                                    <>
                                        {currentStep === TOUR_STEPS.length - 1 ? 'Começar' : 'Próximo'}
                                        <ChevronRight size={18} className="group-hover:translate-x-0.5 transition-transform" />
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </motion.div>
            </AnimatePresence>
        </div>
    );
}
