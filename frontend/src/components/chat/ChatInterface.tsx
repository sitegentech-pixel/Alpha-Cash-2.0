import React, { useRef, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { ChevronLeft, MoreVertical, Settings, X, Send, Zap, Loader2, Check, PanelRight, Wallet, TrendingUp, TrendingDown, Target } from 'lucide-react';
import { Personality, AI_PERSONALITIES } from '@/lib/ai-personalities';
import { ContextCard } from './ContextCard';
import { NavbarLogo } from '@/components/AlphaCashLogo';

export interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
    personality?: string;
    tokensUsed?: number;
    needsContext?: boolean;
    contextType?: 'transactions' | 'categories' | 'trends';
    contextData?: any;
}

interface ChatInterfaceProps {
    personality: Personality;
    messages: Message[];
    input: string;
    isAnalyzing: boolean;
    onInputChange: (val: string) => void;
    onSendMessage: () => void;
    onOpenPersonalitySelector: () => void;
    onCloseChat: () => void;
    onEndConversation: () => void;
    onToggleSidebar: () => void;
    scope: 'month' | 'year' | 'all' | 'auto';
    onScopeChange: (scope: 'month' | 'year' | 'all' | 'auto') => void;
    selectedYear: number;
    selectedMonth: string | null;
    onYearChange: (year: number) => void;
    onMonthChange: (month: string | null) => void;
    changingPersonality: boolean;
}

export function ChatInterface({
    personality,
    messages,
    input,
    isAnalyzing,
    onInputChange,
    onSendMessage,
    onOpenPersonalitySelector,
    onCloseChat,
    onEndConversation,
    onToggleSidebar,
    scope,
    onScopeChange,
    selectedYear,
    selectedMonth,
    onYearChange,
    onMonthChange,
    changingPersonality
}: ChatInterfaceProps) {
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true);

    // Context Financial Data
    const [financialContext, setFinancialContext] = useState<{
        balance: number;
        revenue: number;
        expenses: number;
        balanceEvolution: number;
        expensesRatio: number;
        activeGoal: any | null;
    } | null>(null);
    const [isLoadingContext, setIsLoadingContext] = useState(false);

    useEffect(() => {
        if (!isRightSidebarOpen) return;

        async function fetchContextData() {
            setIsLoadingContext(true);
            try {
                // If selectedMonth/selectedYear are null, fallback to current
                const year = selectedYear || new Date().getFullYear();
                const month = selectedMonth || String(new Date().getMonth() + 1).padStart(2, '0');
                const monthParam = `${year}-${month}`;
                
                const dbRes = await fetch(`/api/dashboard?month=${monthParam}`);
                const dbData = dbRes.ok ? await dbRes.json() : null;

                const goalsRes = await fetch('/api/goals?status=active');
                const goalsData = goalsRes.ok ? await goalsRes.json() : null;

                if (dbData) {
                    let balanceEvolution = 0;
                    if (dbData.previousBalance > 0) {
                        balanceEvolution = ((dbData.totalBalance - dbData.previousBalance) / Math.abs(dbData.previousBalance)) * 100;
                    }

                    let expensesRatio = 0;
                    if (dbData.monthCredits > 0) {
                        expensesRatio = (dbData.monthDebits / dbData.monthCredits) * 100;
                    } else if (dbData.monthDebits > 0) {
                        expensesRatio = 100;
                    }

                    setFinancialContext({
                        balance: dbData.totalBalance || 0,
                        revenue: dbData.monthCredits || 0,
                        expenses: dbData.monthDebits || 0,
                        balanceEvolution,
                        expensesRatio,
                        activeGoal: goalsData?.goals?.[0] || null
                    });
                }
            } catch (err) {
                console.error("Erro ao buscar contexto financeiro:", err);
            } finally {
                setIsLoadingContext(false);
            }
        }

        fetchContextData();
    }, [isRightSidebarOpen, selectedMonth, selectedYear]);

    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    };

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isAnalyzing]);

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (isMenuOpen && !(event.target as Element).closest('.ai-settings-menu') && !(event.target as Element).closest('.ai-settings-button')) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isMenuOpen]);

    return (
        <div className="flex-1 flex flex-col h-full bg-[#F5F5F7] relative">
            {/* Header */}
            <header className="px-3 sm:px-6 py-3 sm:py-4 flex items-center justify-between bg-white border-b border-gray-100 z-10 shrink-0 shadow-sm overflow-hidden gap-2">
                <div className="flex items-center gap-2 sm:gap-4 md:flex-1 min-w-0">
                    <button
                        onClick={onToggleSidebar}
                        className="p-1.5 sm:p-2 hover:bg-gray-100 rounded-full text-gray-500 transition-colors md:hidden shrink-0"
                    >
                        <ChevronLeft size={22} className="sm:w-6 sm:h-6" />
                    </button>

                    <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        <NavbarLogo theme="light" className="w-[120px]" />
                    </div>

                    <div className="hidden md:block w-px h-6 bg-gray-200 mx-1 lg:mx-2 shrink-0"></div>

                    <div
                        id="chat-personalities"
                        className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full transition-all bg-gray-50 border border-gray-100 cursor-pointer hover:bg-gray-100 min-w-0"
                        onClick={onOpenPersonalitySelector}
                    >
                        <div
                            className="w-6 h-6 rounded-full flex items-center justify-center text-xs shadow-sm"
                            style={{ backgroundColor: `${personality.color}15`, color: personality.color }}
                        >
                            {personality.icon}
                        </div>
                        <span className="text-xs font-bold text-gray-700">
                            {personality.name}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    {changingPersonality && (
                        <div className="hidden sm:flex items-center gap-2 text-sm text-amber-600 font-semibold mr-1 sm:mr-2 bg-amber-50 px-2 sm:px-3 py-1.5 rounded-lg border border-amber-100">
                            <Loader2 className="animate-spin" size={16} />
                            <span className="hidden sm:inline">Alterando personalidade...</span>
                        </div>
                    )}

                    <button
                        onClick={onEndConversation}
                        className="hidden sm:flex items-center gap-2 px-3 sm:px-4 py-1.5 text-gray-400 hover:text-[#EF4444] hover:bg-[#EF4444]/10 hover:border-[#EF4444]/20 rounded-full text-xs sm:text-sm font-semibold transition-all border border-gray-200"
                    >
                        Finalizar Conversa
                    </button>

                    <button
                        onClick={onCloseChat}
                        className="flex items-center justify-center gap-1 sm:gap-2 px-3 py-2 sm:px-4 sm:py-1.5 bg-[#8B5CF6]/10 text-[#8B5CF6] hover:bg-[#8B5CF6]/20 rounded-full text-sm font-bold transition-all"
                    >
                        <ChevronLeft size={16} strokeWidth={2.5} className="sm:mr-0.5" />
                        <span className="hidden sm:inline">Dashboard</span>
                    </button>

                    <div className="hidden lg:block w-px h-6 bg-gray-200 mx-1 shrink-0"></div>

                    <button
                        onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)}
                        className={`hidden lg:flex p-2 rounded-full transition-colors ${isRightSidebarOpen ? 'bg-[#8B5CF6]/10 text-[#8B5CF6]' : 'text-gray-400 hover:bg-gray-100'}`}
                        title="Alternar painel de contexto"
                    >
                        <PanelRight size={20} />
                    </button>
                </div>
            </header>

            <div className="flex-1 flex overflow-hidden">
                <div className="flex-1 flex flex-col h-full overflow-hidden shrink-0">

                    {/* Messages Area */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-gray-200">
                        {messages.length === 0 && !isAnalyzing ? (
                            <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-70">
                                <div className="w-16 h-16 bg-[#8B5CF6]/10 text-[#8B5CF6] rounded-full flex items-center justify-center mb-2">
                                    <Zap size={32} />
                                </div>
                                <h3 className="text-xl font-bold text-gray-800">Como posso ajudar hoje?</h3>
                                <p className="text-sm text-gray-500 max-w-sm">Tente me perguntar sobre seus gastos mensais, planejar uma meta financeira ou pedir uma análise da sua fatura.</p>
                            </div>
                        ) : null}

                        {messages.map((message) => {
                            const isUser = message.role === 'user';
                            return (
                                <div key={message.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2`}>
                                    {!isUser && (
                                        <div className="mr-3 shrink-0 flex items-end mb-1">
                                            <div
                                                className="w-8 h-8 rounded-xl flex items-center justify-center text-sm shadow-sm"
                                                style={{ backgroundColor: `${personality.color}15`, color: personality.color }}
                                            >
                                                {personality.icon}
                                            </div>
                                        </div>
                                    )}

                                    <div className={`max-w-[85%] sm:max-w-[70%] ${isUser ? 'order-1' : 'order-2'}`}>
                                        <div className={`px-5 py-4 rounded-[24px] shadow-sm ${isUser
                                            ? 'bg-[#8B5CF6] text-white rounded-br-sm shadow-[0_4px_14px_rgba(139,92,246,0.3)]'
                                            : 'bg-white border border-gray-100 text-gray-800 rounded-bl-sm drop-shadow-sm'
                                            }`}>
                                            <div className={`prose prose-sm max-w-none ${isUser ? 'text-white' : 'text-gray-700'}`}>
                                                <ReactMarkdown
                                                    components={{
                                                        h1: ({ children }) => <h1 className={`text-xl font-bold mb-4 mt-2 ${isUser ? 'text-white' : 'text-gray-900'}`}>{children}</h1>,
                                                        h2: ({ children }) => <h2 className={`text-lg font-bold mb-3 mt-4 ${isUser ? 'text-white' : 'text-gray-900'}`}>{children}</h2>,
                                                        p: ({ children }) => <p className="mb-4 last:mb-0 leading-relaxed">{children}</p>,
                                                        ul: ({ children }) => <ul className="list-disc pl-5 mb-4 space-y-2">{children}</ul>,
                                                        li: ({ children }) => <li className="mb-1">{children}</li>,
                                                        strong: ({ children }) => <strong className={`font-bold ${isUser ? 'text-white' : 'text-gray-900'}`}>{children}</strong>,
                                                    }}
                                                >
                                                    {message.content}
                                                </ReactMarkdown>
                                            </div>

                                            {/* Adicionar ContextCard para anexos da IA */}
                                            {!isUser && message.needsContext && message.contextData && (
                                                <ContextCard type={message.contextType || 'transactions'} data={message.contextData} />
                                            )}
                                        </div>
                                        <div className={`mt-2 text-[10px] font-bold uppercase tracking-widest flex items-center gap-3 ${isUser ? 'justify-end text-gray-400 pr-2' : 'justify-start text-gray-400 pl-2'
                                            }`}>
                                            <span>{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {isAnalyzing && (
                            <div className="flex justify-start animate-in fade-in slide-in-from-bottom-2">
                                <div className="mr-3 shrink-0 flex items-end mb-1">
                                    <div
                                        className="w-8 h-8 rounded-xl flex items-center justify-center text-sm shadow-sm"
                                        style={{ backgroundColor: `${personality.color}15`, color: personality.color }}
                                    >
                                        {personality.icon}
                                    </div>
                                </div>
                                <div className="bg-white border border-gray-100 px-5 py-4 rounded-[24px] rounded-bl-sm shadow-sm">
                                    <div className="flex gap-1.5 items-center h-6">
                                        <div className="w-2 h-2 bg-[#8B5CF6]/40 rounded-full animate-bounce"></div>
                                        <div className="w-2 h-2 bg-[#8B5CF6]/60 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }}></div>
                                        <div className="w-2 h-2 bg-[#8B5CF6]/40 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></div>
                                    </div>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Footer / Input */}
                    <div className="p-4 bg-transparent shrink-0">
                        <div className="max-w-4xl mx-auto">
                            <div className="bg-white border border-gray-200 rounded-[28px] p-2 flex items-end shadow-[0_8px_30px_rgba(0,0,0,0.04)] focus-within:ring-4 focus-within:ring-[#8B5CF6]/10 focus-within:border-[#8B5CF6]/30 transition-all">
                                <div className="flex items-end gap-2 w-full px-2">

                                    {/* Menu de Configuração Dinâmico Movido para o Input */}
                                    <div className="relative shrink-0 pb-1">
                                        <button
                                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                                            className="ai-settings-button p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-all"
                                        >
                                            <MoreVertical size={20} />
                                        </button>

                                        {isMenuOpen && (
                                            <div className="ai-settings-menu absolute bottom-full left-0 mb-3 w-64 bg-white border border-gray-100 rounded-xl shadow-lg z-50 overflow-hidden transform origin-bottom-left transition-all animate-in fade-in zoom-in-95">

                                                {/* Seção: Analisar Período */}
                                                <div className="p-2 border-b border-gray-100">
                                                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 px-2 pt-1">Analisar Período</h3>
                                                    <div className="space-y-1">
                                                        <button
                                                            onClick={() => { onScopeChange('auto' as any); setIsMenuOpen(false); }}
                                                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${scope === 'auto' || scope === 'none' as any ? 'bg-[#8B5CF6]/10 text-[#8B5CF6]' : 'text-gray-600 hover:bg-gray-50'}`}
                                                        >
                                                            Inteligente (Rápido)
                                                            {(scope === 'auto' || scope === 'none' as any) && <Check size={16} />}
                                                        </button>
                                                        <button
                                                            onClick={() => { onScopeChange('month'); }}
                                                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${scope === 'month' ? 'bg-[#8B5CF6]/10 text-[#8B5CF6]' : 'text-gray-600 hover:bg-gray-50'}`}
                                                        >
                                                            Este mês
                                                            {scope === 'month' && <Check size={16} />}
                                                        </button>
                                                        {scope === 'month' && (
                                                            <div className="flex gap-2 px-3 pb-1">
                                                                <select
                                                                    value={selectedYear}
                                                                    onChange={(e) => onYearChange(Number(e.target.value))}
                                                                    className="flex-1 px-2 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 text-gray-700 font-semibold focus:outline-none focus:ring-1 focus:ring-[#8B5CF6]/30"
                                                                >
                                                                    {[2023, 2024, 2025, 2026].map(y => (
                                                                        <option key={y} value={y}>{y}</option>
                                                                    ))}
                                                                </select>
                                                                <select
                                                                    value={selectedMonth || ''}
                                                                    onChange={(e) => { onMonthChange(e.target.value || null); }}
                                                                    className="flex-1 px-2 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 text-gray-700 font-semibold focus:outline-none focus:ring-1 focus:ring-[#8B5CF6]/30"
                                                                >
                                                                    {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m, i) => (
                                                                        <option key={m} value={m}>
                                                                            {['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'][i]}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                            </div>
                                                        )}
                                                        <button
                                                            onClick={() => { onScopeChange('year'); }}
                                                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${scope === 'year' ? 'bg-[#8B5CF6]/10 text-[#8B5CF6]' : 'text-gray-600 hover:bg-gray-50'}`}
                                                        >
                                                            Este ano
                                                            {scope === 'year' && <Check size={16} />}
                                                        </button>
                                                        {scope === 'year' && (
                                                            <div className="px-3 pb-1">
                                                                <select
                                                                    value={selectedYear}
                                                                    onChange={(e) => onYearChange(Number(e.target.value))}
                                                                    className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg bg-gray-50 text-gray-700 font-semibold focus:outline-none focus:ring-1 focus:ring-[#8B5CF6]/30"
                                                                >
                                                                    {[2023, 2024, 2025, 2026].map(y => (
                                                                        <option key={y} value={y}>{y}</option>
                                                                    ))}
                                                                </select>
                                                            </div>
                                                        )}
                                                        <button
                                                            onClick={() => { onScopeChange('all'); setIsMenuOpen(false); }}
                                                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${scope === 'all' ? 'bg-[#8B5CF6]/10 text-[#8B5CF6]' : 'text-gray-600 hover:bg-gray-50'}`}
                                                        >
                                                            Todo o histórico
                                                            {scope === 'all' && <Check size={16} />}
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Seção: Mudar Personalidade via Configs */}
                                                <div className="p-2">
                                                    <button
                                                        onClick={() => {
                                                            onOpenPersonalitySelector();
                                                            setIsMenuOpen(false);
                                                        }}
                                                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors text-gray-700 hover:bg-gray-50 hover:text-[#8B5CF6] font-semibold`}
                                                    >
                                                        <Settings size={18} />
                                                        Configurações da IA
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <textarea
                                        value={input}
                                        onChange={(e) => onInputChange(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault()
                                                onSendMessage()
                                            }
                                        }}
                                        placeholder={`Pergunte ao ${personality.name}...`}
                                        className="flex-1 max-h-32 min-h-[44px] bg-transparent border-none outline-none resize-none pt-3 pb-3 px-2 text-[15px] text-gray-800 placeholder-gray-400"
                                        disabled={isAnalyzing}
                                        rows={1}
                                    />
                                    <button
                                        onClick={onSendMessage}
                                        disabled={!input.trim() || isAnalyzing}
                                        className="p-3 bg-[#8B5CF6] text-white rounded-full shadow-md hover:bg-[#7C3AED] hover:scale-105 active:scale-95 transition-all disabled:opacity-30 disabled:hover:scale-100 shrink-0"
                                    >
                                        <Send size={18} strokeWidth={2.5} />
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="text-center mt-3 mb-1">
                            <p className="text-[11px] text-gray-400 font-medium">
                                A IA pode cometer erros. Verifique informações importantes.
                            </p>
                        </div>
                    </div>
                </div>
                
                {/* Right Sidebar (Desktop only) */}
                {isRightSidebarOpen && (
                    <div className="hidden lg:flex w-80 flex-col border-l border-gray-100 bg-white/50 backdrop-blur-md overflow-y-auto animate-in slide-in-from-right-8 duration-300 shadow-[-4px_0_24px_rgba(0,0,0,0.02)] shrink-0">
                        <div className="p-6">
                            <h3 className="text-sm font-bold text-gray-800 mb-6 flex items-center gap-2">
                                <Zap size={16} className="text-[#8B5CF6]" />
                                Contexto Atual
                            </h3>

                            {isLoadingContext ? (
                                <div className="flex flex-col items-center justify-center space-y-4 py-10 opacity-60">
                                    <Loader2 className="animate-spin text-[#8B5CF6]" size={24} />
                                    <span className="text-xs font-semibold text-gray-400">Carregando dados...</span>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {/* Saldo Real */}
                                    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="w-10 h-10 rounded-full bg-[#8B5CF6]/10 flex items-center justify-center text-[#8B5CF6]">
                                                <Wallet size={20} />
                                            </div>
                                            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Saldo</span>
                                        </div>
                                        <p className="text-2xl font-black text-gray-900 tracking-tight">{formatCurrency(financialContext?.balance || 0)}</p>
                                        <p className={`text-xs font-semibold mt-1 flex items-center gap-1 ${(financialContext?.balanceEvolution || 0) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                                            {(financialContext?.balanceEvolution || 0) >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                                            {(financialContext?.balanceEvolution || 0) > 0 ? '+' : ''}{(financialContext?.balanceEvolution || 0).toFixed(1)}% este mês
                                        </p>
                                    </div>

                                    {/* Despesas Reais */}
                                    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
                                                <TrendingDown size={20} />
                                            </div>
                                            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Despesas</span>
                                        </div>
                                        <p className="text-2xl font-black text-gray-900 tracking-tight">{formatCurrency(financialContext?.expenses || 0)}</p>
                                        <div className="w-full bg-gray-100 rounded-full h-1.5 mt-3">
                                            <div 
                                                className="bg-rose-500 h-1.5 rounded-full" 
                                                style={{ width: `${Math.min(financialContext?.expensesRatio || 0, 100)}%` }}
                                            ></div>
                                        </div>
                                        <p className="text-[10px] text-gray-400 font-medium mt-2 text-right">
                                            {(financialContext?.expensesRatio || 0).toFixed(0)}% das receitas
                                        </p>
                                    </div>

                                    {/* Meta Ativa Real */}
                                    {financialContext?.activeGoal ? (
                                        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                                            <div className="flex items-center justify-between mb-4">
                                                <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-500">
                                                    <span className="text-lg">{financialContext.activeGoal.icon || '🎯'}</span>
                                                </div>
                                                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Meta Ativa</span>
                                            </div>
                                            <h4 className="text-sm font-bold text-gray-800 mb-1 truncate" title={financialContext.activeGoal.title}>{financialContext.activeGoal.title}</h4>
                                            <p className="text-lg font-black text-gray-900 tracking-tight truncate">
                                                {formatCurrency(financialContext.activeGoal.current_amount || 0)} / 
                                                <span className="text-sm text-gray-400 ml-1 truncate">
                                                    {formatCurrency(financialContext.activeGoal.target_amount || 0)}
                                                </span>
                                            </p>
                                            <div className="w-full bg-gray-100 rounded-full h-1.5 mt-3">
                                                <div 
                                                    className="h-1.5 rounded-full transition-all duration-1000" 
                                                    style={{ 
                                                        width: `${Math.min(financialContext.activeGoal.progress_percentage || 0, 100)}%`,
                                                        backgroundColor: financialContext.activeGoal.color || '#10b981'
                                                    }}
                                                ></div>
                                            </div>
                                            <p className="text-[10px] text-gray-400 font-medium mt-2 text-right">
                                                {(financialContext.activeGoal.progress_percentage || 0).toFixed(0)}% concluída
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col items-center justify-center text-center opacity-70">
                                            <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 mb-3">
                                                <Target size={20} />
                                            </div>
                                            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Meta Ativa</span>
                                            <p className="text-sm text-gray-500 font-medium">Nenhuma meta em andamento.</p>
                                        </div>
                                    )}
                                </div>
                            )}
                            
                            <div className="mt-8 p-4 bg-[#8B5CF6]/5 rounded-xl border border-[#8B5CF6]/10">
                                <p className="text-xs text-[#8B5CF6] font-medium leading-relaxed">
                                    Esta barra mostra um panorama rápido baseada no mês {selectedMonth}/{selectedYear}. 
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
