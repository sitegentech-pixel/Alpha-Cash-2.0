'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AI_PERSONALITIES } from '@/lib/ai-personalities';
import { ConversationSidebar } from './ConversationSidebar';
import { ChatInterface, Message } from './ChatInterface';
import { ChatSettingsModal, ChatConfig } from './ChatSettingsModal';
import { toast } from 'sonner';

interface Conversation {
    conversation_id: string;
    title: string;
    personality: string;
    last_message_at: string;
    is_active: boolean;
    is_pinned: boolean;
}

interface ChatPageProps {
    isOpen: boolean;
    onClose: () => void;
    onProfileDeepDiveClick?: () => void;
}

export function ChatPage({ isOpen, onClose, onProfileDeepDiveClick }: ChatPageProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const [selectedPersonalityId, setSelectedPersonalityId] = useState<string>('pure');
    const [showPersonalitySelector, setShowPersonalitySelector] = useState(false);
    const [changingPersonality, setChangingPersonality] = useState(false);

    // Configurations
    const [chatConfig, setChatConfig] = useState<ChatConfig | null>(null);
    const [showChatSettings, setShowChatSettings] = useState(false);

    const hasInitialized = useRef(false);

    const [conversationId, setConversationId] = useState<string | null>(null);
    const [conversations, setConversations] = useState<Conversation[]>([]);

    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    // Foco analysis state
    const [scope, setScope] = useState<'month' | 'year' | 'all' | 'auto'>('auto');
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [selectedMonth, setSelectedMonth] = useState<string | null>(String(new Date().getMonth() + 1).padStart(2, '0'));

    const activePersonality = AI_PERSONALITIES[selectedPersonalityId] || AI_PERSONALITIES['pure'];

    const fetchConversations = useCallback(async () => {
        try {
            const res = await fetch('/api/ai/conversations');
            const data = await res.json();
            setConversations(data.conversations || []);
        } catch (err) {
            console.error('Error fetching conversations:', err);
        }
    }, []);

    const fetchChatConfig = useCallback(async () => {
        try {
            const res = await fetch('/api/ai/chat/config');
            if (res.ok) {
                const data = await res.json();
                setChatConfig(data);
                setSelectedPersonalityId(data.personality);
            }
        } catch (err) {
            console.error('Error fetching chat config:', err);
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
                // When loading history, the conversation might have its own personality,
                // but let's stick to the user's config as the main personality 
                // unless we want conversation-specific personalities.
                // The backend API handles the fallback to user's config if needed anyway.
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
                tokensUsed: data.tokensUsed,
                needsContext: data.needsContext,
                contextType: data.contextType,
                contextData: data.contextData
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

    const handleDeleteConversation = async (id: string) => {
        if (!confirm('Deseja excluir esta conversa permanentemente?')) return;

        try {
            const res = await fetch(`/api/ai/conversations/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('Falha ao excluir');

            if (conversationId === id) {
                setConversationId(null);
                setMessages([]);
                startNewConversation();
            }
            fetchConversations();
            toast.success('Conversa excluída');
        } catch (err) {
            console.error('Error deleting conversation:', err);
            toast.error('Erro ao excluir conversa');
        }
    };

    const handleBatchDelete = async (ids: string[]) => {
        try {
            const res = await fetch('/api/ai/conversations/batch', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids })
            });

            if (!res.ok) throw new Error('Falha ao excluir selecionados');

            if (conversationId && ids.includes(conversationId)) {
                setConversationId(null);
                setMessages([]);
                startNewConversation();
            }

            fetchConversations();
            toast.success(`${ids.length} conversas excluídas`);
        } catch (err) {
            console.error('Error batch deleting:', err);
            toast.error('Erro ao excluir conversas');
        }
    };

    const handleTogglePin = async (id: string, isPinned: boolean) => {
        try {
            const res = await fetch(`/api/ai/conversations/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_pinned: isPinned })
            });
            if (!res.ok) throw new Error('Falha ao fixar');

            fetchConversations();
            toast.success(isPinned ? 'Conversa fixada' : 'Conversa desafixada');
        } catch (err) {
            console.error('Error pinning conversation:', err);
            toast.error('Erro ao alterar fixação');
        }
    };

    const handleChangePersonality = async (newId: string) => {
        try {
            setChangingPersonality(true);

            // Verificar se houve interação do usuário
            const hasUserInteraction = messages.some(m => m.role === 'user');

            if (conversationId && !hasUserInteraction) {
                // Se NÃO tem conversa ativa com usuário, apenas trocar personalidade da atual
                const res = await fetch(`/api/ai/conversations/${conversationId}/personality`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ personality: newId })
                });

                if (!res.ok) throw new Error('Falha ao atualizar personalidade');

                const data = await res.json();
                setSelectedPersonalityId(newId);

                // Atualizar saudação localmente
                setMessages([{
                    id: 'greeting-updated',
                    role: 'assistant',
                    content: data.greeting,
                    timestamp: new Date().toISOString(),
                    personality: newId
                }]);

                toast.success(`Personalidade alterada para ${AI_PERSONALITIES[newId]?.name || newId}!`);
                fetchConversations();
            } else {
                // Se TEM histórico ou não tem conversa, criar nova
                if (conversationId) {
                    await fetch(`/api/ai/conversations/${conversationId}/end`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({})
                    });
                }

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

                setMessages([{
                    id: 'greeting-new',
                    role: 'assistant',
                    content: data.greeting,
                    timestamp: new Date().toISOString(),
                    personality: newId
                }]);

                toast.success(`Nova conversa iniciada com ${AI_PERSONALITIES[newId]?.name || newId}!`);
                fetchConversations();
            }

            setShowPersonalitySelector(false);
        } catch (error) {
            console.error('Error changing personality:', error);
            toast.error('Erro ao alterar personalidade');
        } finally {
            setChangingPersonality(false);
            setShowPersonalitySelector(false);
        }
    };

    const handleSaveChatSettings = async (newConfig: ChatConfig) => {
        try {
            const res = await fetch('/api/ai/chat/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newConfig)
            });

            if (!res.ok) throw new Error('Falha ao salvar configurações');

            setChatConfig(newConfig);
            toast.success('Configurações da IA salvas com sucesso!');

            // Se mudou a personalidade, podemos trocar no chat
            if (newConfig.personality !== selectedPersonalityId) {
                await handleChangePersonality(newConfig.personality);
            }
        } catch (error) {
            console.error('Error saving config:', error);
            toast.error('Erro ao salvar as configurações.');
        }
    };

    // Initialization logic
    useEffect(() => {
        if (!isOpen) {
            hasInitialized.current = false;
            return;
        }

        if (isOpen && !hasInitialized.current) {
            hasInitialized.current = true;
            fetchConversations();
            fetchChatConfig();

            const initChat = async () => {
                const res = await fetch('/api/ai/conversations/latest');
                const data = await res.json();
                if (data.conversationId) {
                    setConversationId(data.conversationId);
                    setMessages(data.messages || []);
                    // We don't override the global personality with the conversation one here
                    // because the modal controls the global one.
                } else {
                    startNewConversation();
                }
            };
            initChat();
        }
    }, [isOpen, startNewConversation, fetchConversations, fetchChatConfig]);

    // Cleanup states on close to prevent ghost states issues over time
    // Optionally handled by unmounting from parent based on \`isOpen\` instead.
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-white z-[60] flex flex-col md:flex-row animate-in fade-in duration-300 overflow-hidden text-gray-900">
            {/* Sidebar */}
            <div id="chat-sidebar" className={`${isSidebarOpen ? 'flex w-full md:w-auto' : 'hidden md:flex md:w-auto'} md:relative h-full z-20 shrink-0`}>
                <ConversationSidebar
                    isOpen={true} // Always open internally if wrapper is flexible
                    conversations={conversations}
                    activeConversationId={conversationId}
                    onSelectConversation={loadConversationHistory}
                    onNewConversation={() => startNewConversation()}
                    onDeleteConversation={handleDeleteConversation}
                    onBatchDelete={handleBatchDelete}
                    onTogglePin={handleTogglePin}
                    onProfileDeepDiveClick={onProfileDeepDiveClick}
                />
            </div>

            {/* Main Area */}
            <div className={`flex-1 h-full min-w-0 ${isSidebarOpen ? 'hidden md:flex' : 'flex'}`}>
                <ChatInterface
                    personality={activePersonality}
                    messages={messages}
                    input={input}
                    isAnalyzing={isAnalyzing}
                    onInputChange={setInput}
                    onSendMessage={handleSendMessage}
                    onOpenPersonalitySelector={() => setShowChatSettings(true)}
                    onCloseChat={onClose}
                    onEndConversation={handleEndConversation}
                    onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
                    scope={scope as 'month' | 'year' | 'all' | 'auto'}
                    onScopeChange={(newScope) => setScope(newScope as any)}
                    selectedYear={selectedYear}
                    selectedMonth={selectedMonth}
                    onYearChange={setSelectedYear}
                    onMonthChange={setSelectedMonth}
                    changingPersonality={changingPersonality}
                />
            </div>

            {/* Modals */}
            {showChatSettings && (
                <ChatSettingsModal
                    isOpen={showChatSettings}
                    currentConfig={chatConfig}
                    onClose={() => setShowChatSettings(false)}
                    onSave={handleSaveChatSettings}
                />
            )}

        </div>
    );
}
