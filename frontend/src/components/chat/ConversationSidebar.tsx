import React from 'react';
import { Plus, History, MessageSquare, Sparkles, Pin, Trash2, PinOff, CheckCircle2, Circle } from 'lucide-react';

interface Conversation {
    conversation_id: string;
    title: string;
    personality: string;
    last_message_at: string;
    is_active: boolean;
    is_pinned: boolean;
}

interface ConversationSidebarProps {
    isOpen: boolean;
    conversations: Conversation[];
    activeConversationId: string | null;
    onSelectConversation: (id: string) => void;
    onNewConversation: () => void;
    onDeleteConversation?: (id: string) => void;
    onBatchDelete?: (ids: string[]) => void;
    onTogglePin?: (id: string, isPinned: boolean) => void;
    onProfileDeepDiveClick?: () => void;
}

export function ConversationSidebar({
    isOpen,
    conversations,
    activeConversationId,
    onSelectConversation,
    onNewConversation,
    onDeleteConversation,
    onBatchDelete,
    onTogglePin,
    onProfileDeepDiveClick
}: ConversationSidebarProps) {
    const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
    const [isSelectionMode, setIsSelectionMode] = React.useState(false);

    if (!isOpen) return null;

    const toggleSelection = (id: string) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const handleBatchDelete = () => {
        if (selectedIds.length === 0) return;
        if (confirm(`Excluir ${selectedIds.length} conversas selecionadas?`)) {
            onBatchDelete?.(selectedIds);
            setSelectedIds([]);
            setIsSelectionMode(false);
        }
    };

    // Helper formatting function to group
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const groupedConversations = conversations.reduce((acc, conv) => {
        if (conv.is_pinned) {
            if (!acc['FIXADOS']) acc['FIXADOS'] = [];
            acc['FIXADOS'].push(conv);
            return acc;
        }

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

    const groupOrder = ['FIXADOS', 'HOJE', 'ONTEM', 'HISTÓRICO'];

    return (
        <div className="w-72 bg-white border-r border-gray-100 flex flex-col h-full shrink-0">
            {/* Header */}
            <div className="p-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#8B5CF6]/10 flex items-center justify-center shrink-0">
                        <History size={16} className="text-[#8B5CF6]" />
                    </div>
                    <h3 className="font-extrabold text-gray-900 text-[15px] tracking-wide">
                        Histórico
                    </h3>
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => {
                            setIsSelectionMode(!isSelectionMode);
                            setSelectedIds([]);
                        }}
                        className={`p-1.5 rounded-lg transition-colors ${isSelectionMode ? 'bg-[#8B5CF6] text-white' : 'text-gray-400 hover:bg-gray-50 hover:text-[#8B5CF6]'}`}
                        title="Selecionar várias"
                    >
                        <CheckCircle2 size={18} />
                    </button>
                    <button
                        onClick={onNewConversation}
                        className="w-8 h-8 flex items-center justify-center hover:bg-[#8B5CF6]/10 hover:text-[#8B5CF6] rounded-full text-gray-400 transition-colors bg-white shadow-sm border border-gray-100"
                        title="Nova Conversa"
                    >
                        <Plus size={18} strokeWidth={2.5} />
                    </button>
                </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-4 pb-4 scrollbar-thin scrollbar-thumb-gray-200">
                {groupOrder.map((group) => {
                    if (!groupedConversations[group]?.length) return null;
                    return (
                        <div key={group} className="mt-6 first:mt-2">
                            <h4 className="text-[11px] font-bold text-gray-400 tracking-widest uppercase mb-3 px-2">
                                {group}
                            </h4>
                            <div className="space-y-1">
                                {groupedConversations[group].map((conv) => (
                                    <div
                                        key={conv.conversation_id}
                                        className={`w-full group/item relative p-3 rounded-2xl flex items-center gap-3 transition-colors ${activeConversationId === conv.conversation_id
                                            ? 'bg-[#8B5CF6]/10 text-[#8B5CF6] font-semibold'
                                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                            }`}
                                    >
                                        <button
                                            onClick={() => isSelectionMode ? toggleSelection(conv.conversation_id) : onSelectConversation(conv.conversation_id)}
                                            className="flex-1 flex items-center gap-3 min-w-0"
                                        >
                                                {isSelectionMode ? (
                                                    selectedIds.includes(conv.conversation_id)
                                                        ? <CheckCircle2 size={18} className="text-[#8B5CF6]" />
                                                        : <Circle size={18} className="text-gray-300" />
                                                ) : (
                                                    <MessageSquare
                                                        size={16}
                                                        className={
                                                            activeConversationId === conv.conversation_id
                                                                ? 'text-[#8B5CF6]'
                                                                : 'text-gray-400 group-hover:text-gray-500'
                                                        }
                                                    />
                                                )}
                                                <span className="flex-1 min-w-0 truncate text-[14px]">
                                                    {conv.title || 'Nova Conversa'}
                                                </span>
                                            </button>

                                        {!isSelectionMode && (
                                            <div className="hidden group-hover/item:flex items-center gap-1">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onTogglePin?.(conv.conversation_id, !conv.is_pinned);
                                                    }}
                                                    className="p-1 hover:bg-indigo-100 rounded-lg text-indigo-400 hover:text-indigo-600 transition-all"
                                                    title={conv.is_pinned ? "Desafixar" : "Fixar"}
                                                >
                                                    {conv.is_pinned ? <PinOff size={14} /> : <Pin size={14} />}
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onDeleteConversation?.(conv.conversation_id);
                                                    }}
                                                    className="p-1 hover:bg-red-50 rounded-lg text-gray-300 hover:text-red-500 transition-all"
                                                    title="Excluir"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        )}

                                        {conv.is_pinned && !activeConversationId?.includes(conv.conversation_id) && (
                                            <Pin size={12} className="text-indigo-400 absolute right-2 top-2 opacity-50 group-hover/item:hidden" />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-100 space-y-2 bg-white">
                {isSelectionMode ? (
                    <button
                        onClick={handleBatchDelete}
                        disabled={selectedIds.length === 0}
                        className="flex items-center justify-center gap-3 w-full p-2.5 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm font-bold shadow-sm"
                    >
                        <Trash2 size={18} />
                        Excluir Selecionados ({selectedIds.length})
                    </button>
                ) : (
                    <button
                        id="chat-deep-dive"
                        onClick={onProfileDeepDiveClick}
                        className="flex items-center gap-3 w-full p-2.5 rounded-xl text-gray-500 hover:text-[#8B5CF6] hover:bg-[#8B5CF6]/10 transition-all text-sm font-bold"
                    >
                        <div className="w-8 h-8 rounded-full bg-[#8B5CF6]/10 text-[#8B5CF6] flex items-center justify-center">
                            <Sparkles size={16} />
                        </div>
                        Refinar Perfil
                    </button>
                )}
            </div>
        </div>
    );
}
