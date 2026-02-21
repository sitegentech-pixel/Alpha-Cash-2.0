'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AI_PERSONALITIES } from '@/lib/ai-personalities';
import { ConversationSidebar } from './ConversationSidebar';
import { ChatInterface, Message } from './ChatInterface';
import { PersonalitySelector } from './PersonalitySelector';
import { toast } from 'sonner';

interface Conversation {
    conversation_id: string;
    title: string;
    personality: string;
    last_message_at: string;
    is_active: boolean;
}

interface ChatPageProps {
    isOpen: boolean;
    onClose: () => void;
}

export function ChatPage({ isOpen, onClose }: ChatPageProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const [selectedPersonalityId, setSelectedPersonalityId] = useState<string>('professor');
    const [showPersonalitySelector, setShowPersonalitySelector] = useState(false);
    const [changingPersonality, setChangingPersonality] = useState(false);

    const [conversationId, setConversationId] = useState<string | null>(null);
    const [conversations, setConversations] = useState<Conversation[]>([]);

    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    // Foco analysis state
    const [scope, setScope] = useState<'month' | 'year' | 'all'>('all');
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [selectedMonth, setSelectedMonth] = useState<string | null>(String(new Date().getMonth() + 1).padStart(2, '0'));

    const activePersonality = AI_PERSONALITIES[selectedPersonalityId] || AI_PERSONALITIES['professor'];

    const fetchConversations = useCallback(async () => {
        try {
            const res = await fetch('/api/ai/conversations');
            const data = await res.json();
            setConversations(data.conversations || []);
        } catch (err) {
            console.error('Error fetching conversations:', err);
        }
    }, []);

    const startNewConversation = useCallback(async (customPersonalityId?: string) => {
        setIsAnalyzing(true);
        try {
            const pid = customPersonalityId || selectedPersonalityId;
            const res = await fetch('/api/ai/conversations/new', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ personality: pid })
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(errData?.details || errData?.error || 'Falha ao criar conversa');
            }
            const data = await res.json();

            if (!data.conversationId) throw new Error('No conversation ID returned');

            setConversationId(data.conversationId);
            setSelectedPersonalityId(data.personality);
            setMessages([{
                id: 'greeting',
                role: 'assistant',
                content: data.greeting,
                timestamp: new Date().toISOString(),
                personality: data.personality
            }]);
            setInput('');
            fetchConversations();

            // In mobile views, optionally auto-close sidebar when new chat connects
            if (window.innerWidth < 768) {
                setIsSidebarOpen(false);
            }
        } catch (err: any) {
            console.error('Error starting conversation:', err);
            toast.error(`Erro ao criar conversa: ${err.message}`);
        } finally {
            setIsAnalyzing(false);
        }
    }, [selectedPersonalityId, fetchConversations]);

    const loadConversationHistory = useCallback(async (id: string) => {
        setConversationId(id);
        setIsAnalyzing(true);
        setMessages([]); // Clear current visually quickly while loading
        setInput('');    // Zera o cache de input ao trocar
        try {
            const res = await fetch(`/api/ai/conversations/latest?id=${id}`);
            const data = await res.json();
            if (data.messages) {
                setMessages(data.messages);
                setSelectedPersonalityId(data.personality || 'professor');
            }
            if (window.innerWidth < 768) {
                setIsSidebarOpen(false);
            }
        } catch (err) {
            console.error('Error loading history:', err);
        } finally {
            setIsAnalyzing(false);
        }
    }, []);

    const handleSendMessage = async () => {
        const msg = input.trim();
        if (!msg || isAnalyzing || !conversationId) return;

        const userMsg: Message = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: msg,
            timestamp: new Date().toISOString()
        };

        setMessages((prev) => [...prev, userMsg]);
        setInput('');
        setIsAnalyzing(true);

        try {
            const res = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: msg,
                    conversationId,
                    personality: selectedPersonalityId,
                    scope,
                    month: selectedMonth,
                    year: selectedYear
                })
            });

            if (!res.ok) throw new Error('Falha na resposta da IA');

            const data = await res.json();

            const aiMsg: Message = {
                id: `ai-${Date.now()}`,
                role: 'assistant',
                content: data.response,
                timestamp: new Date().toISOString(),
                personality: selectedPersonalityId,
                tokensUsed: data.tokensUsed
            };

            setMessages((prev) => [...prev, aiMsg]);
            fetchConversations(); // Update titles
        } catch (error: any) {
            setMessages((prev) => [...prev, {
                id: `error-${Date.now()}`,
                role: 'assistant',
                content: '❌ Desculpe, ocorreu um erro ao se comunicar com o servidor. Tente novamente.',
                timestamp: new Date().toISOString()
            }]);
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleEndConversation = async () => {
        if (!conversationId) return;
        if (!confirm('Deseja finalizar esta conversa permanentemente?')) return;

        try {
            await fetch(`/api/ai/conversations/${conversationId}/end`, { method: 'POST' });
            setMessages([]);
            setConversationId(null);
            startNewConversation();
        } catch (err) {
            console.error('Error ending conversation:', err);
        }
    };

    const handleChangePersonality = async (newId: string) => {
        try {
            setChangingPersonality(true);

            // Se tem conversa ativa, finalizar e criar nova
            if (conversationId) {
                await fetch(`/api/ai/conversations/${conversationId}/end`, {
                    method: 'POST'
                });
            }

            // Criar nova conversa com nova personalidade
            const response = await fetch('/api/ai/conversations/new', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ personality: newId })
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => null);
                throw new Error(errData?.details || errData?.error || 'Falha ao alterar personalidade');
            }

            const data = await response.json();

            setSelectedPersonalityId(newId);
            setConversationId(data.conversationId);

            // Reset local messages to show only the new greeting
            setMessages([{
                id: 'greeting-new',
                role: 'assistant',
                content: data.greeting,
                timestamp: new Date().toISOString(),
                personality: newId
            }]);

            toast.success(`Personalidade alterada para ${AI_PERSONALITIES[newId]?.name || newId}!`);

            await fetchConversations();
            setShowPersonalitySelector(false);
        } catch (error) {
            console.error('Error changing personality:', error);
            toast.error('Erro ao alterar personalidade');
        } finally {
            setChangingPersonality(false);
            setShowPersonalitySelector(false);
        }
    };

    // Initialization logic
    useEffect(() => {
        if (isOpen) {
            fetchConversations();

            const initChat = async () => {
                const res = await fetch('/api/ai/conversations/latest');
                const data = await res.json();
                if (data.conversationId) {
                    setConversationId(data.conversationId);
                    setMessages(data.messages || []);
                    setSelectedPersonalityId(data.personality || 'professor');
                } else {
                    startNewConversation();
                }
            };
            initChat();
        }
    }, [isOpen, startNewConversation, fetchConversations]);

    // Cleanup states on close to prevent ghost states issues over time
    // Optionally handled by unmounting from parent based on \`isOpen\` instead.
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-white z-[60] flex flex-col md:flex-row animate-in fade-in duration-300 overflow-hidden text-gray-900">
            {/* Sidebar */}
            <div className={`${isSidebarOpen ? 'flex' : 'hidden md:flex'} md:relative md:w-auto h-full z-20`}>
                <ConversationSidebar
                    isOpen={true} // Always open internally if wrapper is flexible
                    conversations={conversations}
                    activeConversationId={conversationId}
                    onSelectConversation={loadConversationHistory}
                    onNewConversation={() => startNewConversation()}
                />
            </div>

            {/* Main Area */}
            <div className={`flex-1 h-full ${!isSidebarOpen && 'hidden md:flex'} `}>
                <ChatInterface
                    personality={activePersonality}
                    messages={messages}
                    input={input}
                    isAnalyzing={isAnalyzing}
                    onInputChange={setInput}
                    onSendMessage={handleSendMessage}
                    onOpenPersonalitySelector={() => setShowPersonalitySelector(true)}
                    onCloseChat={onClose}
                    onEndConversation={handleEndConversation}
                    onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
                    scope={scope}
                    onScopeChange={setScope}
                    selectedYear={selectedYear}
                    selectedMonth={selectedMonth}
                    onYearChange={setSelectedYear}
                    onMonthChange={setSelectedMonth}
                    changingPersonality={changingPersonality}
                />
            </div>

            {/* Modals */}
            {showPersonalitySelector && (
                <PersonalitySelector
                    selected={selectedPersonalityId}
                    onSelect={handleChangePersonality}
                    onClose={() => setShowPersonalitySelector(false)}
                />
            )}
        </div>
    );
}
