import React, { useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { ChevronLeft, Settings, X, Paperclip, Mic, Send, Zap, Loader2 } from 'lucide-react';
import { Personality, AI_PERSONALITIES } from '@/lib/ai-personalities';
import { PeriodSelector } from './PeriodSelector';

export interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
    personality?: string;
    tokensUsed?: number;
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
    scope: 'month' | 'year' | 'all';
    onScopeChange: (scope: 'month' | 'year' | 'all') => void;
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

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isAnalyzing]);

    return (
        <div className="flex-1 flex flex-col h-full bg-[#fcfcff] relative">
            {/* Header */}
            <header className="px-6 py-4 flex items-center justify-between bg-white border-b border-gray-100 z-10 shrink-0">
                <div className="flex items-center gap-4">
                    <button
                        onClick={onToggleSidebar}
                        className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition-colors md:hidden"
                    >
                        <ChevronLeft size={24} />
                    </button>

                    <div
                        className="flex items-center gap-3 cursor-pointer group hover:bg-gray-50 p-2 -ml-2 rounded-2xl transition-all"
                        onClick={onOpenPersonalitySelector}
                    >
                        <div
                            className="w-12 h-12 rounded-[14px] flex items-center justify-center text-2xl shadow-sm transition-transform group-hover:scale-105"
                            style={{ backgroundColor: `${personality.color}15`, color: personality.color }}
                        >
                            {personality.icon}
                        </div>
                        <div>
                            <div className="flex items-center gap-1.5">
                                <h2 className="font-extrabold text-[15px] text-gray-900 leading-none">
                                    {personality.name}
                                </h2>
                                <Settings size={14} className="text-gray-300 group-hover:text-[#6B4EFF] transition-colors" />
                            </div>
                            <p className="text-[10px] text-[#6B4EFF] font-bold uppercase tracking-widest mt-1">
                                Alpha Advisor Mode
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {changingPersonality && (
                        <div className="flex items-center gap-2 text-sm text-amber-600 font-semibold mr-2 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100">
                            <Loader2 className="animate-spin" size={16} />
                            <span className="hidden sm:inline">Alterando personalidade...</span>
                        </div>
                    )}
                    <button
                        onClick={onEndConversation}
                        className="hidden sm:flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-gray-400 hover:text-gray-600 rounded-xl text-sm font-semibold transition-all border border-transparent hover:border-gray-200"
                    >
                        Finalizar Conversa
                    </button>
                    <button
                        onClick={onCloseChat}
                        className="p-2.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-all"
                    >
                        <X size={20} strokeWidth={2.5} />
                    </button>
                </div>
            </header>

            {/* Foco da Análise Banner */}
            <div className="bg-white px-6 py-4 border-b border-gray-50 flex items-center shrink-0 overflow-x-auto no-scrollbar gap-4 justify-between">
                <PeriodSelector
                    selectedYear={selectedYear}
                    selectedMonth={selectedMonth}
                    onYearChange={onYearChange}
                    onMonthChange={onMonthChange}
                    onScopeChange={onScopeChange}
                    scope={scope}
                />
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-gray-200">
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
                                    ? 'bg-[#6B4EFF] text-white rounded-br-sm'
                                    : 'bg-white border border-gray-100 text-gray-800 rounded-bl-sm'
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
                                <div className="w-2 h-2 bg-[#6B4EFF]/40 rounded-full animate-bounce"></div>
                                <div className="w-2 h-2 bg-[#6B4EFF]/60 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }}></div>
                                <div className="w-2 h-2 bg-[#6B4EFF]/40 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></div>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Footer / Input */}
            <div className="p-4 bg-transparent shrink-0">
                <div className="max-w-4xl mx-auto">
                    <div className="bg-white border border-gray-200 rounded-[28px] p-2 flex items-end shadow-sm focus-within:ring-2 focus-within:ring-[#6B4EFF]/20 focus-within:border-[#6B4EFF]/40 transition-all">
                        <button className="p-3 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-full transition-colors shrink-0">
                            <Paperclip size={20} />
                        </button>

                        <textarea
                            value={input}
                            onChange={(e) => onInputChange(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    onSendMessage();
                                }
                            }}
                            placeholder={`Pergunte ao ${personality.name}...`}
                            className="flex-1 max-h-32 min-h-[44px] bg-transparent border-none outline-none resize-none pt-3 pb-3 px-2 text-[15px] text-gray-800 placeholder-gray-400"
                            disabled={isAnalyzing}
                            rows={1}
                        />

                        <div className="flex items-center gap-1 shrink-0 px-1">
                            {!input.trim() ? (
                                <button className="p-3 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-full transition-colors">
                                    <Mic size={20} />
                                </button>
                            ) : (
                                <button
                                    onClick={onSendMessage}
                                    disabled={isAnalyzing}
                                    className="p-3 bg-[#6B4EFF] text-white rounded-full shadow-md hover:bg-[#5A3EE0] hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100"
                                >
                                    <Send size={18} strokeWidth={2.5} className="mr-0.5 mt-0.5" />
                                </button>
                            )}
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
    );
}
