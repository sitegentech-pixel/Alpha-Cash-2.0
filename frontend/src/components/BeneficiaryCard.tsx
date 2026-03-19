'use client';

import React, { useState } from 'react';
import {
    User, Building2, Landmark, HelpCircle, Star,
    Check, X, ChevronDown, TrendingUp, Pencil, ExternalLink,
} from 'lucide-react';

interface Beneficiary {
    id: string;
    name: string;
    display_name?: string;
    type: string;
    default_category: string;
    total_transactions: number;
    total_amount: number;
    first_transaction_date: string;
    last_transaction_date: string;
    is_favorite: boolean;
}

interface Category {
    id: string;
    name: string;
    icon: string;
    color: string;
}

interface BeneficiaryCardProps {
    beneficiary: Beneficiary;
    viewMode: 'grid' | 'list';
    categories: Category[];
    onCategoryChange: (id: string, category: string, forceUpdate?: boolean) => void;
    onDescriptionChange?: (id: string, name: string) => void;
    onFavoriteToggle: (id: string) => void;
    onTypeChange: (id: string, type: string) => void;
    onSelect: () => void;
}

const typeIconMap = {
    person: { label: 'Pessoa', color: 'text-[#10B981] bg-[#D1FAE5]' },
    business: { label: 'Empresa', color: 'text-[#8B5CF6] bg-[#EDE9FE]' },
    bank: { label: 'Banco', color: 'text-[#10B981] bg-[#D1FAE5]' },
    government: { label: 'Governo', color: 'text-[#10B981] bg-[#D1FAE5]' },
    unknown: { label: 'Não classificado', color: 'text-gray-400 bg-gray-50' },
};

function formatCurrency(value: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

export function BeneficiaryCard({
    beneficiary,
    viewMode,
    categories,
    onCategoryChange,
    onDescriptionChange,
    onFavoriteToggle,
    onTypeChange,
    onSelect,
}: BeneficiaryCardProps) {
    const [editing, setEditing] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState(beneficiary.default_category);
    const [forceUpdate, setForceUpdate] = useState(false);
    const [showDropdown, setShowDropdown] = useState(false);

    // New Editing States
    const [editingStatus, setEditingStatus] = useState(false);
    const [tempStatus, setTempStatus] = useState(beneficiary.type);

    const [editingName, setEditingName] = useState(false);
    const [tempName, setTempName] = useState(beneficiary.display_name || beneficiary.name);

    const typeInfo = (typeIconMap as any)[beneficiary.type.toLowerCase()] || typeIconMap.unknown;
    const initial = (beneficiary.display_name || beneficiary.name || '?').charAt(0).toUpperCase();

    const handleSaveCategory = () => {
        if (selectedCategory !== beneficiary.default_category || forceUpdate) {
            onCategoryChange(beneficiary.id, selectedCategory, forceUpdate);
        }
        setEditing(false);
        setForceUpdate(false);
    };

    const handleCancelEdit = () => {
        setSelectedCategory(beneficiary.default_category);
        setEditing(false);
        setForceUpdate(false);
    };

    const handleSaveStatus = () => {
        const trimmedStatus = tempStatus.trim() || 'unknown';
        if (trimmedStatus !== beneficiary.type) {
            onTypeChange(beneficiary.id, trimmedStatus);
        }
        setEditingStatus(false);
    };

    const handleSaveName = async () => {
        const trimmedName = tempName.trim();
        if (trimmedName && trimmedName !== (beneficiary.display_name || beneficiary.name)) {
            if (onDescriptionChange) {
                onDescriptionChange(beneficiary.id, trimmedName);
            }
        }
        setEditingName(false);
    };

    const categoryColor = categories.find(c => c.name === beneficiary.default_category)?.color || '#6b7280';

    const filteredCategories = categories
        .filter(c => !c.name.includes('/'))
        .filter(c => c.name.toLowerCase().includes(selectedCategory.toLowerCase()));

    if (viewMode === 'list') {
        return (
            <div
                className="group bg-white rounded-2xl border border-gray-100 p-3 flex items-center gap-4 hover:shadow-md hover:border-gray-200 transition-all cursor-pointer overflow-hidden"
                onClick={onSelect}
            >
                <div className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-sm font-bold ${typeInfo.color}`}>
                    {initial}
                </div>

                <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-[#1A1A2E]">
                        {beneficiary.display_name || beneficiary.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{typeInfo.label}</span>
                        <span className="text-[10px] text-gray-200">|</span>
                        <span className="text-[10px] font-semibold text-gray-500 truncate">{beneficiary.default_category || 'Outros'}</span>
                    </div>
                </div>

                <div className="hidden md:flex flex-col items-center gap-1 w-24">
                     <span className="text-[10px] font-bold text-gray-400 uppercase">{beneficiary.total_transactions} txs</span>
                </div>

                <div className="w-24 text-right shrink-0">
                    <p className="text-sm font-bold text-[#1A1A2E]">{formatCurrency(beneficiary.total_amount)}</p>
                </div>

                <div className="flex items-center gap-1 px-2 border-l border-gray-50 card-controls">
                    <button
                        onClick={(e) => { e.stopPropagation(); onFavoriteToggle(beneficiary.id); }}
                        className="p-1.5 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                        <Star
                            size={16}
                            className={beneficiary.is_favorite ? 'fill-amber-400 text-amber-400' : 'text-gray-200'}
                        />
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onSelect(); }}
                        className="p-1.5 rounded-lg hover:bg-[#EDE9FE] text-[#8B5CF6] transition-colors"
                    >
                        <ExternalLink size={16} />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            className="group bg-white rounded-[2rem] border border-gray-100 shadow-sm p-6 transition-all hover:shadow-[0_10px_30px_-10px_rgba(0,0,0,0.05)] hover:-translate-y-1 cursor-pointer"
            onClick={(e) => {
                if ((e.target as HTMLElement).closest('.card-controls')) return;
                onSelect();
            }}
        >
            {/* Header: Avatar + Info + Favorite */}
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-4 min-w-0 flex-1 card-controls relative">
                    <div className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center text-lg font-bold shadow-sm transition-transform group-hover:scale-105 ${typeInfo.color}`}>
                        {initial}
                    </div>

                    <div className="min-w-0 flex-1">
                        {editingName ? (
                            <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                <input
                                    autoFocus
                                    type="text"
                                    value={tempName}
                                    onChange={e => setTempName(e.target.value)}
                                    onBlur={handleSaveName}
                                    onKeyDown={e => e.key === 'Enter' && handleSaveName()}
                                    className="w-full text-sm font-bold text-[#1A1A2E] bg-gray-50 border border-[#A78BFA] rounded-xl px-2 py-1 focus:outline-none"
                                />
                            </div>
                        ) : (
                            <div
                                onClick={(e) => { e.stopPropagation(); setEditingName(true); }}
                                className="group/name flex items-center gap-2 cursor-pointer"
                                title={`Original: ${beneficiary.name.toLowerCase()}`}
                            >
                                <h3 className="text-base font-bold text-[#1A1A2E] truncate group-hover/name:text-[#8B5CF6] transition-colors">
                                    {beneficiary.display_name || beneficiary.name}
                                </h3>
                                <Pencil size={12} className="text-gray-300 opacity-0 group-hover/name:opacity-100 transition-opacity" />
                            </div>
                        )}

                        <div className="flex items-center gap-1 mt-0.5 card-controls">
                            {editingStatus ? (
                                <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                    <input
                                        autoFocus
                                        type="text"
                                        value={tempStatus}
                                        onChange={e => setTempStatus(e.target.value)}
                                        onBlur={handleSaveStatus}
                                        onKeyDown={e => e.key === 'Enter' && handleSaveStatus()}
                                        className="text-[9px] font-bold text-[#8B5CF6] bg-[#EDE9FE] border border-[#A78BFA] rounded-full px-2 py-0.5 w-24 focus:outline-none"
                                    />
                                </div>
                            ) : (
                                <div
                                    onClick={(e) => { e.stopPropagation(); setEditingStatus(true); }}
                                    className="flex items-center gap-1.5 cursor-pointer group/status"
                                >
                                    <span className="text-[10px] font-bold text-gray-400 bg-gray-100 rounded-full px-2 py-0.5 uppercase tracking-widest group-hover/status:text-[#8B5CF6] group-hover/status:bg-[#EDE9FE] transition-all">
                                        {typeInfo.label}
                                    </span>
                                    <Pencil size={8} className="text-gray-300 opacity-0 group-hover/status:opacity-100 transition-opacity" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <button
                    onClick={(e) => { e.stopPropagation(); onFavoriteToggle(beneficiary.id); }}
                    className="card-controls p-2 rounded-xl hover:bg-amber-50 transition-all shrink-0 active:scale-90"
                    aria-label="Favoritar"
                >
                    <Star
                        size={18}
                        className={beneficiary.is_favorite
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-gray-200 hover:text-gray-300'
                        }
                    />
                </button>
            </div>

            {/* Category / Actions */}
            <div className="mb-5 card-controls">
                {editing ? (
                    <div className="flex flex-col gap-2 bg-gray-50 p-2 rounded-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                            <div className="relative flex-1">
                                <input
                                    value={selectedCategory}
                                    onChange={e => {
                                        setSelectedCategory(e.target.value);
                                        setShowDropdown(true);
                                    }}
                                    onFocus={() => setShowDropdown(true)}
                                    onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-100 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#A78BFA]"
                                    placeholder="Digite ou escolha..."
                                    autoFocus
                                />
                                {showDropdown && (
                                    <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-gray-100 rounded-xl shadow-xl z-[100] p-1">
                                        {filteredCategories.length > 0 ? (
                                            filteredCategories.map(c => (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        setSelectedCategory(c.name);
                                                        setShowDropdown(false);
                                                    }}
                                                    className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-[#EDE9FE] rounded-lg transition-colors"
                                                >
                                                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                                                    {c.name}
                                                </button>
                                            ))
                                        ) : (
                                            <div className="px-3 py-2 text-[10px] text-gray-400 font-medium italic">
                                                Novo: "{selectedCategory}"
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <button onClick={handleSaveCategory} className="p-2 rounded-xl bg-[#8B5CF6] text-white hover:bg-[#7C3AED] transition-all shadow-sm shadow-[#8B5CF6]/20 active:scale-90">
                                <Check size={14} />
                            </button>
                            <button onClick={handleCancelEdit} className="p-2 rounded-xl bg-white text-gray-400 hover:bg-gray-100 transition-all active:scale-90">
                                <X size={14} />
                            </button>
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer select-none px-1">
                            <input
                                type="checkbox"
                                checked={forceUpdate}
                                onChange={e => setForceUpdate(e.target.checked)}
                                className="w-3.5 h-3.5 rounded border-gray-300 text-[#8B5CF6] focus:ring-[#A78BFA]"
                            />
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tight">
                                Reclassificar histórico
                            </span>
                        </label>
                    </div>
                ) : (
                    <div className="flex items-center justify-between">
                        <button
                            onClick={(e) => { e.stopPropagation(); setEditing(true); }}
                            className="group/cat flex items-center gap-2 px-3 py-1.5 rounded-full transition-all bg-gray-50 border border-gray-50 hover:border-[#A78BFA] hover:bg-white"
                        >
                            <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                                style={{ backgroundColor: categoryColor }}
                            />
                            <span className="text-xs font-bold text-gray-500 group-hover/cat:text-[#8B5CF6] transition-colors">
                                {beneficiary.default_category || 'Outros'}
                            </span>
                            <Pencil size={10} className="text-gray-300 opacity-0 group-hover/cat:opacity-100 transition-opacity" />
                        </button>

                        <button
                            onClick={(e) => { e.stopPropagation(); onSelect(); }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-gray-100 text-[#8B5CF6] text-[10px] font-bold uppercase tracking-widest hover:bg-[#EDE9FE] transition-all shadow-sm hover:shadow-md active:scale-95"
                        >
                            Ver Extrato
                            <ExternalLink size={10} />
                        </button>
                    </div>
                )}
            </div>

            {/* Footer Stats */}
            <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                <div className="flex flex-col">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Total Movimentado</p>
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-gray-50 rounded-lg text-gray-400 transition-colors group-hover:text-[#8B5CF6]">
                            <TrendingUp size={14} />
                        </div>
                        <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">
                            {beneficiary.total_transactions} transações
                        </span>
                    </div>
                </div>
                <span className="text-base font-bold text-[#1A1A2E]">
                    {formatCurrency(beneficiary.total_amount)}
                </span>
            </div>
        </div>
    );
}
