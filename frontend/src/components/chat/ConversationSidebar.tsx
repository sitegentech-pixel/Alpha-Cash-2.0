import React from 'react';
import { Plus, History, MessageSquare, Moon, Sun, Settings } from 'lucide-react';

interface Conversation {
    conversation_id: string;
    title: string;
    personality: string;
    last_message_at: string;
    is_active: boolean;
}

interface ConversationSidebarProps {
    isOpen: boolean;
    conversations: Conversation[];
    activeConversationId: string | null;
    onSelectConversation: (id: string) => void;
    onNewConversation: () => void;
    isDarkMode?: boolean;
    onToggleTheme?: () => void;
    onSettingsClick?: () => void;
}

export function ConversationSidebar({
    isOpen,
    conversations,
    activeConversationId,
    onSelectConversation,
    onNewConversation,
    isDarkMode = false,
    onToggleTheme,
    onSettingsClick
}: ConversationSidebarProps) {
    if (!isOpen) return null;

    // Helper formatting function to group
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const groupedConversations = conversations.reduce((acc, conv) => {
        const date = new Date(conv.last_message_at);
        date.setHours(0, 0, 0, 0);

        let group = 'HISTÓRICO';
        if (date.getTime() === today.getTime()) {
            group = 'HOJE';
        } else if (date.getTime() === yesterday.getTime()) {
            group = 'ONTEM';
        }

        if (!acc[group]) acc[group] = [];
        acc[group].push(conv);
        return acc;
    }, {} as Record<string, Conversation[]>);

    const groupOrder = ['HOJE', 'ONTEM', 'HISTÓRICO'];

    return (
        <div className="w-72 bg-[#F8F7FF] border-r border-[#E5E0FF] flex flex-col h-full shrink-0">
            {/* Header */}
            <div className="p-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shrink-0 shadow-sm border border-indigo-100">
                        <History size={16} className="text-[#6B4EFF]" />
                    </div>
                    <h3 className="font-extrabold text-[#6B4EFF] text-[15px] tracking-wide">
                        Conversas
                    </h3>
                </div>
                <button
                    onClick={onNewConversation}
                    className="w-8 h-8 flex items-center justify-center hover:bg-white hover:text-indigo-600 rounded-full text-indigo-400 transition-colors bg-white shadow-sm border border-indigo-100"
                    title="Nova Conversa"
                >
                    <Plus size={18} strokeWidth={2.5} />
                </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-4 pb-4 scrollbar-thin scrollbar-thumb-indigo-200">
                {groupOrder.map((group) => {
                    if (!groupedConversations[group]?.length) return null;
                    return (
                        <div key={group} className="mt-6 first:mt-2">
                            <h4 className="text-[11px] font-bold text-gray-400 tracking-widest uppercase mb-3 px-2">
                                {group}
                            </h4>
                            <div className="space-y-1">
                                {groupedConversations[group].map((conv) => (
                                    <button
                                        key={conv.conversation_id}
                                        onClick={() => onSelectConversation(conv.conversation_id)}
                                        className={`w-full text-left p-3 rounded-2xl flex items-center gap-3 transition-colors group ${activeConversationId === conv.conversation_id
                                                ? 'bg-[#Ece8ff] text-[#6B4EFF] font-semibold'
                                                : 'text-gray-600 hover:bg-white hover:text-gray-900'
                                            }`}
                                    >
                                        <MessageSquare
                                            size={16}
                                            className={
                                                activeConversationId === conv.conversation_id
                                                    ? 'text-[#6B4EFF]'
                                                    : 'text-gray-400 group-hover:text-gray-500'
                                            }
                                        />
                                        <span className="flex-1 min-w-0 truncate text-[14px]">
                                            {conv.title || 'Nova Conversa'}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-[#E5E0FF] space-y-2 bg-white/50">
                <button
                    onClick={onToggleTheme}
                    className="flex items-center gap-3 w-full p-2.5 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-white transition-colors text-sm font-medium"
                >
                    {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
                    Alternar Tema
                </button>
                <button
                    onClick={onSettingsClick}
                    className="flex items-center gap-3 w-full p-2.5 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-white transition-colors text-sm font-medium"
                >
                    <Settings size={18} />
                    Configurações
                </button>
            </div>
        </div>
    );
}
