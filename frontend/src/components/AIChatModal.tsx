'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import { Sparkles, Send, Loader2, Download, Trash2, X, ThumbsUp, ThumbsDown, Zap } from 'lucide-react';
import { QUICK_PROMPTS, QuickPromptKey } from '@/lib/ai-prompts';

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
    analysisType?: string;
    cached?: boolean;
    entryId?: string;
    tokensUsed?: number;
    feedbackGiven?: 'up' | 'down' | null;
}

interface AIChatModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const MONTHS_PT = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

function generateMonthOptions() {
    const options: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = `${MONTHS_PT[d.getMonth()]} ${d.getFullYear()}`;
        options.push({ value, label });
    }
    return options;
}

const WELCOME_MESSAGE: Message = {
    id: 'welcome',
    role: 'assistant',
    content: `Olá! 👋 Sou o **Alpha Advisor**, seu assistente financeiro com IA.

Posso analisar:
• 📅 **Um mês específico** — Detalhes de receitas, despesas e padrões
• 📊 **O ano inteiro** — Tendências anuais e comparativos
• 📈 **Histórico completo** — Análise de todos os seus dados

Também posso:
✅ Identificar anomalias e transações incomuns
✅ Detectar padrões de gastos
✅ Sugerir estratégias de economia
✅ Dar conselhos personalizados

**O que você gostaria de analisar?**`,
    timestamp: new Date().toISOString()
};

export function AIChatModal({ isOpen, onClose }: AIChatModalProps) {
    const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
    const [input, setInput] = useState('');
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analysisScope, setAnalysisScope] = useState<'month' | 'year' | 'all'>('year');
    const [selectedMonth, setSelectedMonth] = useState('');
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [totalTokens, setTotalTokens] = useState(0);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const monthOptions = useRef(generateMonthOptions());

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => {
        if (isOpen) {
            loadConversationHistory();
            setTimeout(() => inputRef.current?.focus(), 300);
        }
    }, [isOpen]);

    const loadConversationHistory = useCallback(async () => {
        try {
            const res = await fetch('/api/ai/conversations/latest');
            const data = await res.json();

            if (data.messages && data.messages.length > 0) {
                setMessages([WELCOME_MESSAGE, ...data.messages]);
                setConversationId(data.conversationId);
                const tokens = data.messages.reduce((sum: number, m: any) => sum + (m.tokensUsed || 0), 0);
                setTotalTokens(tokens);
            } else {
                setMessages([WELCOME_MESSAGE]);
                setConversationId(null);
                setTotalTokens(0);
            }
        } catch {
            setMessages([WELCOME_MESSAGE]);
        }
    }, []);

    const handleSendMessage = useCallback(async (overrideMessage?: string) => {
        const msg = overrideMessage || input.trim();
        if (!msg || isAnalyzing) return;

        const userMessage: Message = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: msg,
            timestamp: new Date().toISOString(),
            analysisType: analysisScope
        };

        setMessages(prev => [...prev, userMessage]);
        if (!overrideMessage) setInput('');
        setIsAnalyzing(true);

        try {
            const res = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: msg,
                    scope: analysisScope,
                    month: analysisScope === 'month' ? selectedMonth : undefined,
                    conversationId
                })
            });

            if (!res.ok) {
                const err = await res.json();

                // Specific 429 quota handling
                if (res.status === 429) {
                    const retryMin = Math.ceil((err.retryAfter || 60) / 60);
                    const quotaMessage: Message = {
                        id: `quota-${Date.now()}`,
                        role: 'assistant',
                        content: `⚠️ **Limite de Análises Atingido**

O sistema atingiu o limite de requisições da IA.

**O que você pode fazer:**
- ⏰ Aguardar ~${retryMin} minuto${retryMin > 1 ? 's' : ''} e tentar novamente
- 💾 Revisar análises anteriores no histórico acima
- 📊 Usar os gráficos e estatísticas do dashboard

_O limite é resetado automaticamente._`,
                        timestamp: new Date().toISOString()
                    };
                    setMessages(prev => [...prev, quotaMessage]);
                    return;
                }

                throw new Error(err.details || err.error || 'Erro na análise');
            }

            const data = await res.json();

            if (data.conversationId && !conversationId) {
                setConversationId(data.conversationId);
            }

            setTotalTokens(prev => prev + (data.tokensUsed || 0));

            const aiMessage: Message = {
                id: `ai-${Date.now()}`,
                role: 'assistant',
                content: data.response,
                timestamp: new Date().toISOString(),
                cached: data.fromCache,
                entryId: data.entryId,
                tokensUsed: data.tokensUsed,
                feedbackGiven: null
            };

            setMessages(prev => [...prev, aiMessage]);
        } catch (error: any) {
            const errorMessage: Message = {
                id: `error-${Date.now()}`,
                role: 'assistant',
                content: `❌ **Erro:** ${error.message || 'Não foi possível processar sua solicitação.'}\n\nTente novamente em alguns segundos.`,
                timestamp: new Date().toISOString()
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsAnalyzing(false);
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [input, isAnalyzing, analysisScope, selectedMonth, conversationId]);

    const handleFeedback = useCallback(async (messageId: string, entryId: string, type: 'up' | 'down') => {
        setMessages(prev => prev.map(m =>
            m.id === messageId ? { ...m, feedbackGiven: type } : m
        ));

        try {
            await fetch('/api/ai/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    entryId,
                    rating: type === 'up' ? 5 : 1
                })
            });
        } catch {
            // Silent fail for feedback
        }
    }, []);

    const exportConversation = useCallback(() => {
        const text = messages
            .filter(m => m.id !== 'welcome')
            .map(m => `${m.role === 'user' ? '👤 Você' : '🤖 Alpha Advisor'} (${new Date(m.timestamp).toLocaleString('pt-BR')}):\n${m.content}`)
            .join('\n\n---\n\n');

        const header = `# Análise Financeira - Alpha Cash\n# Exportado em ${new Date().toLocaleString('pt-BR')}\n\n`;
        const blob = new Blob([header + text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `analise-financeira-${new Date().toISOString().split('T')[0]}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    }, [messages]);

    const clearConversation = useCallback(async () => {
        if (!confirm('Limpar toda a conversa? Isso não pode ser desfeito.')) return;

        try {
            await fetch('/api/ai/conversations/clear', { method: 'POST' });
        } catch { /* ignore */ }

        setMessages([WELCOME_MESSAGE]);
        setConversationId(null);
        setTotalTokens(0);
    }, []);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
            <div
                className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col animate-in zoom-in-95 duration-300"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div
                    className="p-5 rounded-t-2xl text-white flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
                >
                    <div className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-sm">
                                <Sparkles size={24} />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold tracking-tight">Alpha Advisor</h2>
                                <p className="text-xs text-white/70 font-medium">
                                    Powered by Gemini 2.0 Flash • {totalTokens.toLocaleString()} tokens usados
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-1.5">
                            <button
                                onClick={exportConversation}
                                className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                                title="Exportar conversa"
                            >
                                <Download size={18} />
                            </button>
                            <button
                                onClick={clearConversation}
                                className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                                title="Limpar conversa"
                            >
                                <Trash2 size={18} />
                            </button>
                            <button
                                onClick={onClose}
                                className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    {/* Scope Selector */}
                    <div className="mt-3 flex gap-2 flex-wrap">
                        {([
                            { key: 'month', label: '📅 Mês', value: 'month' as const },
                            { key: 'year', label: '📊 Ano', value: 'year' as const },
                            { key: 'all', label: '📈 Histórico', value: 'all' as const },
                        ]).map(s => (
                            <button
                                key={s.key}
                                onClick={() => setAnalysisScope(s.value)}
                                className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all ${analysisScope === s.value
                                    ? 'bg-white text-indigo-600 shadow-md'
                                    : 'bg-white/15 text-white hover:bg-white/25'
                                    }`}
                            >
                                {s.label}
                            </button>
                        ))}

                        {analysisScope === 'month' && (
                            <select
                                value={selectedMonth}
                                onChange={e => setSelectedMonth(e.target.value)}
                                className="px-3 py-1.5 rounded-lg bg-white text-gray-900 text-sm font-semibold shadow-md"
                            >
                                <option value="">Selecione o mês</option>
                                {monthOptions.current.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        )}
                    </div>
                </div>

                {/* Quick Actions */}
                <div className="p-3 border-b bg-gray-50/80 flex gap-2 overflow-x-auto flex-shrink-0 scrollbar-hide">
                    {Object.entries(QUICK_PROMPTS).slice(0, 4).map(([key, prompt]) => (
                        <button
                            key={key}
                            onClick={() => handleSendMessage(prompt.prompt)}
                            disabled={isAnalyzing}
                            className="px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold hover:bg-gray-50 hover:border-gray-300 transition-all whitespace-nowrap disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                        >
                            <span>{prompt.icon}</span>
                            {prompt.label}
                        </button>
                    ))}
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4 min-h-0">
                    {messages.map(message => (
                        <div
                            key={message.id}
                            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                            <div
                                className={`max-w-[82%] rounded-2xl px-4 py-3 ${message.role === 'user'
                                    ? 'text-white shadow-lg'
                                    : 'bg-gray-50 text-gray-900 border border-gray-100'
                                    }`}
                                style={message.role === 'user' ? {
                                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                                } : undefined}
                            >
                                {message.role === 'assistant' && message.id !== 'welcome' && (
                                    <div className="flex items-center gap-2 mb-2">
                                        <Sparkles size={14} className="text-purple-600" />
                                        <span className="text-xs font-bold text-purple-600">Alpha Advisor</span>
                                        {message.cached && (
                                            <span className="text-[10px] bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded-full font-semibold flex items-center gap-1">
                                                <Zap size={10} /> Cache
                                            </span>
                                        )}
                                    </div>
                                )}

                                <div className={`text-sm leading-relaxed ${message.role === 'user' ? '' : 'prose prose-sm max-w-none prose-headings:text-gray-800 prose-p:text-gray-600 prose-strong:text-gray-900 prose-li:text-gray-600'}`}>
                                    {message.role === 'assistant' ? (
                                        <ReactMarkdown
                                            components={{
                                                h1: ({ children }) => <h1 className="text-lg font-bold text-gray-800 mb-3 mt-4 first:mt-0">{children}</h1>,
                                                h2: ({ children }) => <h2 className="text-base font-bold text-gray-800 mb-2 mt-4">{children}</h2>,
                                                h3: ({ children }) => <h3 className="text-sm font-bold text-gray-700 mb-1 mt-3">{children}</h3>,
                                                p: ({ children }) => <p className="mb-2.5 text-gray-600 leading-relaxed text-sm">{children}</p>,
                                                ul: ({ children }) => <ul className="list-disc pl-5 mb-3 space-y-1">{children}</ul>,
                                                ol: ({ children }) => <ol className="list-decimal pl-5 mb-3 space-y-1">{children}</ol>,
                                                li: ({ children }) => <li className="text-gray-600 text-sm">{children}</li>,
                                                strong: ({ children }) => <strong className="font-bold text-gray-900">{children}</strong>,
                                                hr: () => <hr className="my-3 border-gray-200" />,
                                            }}
                                        >
                                            {message.content}
                                        </ReactMarkdown>
                                    ) : (
                                        <span className="whitespace-pre-wrap">{message.content}</span>
                                    )}
                                </div>

                                {/* Footer: timestamp + feedback */}
                                <div className="flex items-center justify-between mt-2 pt-1.5">
                                    <p className={`text-[10px] ${message.role === 'user' ? 'text-white/50' : 'text-gray-400'}`}>
                                        {new Date(message.timestamp).toLocaleTimeString('pt-BR', {
                                            hour: '2-digit',
                                            minute: '2-digit'
                                        })}
                                        {message.tokensUsed && message.tokensUsed > 0 ? ` • ${message.tokensUsed} tokens` : ''}
                                    </p>

                                    {message.role === 'assistant' && message.entryId && message.id !== 'welcome' && (
                                        <div className="flex gap-1">
                                            <button
                                                onClick={() => handleFeedback(message.id, message.entryId!, 'up')}
                                                className={`p-1 rounded transition-all ${message.feedbackGiven === 'up'
                                                    ? 'bg-emerald-100 text-emerald-600'
                                                    : 'hover:bg-gray-100 text-gray-400 hover:text-gray-600'
                                                    }`}
                                                disabled={!!message.feedbackGiven}
                                            >
                                                <ThumbsUp size={12} />
                                            </button>
                                            <button
                                                onClick={() => handleFeedback(message.id, message.entryId!, 'down')}
                                                className={`p-1 rounded transition-all ${message.feedbackGiven === 'down'
                                                    ? 'bg-red-100 text-red-600'
                                                    : 'hover:bg-gray-100 text-gray-400 hover:text-gray-600'
                                                    }`}
                                                disabled={!!message.feedbackGiven}
                                            >
                                                <ThumbsDown size={12} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}

                    {isAnalyzing && (
                        <div className="flex justify-start">
                            <div className="bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                    <Loader2 className="animate-spin text-purple-600" size={18} />
                                    <span className="text-sm text-gray-500 font-medium">
                                        Analisando seus dados financeiros...
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="p-4 border-t bg-white rounded-b-2xl flex-shrink-0">
                    <div className="flex gap-2">
                        <textarea
                            ref={inputRef}
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSendMessage();
                                }
                            }}
                            placeholder="Pergunte algo sobre suas finanças..."
                            className="flex-1 resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-400 placeholder:text-gray-400 transition-all"
                            rows={2}
                            disabled={isAnalyzing}
                        />
                        <button
                            onClick={() => handleSendMessage()}
                            disabled={!input.trim() || isAnalyzing}
                            className="px-5 rounded-xl text-white font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                            style={{
                                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                            }}
                        >
                            {isAnalyzing ? (
                                <Loader2 className="animate-spin" size={18} />
                            ) : (
                                <Send size={18} />
                            )}
                        </button>
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1.5 pl-1">
                        Enter para enviar • Shift+Enter para nova linha
                    </p>
                </div>
            </div>
        </div>
    );
}
