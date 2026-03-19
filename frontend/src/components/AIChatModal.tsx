import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import {
    Sparkles, Send, Loader2, Download, Trash2, X,
    ThumbsUp, ThumbsDown, Zap, Plus, MessageSquare,
    Settings, ChevronRight, History, Pin, PinOff
} from 'lucide-react';
import { AI_PERSONALITIES, Personality } from '@/lib/ai-personalities';
import { PersonalitySelector } from './PersonalitySelector';

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
    personality?: string;
    tokensUsed?: number;
    cached?: boolean;
    entryId?: string;
    feedbackGiven?: 'up' | 'down' | null;
}

interface Conversation {
    conversation_id: string;
    title: string;
    personality: string;
    last_message_at: string;
    is_active: boolean;
    is_pinned: boolean;
}

interface AIChatModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function AIChatModal({ isOpen, onClose }: AIChatModalProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isCreatingChat, setIsCreatingChat] = useState(false);
    const [selectedPersonality, setSelectedPersonality] = useState<string>('pure');
    const [showPersonalitySelector, setShowPersonalitySelector] = useState(false);
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);

    // Scope state
    const [scope, setScope] = useState<'month' | 'year' | 'all'>('all');
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    const activePersonality = AI_PERSONALITIES[selectedPersonality];

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const loadConversations = useCallback(async () => {
        try {
            const res = await fetch('/api/ai/conversations');
            const data = await res.json();
            setConversations(data.conversations || []);
        } catch (err) {
            console.error('Error loading conversations:', err);
        }
    }, []);

    const startNewConversation = useCallback(async (personalityId?: string) => {
        if (isCreatingChat) return;
        setIsCreatingChat(true);
        setIsAnalyzing(true);
        try {
            const res = await fetch('/api/ai/conversations/new', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ personality: personalityId || selectedPersonality })
            });

            if (!res.ok) throw new Error('Falha ao criar conversa');
            const data = await res.json();

            setConversationId(data.conversationId);
            setSelectedPersonality(data.personality);
            setMessages([{
                id: 'greeting',
                role: 'assistant',
                content: data.greeting,
                timestamp: new Date().toISOString(),
                personality: data.personality
            }]);
            loadConversations();
        } catch (err) {
            console.error('Error starting conversation:', err);
        } finally {
            setIsAnalyzing(false);
            setIsCreatingChat(false);
        }
    }, [selectedPersonality, loadConversations, isCreatingChat]);

    const loadConversationThreads = useCallback(async (id: string) => {
        setIsLoadingHistory(true);
        try {
            const res = await fetch(`/api/ai/conversations/latest?id=${id}`);
            const data = await res.json();
            if (data.messages) {
                setMessages(data.messages);
                setConversationId(data.conversationId);
                setSelectedPersonality(data.personality || 'pure');
            }
        } catch (err) {
            console.error('Error loading thread:', err);
        } finally {
            setIsLoadingHistory(false);
        }
    }, []);

    useEffect(() => {
        if (isOpen) {
            loadConversations();
            // Se não tiver conversa ativa, carregar a última ou começar nova
            const fetchLatest = async () => {
                const res = await fetch('/api/ai/conversations/latest');
                const data = await res.json();
                if (data.conversationId) {
                    setConversationId(data.conversationId);
                    setMessages(data.messages || []);
                    setSelectedPersonality(data.personality || 'pure');
                } else {
                    startNewConversation();
                }
            };
            fetchLatest();
            setTimeout(() => inputRef.current?.focus(), 300);
        }
    }, [isOpen, startNewConversation, loadConversations]);

    const handleSendMessage = async () => {
        const msg = input.trim();
        if (!msg || isAnalyzing || !conversationId) return;

        const userMessage: Message = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: msg,
            timestamp: new Date().toISOString()
        };

        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsAnalyzing(true);

        try {
            const res = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: msg,
                    conversationId,
                    personality: selectedPersonality,
                    scope,
                    month: selectedMonth,
                    year: selectedYear
                })
            });

            if (!res.ok) throw new Error('Falha na resposta da IA');

            const data = await res.json();

            const aiMessage: Message = {
                id: `ai-${Date.now()}`,
                role: 'assistant',
                content: data.response,
                timestamp: new Date().toISOString(),
                tokensUsed: data.tokensUsed,
                personality: selectedPersonality
            };

            setMessages(prev => [...prev, aiMessage]);
            loadConversations(); // Atualizar títulos na sidebar
        } catch (error: any) {
            setMessages(prev => [...prev, {
                id: `error-${Date.now()}`,
                role: 'assistant',
                content: '❌ Desculpe, tive um problema ao processar sua solicitação. Tente novamente.',
                timestamp: new Date().toISOString()
            }]);
        } finally {
            setIsAnalyzing(false);
        }
    };

    const endConversation = async () => {
        if (!conversationId) return;
        if (!confirm('Deseja finalizar esta conversa e iniciar uma nova?')) return;

        try {
            await fetch(`/api/ai/conversations/${conversationId}/end`, { method: 'POST' });
            // Força reset total do chat
            setMessages([]);
            setConversationId(null);
            startNewConversation();
        } catch (err) {
            console.error('Error ending conversation:', err);
        }
    };

    const deleteConversation = async (id: string) => {
        if (!confirm('Deseja excluir esta conversa permanentemente?')) return;
        try {
            const res = await fetch(`/api/ai/conversations/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('Falha ao excluir');
            if (conversationId === id) {
                setConversationId(null);
                setMessages([]);
                startNewConversation();
            }
            loadConversations();
        } catch (err) {
            console.error('Error deleting conversation:', err);
        }
    };

    const togglePin = async (id: string, isPinned: boolean) => {
        try {
            const res = await fetch(`/api/ai/conversations/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_pinned: isPinned })
            });
            if (!res.ok) throw new Error('Falha ao fixar');
            loadConversations();
        } catch (err) {
            console.error('Error pinning conversation:', err);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-0 sm:p-4 animate-in fade-in duration-200">
            <div className="bg-white sm:rounded-3xl shadow-2xl w-full max-w-7xl h-full sm:h-[85vh] flex overflow-hidden relative">

                {/* Sidebar - Histórico */}
                <div className={`bg-gray-50 border-r border-gray-100 flex flex-col transition-all duration-300 overflow-hidden ${isSidebarOpen ? 'w-80' : 'w-0'}`}>
                    <div className="p-6 border-b border-gray-200 flex items-center justify-between bg-white">
                        <h3 className="font-bold text-gray-900 flex items-center gap-2">
                            <History size={18} className="text-indigo-600" />
                            Conversas
                        </h3>
                        <button
                            onClick={() => startNewConversation()}
                            className="p-2 hover:bg-gray-100 rounded-xl text-indigo-600 transition-colors"
                            title="Nova Conversa"
                        >
                            <Plus size={20} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 space-y-1 bg-gray-50/50">
                        {/* Pinned Section */}
                        {conversations.some(c => c.is_pinned) && (
                            <div className="mb-4">
                                <h4 className="px-4 py-2 text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em]">Prioritárias</h4>
                                {conversations.filter(c => c.is_pinned).map((conv) => (
                                    <div
                                        key={conv.conversation_id}
                                        className={`w-full group/item relative p-3 rounded-2xl flex items-center transition-all ${conversationId === conv.conversation_id
                                            ? 'bg-white shadow-md ring-1 ring-black/5'
                                            : 'hover:bg-white/60'
                                            }`}
                                    >
                                        <button
                                            onClick={() => loadConversationThreads(conv.conversation_id)}
                                            className="flex-1 flex items-start gap-3 min-w-0"
                                        >
                                            <div className="mt-1">
                                                <MessageSquare size={16} className={conversationId === conv.conversation_id ? 'text-indigo-600' : 'text-gray-400'} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className={`text-sm font-semibold truncate ${conversationId === conv.conversation_id ? 'text-gray-900' : 'text-gray-600'}`}>
                                                    {conv.title || 'Nova Conversa'}
                                                </p>
                                                <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-wider font-bold">
                                                    {conv.personality}
                                                </p>
                                            </div>
                                        </button>

                                        <div className="hidden group-hover/item:flex items-center gap-1 ml-2">
                                            <button
                                                onClick={(e) => togglePin(conv.conversation_id, false)}
                                                className="p-1.5 hover:bg-indigo-50 rounded-lg text-indigo-400 hover:text-indigo-600"
                                                title="Desafixar"
                                            >
                                                <PinOff size={14} />
                                            </button>
                                            <button
                                                onClick={(e) => deleteConversation(conv.conversation_id)}
                                                className="p-1.5 hover:bg-red-50 rounded-lg text-gray-300 hover:text-red-500"
                                                title="Excluir"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                <div className="mt-4 border-t border-gray-100 mx-4"></div>
                            </div>
                        )}

                        {/* Regular Conversations */}
                        {conversations.filter(c => !c.is_pinned).map((conv) => (
                            <div
                                key={conv.conversation_id}
                                className={`w-full group/item relative p-3 rounded-2xl flex items-center transition-all ${conversationId === conv.conversation_id
                                    ? 'bg-white shadow-md ring-1 ring-black/5'
                                    : 'hover:bg-white/60'
                                    }`}
                            >
                                <button
                                    onClick={() => loadConversationThreads(conv.conversation_id)}
                                    className="flex-1 flex items-start gap-3 min-w-0"
                                >
                                    <div className="mt-1">
                                        <MessageSquare size={16} className={conversationId === conv.conversation_id ? 'text-indigo-600' : 'text-gray-400'} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className={`text-sm font-semibold truncate ${conversationId === conv.conversation_id ? 'text-gray-900' : 'text-gray-600'}`}>
                                            {conv.title || 'Nova Conversa'}
                                        </p>
                                        <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-wider font-bold">
                                            {conv.personality} • {new Date(conv.last_message_at).toLocaleDateString()}
                                        </p>
                                    </div>
                                </button>

                                <div className="hidden group-hover/item:flex items-center gap-1 ml-2">
                                    <button
                                        onClick={(e) => togglePin(conv.conversation_id, true)}
                                        className="p-1.5 hover:bg-indigo-50 rounded-lg text-gray-300 hover:text-indigo-400"
                                        title="Fixar"
                                    >
                                        <Pin size={14} />
                                    </button>
                                    <button
                                        onClick={(e) => deleteConversation(conv.conversation_id)}
                                        className="p-1.5 hover:bg-red-50 rounded-lg text-gray-300 hover:text-red-500"
                                        title="Excluir"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Área Principal do Chat */}
                <div className="flex-1 flex flex-col min-w-0 bg-white relative">

                    {/* Header */}
                    <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white z-10 shadow-sm">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                className="p-2 hover:bg-gray-100 rounded-xl text-gray-500 transition-colors"
                            >
                                <ChevronRight size={20} className={`transition-transform duration-300 ${isSidebarOpen ? 'rotate-180' : ''}`} />
                            </button>

                            <div
                                className="flex items-center gap-3 cursor-pointer group hover:bg-gray-50 p-2 rounded-2xl transition-all"
                                onClick={() => setShowPersonalitySelector(true)}
                            >
                                <div
                                    className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-sm"
                                    style={{ backgroundColor: `${activePersonality?.color}20`, color: activePersonality?.color }}
                                >
                                    {activePersonality?.icon}
                                </div>
                                <div>
                                    <h2 className="font-bold text-gray-900 flex items-center gap-2">
                                        {activePersonality?.name}
                                        <Settings size={14} className="text-gray-400 group-hover:text-indigo-600 transition-colors" />
                                    </h2>
                                    <p className="text-[10px] text-indigo-600 font-bold uppercase tracking-widest">Alpha Advisor Modo</p>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={endConversation}
                                className="hidden sm:flex items-center gap-2 px-4 py-2 hover:bg-gray-100 text-gray-600 rounded-xl text-sm font-semibold transition-all"
                            >
                                Finalizar Conversa
                            </button>
                            <button
                                onClick={onClose}
                                className="p-2 hover:bg-gray-100 text-gray-400 hover:text-gray-600 rounded-xl transition-all"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>

                    {/* Mensagens */}
                    <div key={conversationId || 'new'} className="flex-1 overflow-y-auto p-6 space-y-8 bg-gray-50/30">
                        {isLoadingHistory ? (
                            <div className="h-full flex items-center justify-center">
                                <Loader2 size={32} className="animate-spin text-indigo-600" />
                            </div>
                        ) : (
                            <>
                                {/* Smart Focus Scope Selector */}
                                <div className="mb-8 p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100/50 flex flex-wrap items-center gap-4 animate-in fade-in slide-in-from-top-2">
                                    <div className="flex items-center gap-2">
                                        <Zap size={14} className="text-indigo-600" />
                                        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-700">Foco da Análise:</span>
                                    </div>

                                    <div className="flex bg-white p-1 rounded-xl shadow-sm border border-indigo-100">
                                        {(['month', 'year', 'all'] as const).map((s) => (
                                            <button
                                                key={s}
                                                onClick={() => setScope(s)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${scope === s
                                                    ? 'bg-indigo-600 text-white shadow-md'
                                                    : 'text-gray-500 hover:text-indigo-600'
                                                    }`}
                                            >
                                                {s === 'month' ? 'Este Mês' : s === 'year' ? 'Este Ano' : 'Histórico Total'}
                                            </button>
                                        ))}
                                    </div>

                                    {scope !== 'all' && (
                                        <div className="flex items-center gap-2 animate-in slide-in-from-left-2 duration-300">
                                            <select
                                                value={selectedYear}
                                                onChange={(e) => setSelectedYear(Number(e.target.value))}
                                                className="bg-white border border-indigo-100 rounded-lg px-2 py-1 text-xs font-bold text-indigo-700 outline-none focus:ring-2 ring-indigo-500/20"
                                            >
                                                {[2023, 2024, 2025, 2026].map(y => (
                                                    <option key={y} value={y}>{y}</option>
                                                ))}
                                            </select>

                                            {scope === 'month' && (
                                                <select
                                                    value={selectedMonth}
                                                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                                                    className="bg-white border border-indigo-100 rounded-lg px-2 py-1 text-xs font-bold text-indigo-700 outline-none focus:ring-2 ring-indigo-500/20"
                                                >
                                                    {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                                        <option key={m} value={m}>
                                                            {new Date(2024, m - 1).toLocaleString('pt-BR', { month: 'long' })}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                    )}
                                </div>
                                {messages.map((message, idx) => (
                                    <div
                                        key={message.id || idx}
                                        className={`flex animate-in fade-in slide-in-from-bottom-4 duration-500 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                    >
                                        <div className={`max-w-[85%] sm:max-w-[75%] ${message.role === 'user' ? 'order-2' : ''}`}>
                                            <div
                                                className={`rounded-3xl p-5 shadow-sm ${message.role === 'user'
                                                    ? 'bg-indigo-600 text-white shadow-indigo-200'
                                                    : 'bg-white border border-gray-100 text-gray-800'
                                                    }`}
                                            >
                                                <div className={`prose prose-sm max-w-none ${message.role === 'user' ? 'text-white' : 'text-gray-700'}`}>
                                                    <ReactMarkdown
                                                        components={{
                                                            h1: ({ children }) => <h1 className="text-xl font-bold mb-4 mt-2">{children}</h1>,
                                                            h2: ({ children }) => <h2 className="text-lg font-bold mb-3 mt-4">{children}</h2>,
                                                            p: ({ children }) => <p className="mb-4 leading-relaxed">{children}</p>,
                                                            ul: ({ children }) => <ul className="list-disc pl-5 mb-4 space-y-2">{children}</ul>,
                                                            li: ({ children }) => <li className="mb-1">{children}</li>,
                                                            strong: ({ children }) => <strong className="font-bold text-inherit">{children}</strong>,
                                                        }}
                                                    >
                                                        {message.content}
                                                    </ReactMarkdown>
                                                </div>

                                                <div className={`mt-4 pt-3 border-t flex items-center justify-between text-[10px] font-bold uppercase tracking-wider ${message.role === 'user' ? 'border-white/10 text-white/50' : 'border-gray-50 text-gray-400'
                                                    }`}>
                                                    <span>{new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                    {message.tokensUsed && <span>{message.tokensUsed} tokens</span>}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {isAnalyzing && (
                                    <div className="flex justify-start animate-pulse">
                                        <div className="bg-white border border-indigo-100 rounded-3xl px-6 py-4 shadow-sm flex items-center gap-3">
                                            <div className="flex gap-1">
                                                <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"></div>
                                                <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce delay-100"></div>
                                                <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce delay-200"></div>
                                            </div>
                                            <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest">{activePersonality?.name} pensando...</span>
                                        </div>
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </>
                        )}
                    </div>

                    {/* Input */}
                    <div className="p-6 bg-white border-t border-gray-100">
                        <div className="max-w-4xl mx-auto relative group">
                            <textarea
                                ref={inputRef}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        handleSendMessage();
                                    }
                                }}
                                placeholder={`Pergunte ao ${activePersonality?.name}...`}
                                className="w-full bg-gray-50 border-2 border-transparent focus:border-indigo-500/30 focus:bg-white rounded-3xl px-6 py-5 pr-16 text-gray-700 shadow-inner h-20 sm:h-24 transition-all duration-300 outline-none resize-none placeholder-gray-400 font-medium"
                                disabled={isAnalyzing}
                            />
                            <button
                                onClick={handleSendMessage}
                                disabled={!input.trim() || isAnalyzing}
                                className="absolute right-4 bottom-4 p-4 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-200 hover:scale-110 active:scale-95 transition-all disabled:opacity-30 disabled:hover:scale-100 group"
                            >
                                <Send size={20} strokeWidth={2.5} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Modal de Personalidade */}
                {showPersonalitySelector && (
                    <PersonalitySelector
                        selected={selectedPersonality}
                        onSelect={async (id) => {
                            setSelectedPersonality(id);
                            setShowPersonalitySelector(false);

                            // Se estivermos em uma conversa ativa, atualizamos a personalidade no banco
                            if (conversationId) {
                                try {
                                    const { supabase } = await import('@/lib/supabase');
                                    await supabase
                                        .from('ai_conversations')
                                        .update({ personality: id })
                                        .eq('conversation_id', conversationId);

                                    loadConversations(); // Recarrega para atualizar a sidebar
                                } catch (err) {
                                    console.error('Erro ao sincronizar personalidade:', err);
                                }
                            } else {
                                // Se não houver conversa ativa, apenas inicia uma nova com essa persona
                                startNewConversation(id);
                            }
                        }}
                        onClose={() => setShowPersonalitySelector(false)}
                    />
                )}
            </div>
        </div>
    );
}
