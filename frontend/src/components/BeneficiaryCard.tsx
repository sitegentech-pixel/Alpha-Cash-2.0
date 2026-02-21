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
    categories: Category[];
    onCategoryChange: (id: string, category: string, forceUpdate?: boolean) => void;
    onDescriptionChange?: (id: string, name: string) => void;
    onFavoriteToggle: (id: string) => void;
    onTypeChange: (id: string, type: string) => void;
    onSelect: () => void;
}

const typeIconMap = {
    person: { icon: User, label: 'Pessoa', color: 'text-blue-500 bg-blue-50' },
    business: { icon: Building2, label: 'Empresa', color: 'text-amber-500 bg-amber-50' },
    bank: { icon: Landmark, label: 'Instituição Financeira', color: 'text-emerald-500 bg-emerald-50' },
    government: { icon: Landmark, label: 'Governo', color: 'text-green-500 bg-green-50' },
    unknown: { icon: HelpCircle, label: 'Não classificado', color: 'text-gray-400 bg-gray-50' },
};

function formatCurrency(value: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

export function BeneficiaryCard({
    beneficiary,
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
    const TypeIcon = typeInfo.icon;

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

    return (
        <div
            className="group bg-white rounded-3xl border border-gray-100 shadow-sm p-5 transition-all hover:shadow-md hover:border-gray-200 cursor-pointer"
            onClick={(e) => {
                // Only trigger select if not interacting with controls
                if ((e.target as HTMLElement).closest('.card-controls')) return;
                onSelect();
            }}
        >
            {/* Top Row: Icon + Name + Favorite */}
            <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3 min-w-0 flex-1 card-controls relative">
                    <div className={`p-2 rounded-xl ${typeInfo.color} shrink-0`}>
                        <TypeIcon size={18} />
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
                                    className="w-full text-sm font-bold text-gray-900 bg-gray-50 border border-indigo-200 rounded px-2 py-1 focus:outline-none"
                                />
                            </div>
                        ) : (
                            <div
                                onClick={(e) => { e.stopPropagation(); setEditingName(true); }}
                                className="group/name flex items-center gap-2 cursor-pointer"
                            >
                                <h3 className="text-sm font-bold text-gray-900 truncate leading-tight group-hover/name:text-indigo-600 transition-colors">
                                    {beneficiary.display_name || beneficiary.name}
                                </h3>
                                <Pencil size={12} className="text-gray-300 opacity-0 group-hover/name:opacity-100 transition-opacity" />
                            </div>
                        )}

                        <div className="flex items-center gap-1 mt-0.5 group/type">
                            {editingStatus ? (
                                <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                    <input
                                        autoFocus
                                        type="text"
                                        value={tempStatus}
                                        onChange={e => setTempStatus(e.target.value)}
                                        onBlur={handleSaveStatus}
                                        onKeyDown={e => e.key === 'Enter' && handleSaveStatus()}
                                        placeholder="Definir status..."
                                        className="text-[9px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 rounded px-1.5 py-1 w-24 focus:outline-none"
                                    />
                                </div>
                            ) : (
                                <div
                                    onClick={(e) => { e.stopPropagation(); setEditingStatus(true); }}
                                    className="flex items-center gap-1.5 cursor-pointer group/status"
                                >
                                    <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider group-hover/status:text-indigo-600 transition-colors">
                                        {beneficiary.type}
                                    </span>
                                    <Pencil size={8} className="text-gray-300 opacity-0 group-hover/status:opacity-100 transition-opacity" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <button
                    onClick={(e) => { e.stopPropagation(); onFavoriteToggle(beneficiary.id); }}
                    className="card-controls p-1.5 rounded-lg hover:bg-gray-50 transition-colors shrink-0"
                    aria-label="Favoritar"
                >
                    <Star
                        size={16}
                        className={beneficiary.is_favorite
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-gray-200 group-hover:text-gray-300'
                        }
                    />
                </button>
            </div>

            {/* Category Badge / Edit */}
            <div className="mb-3 card-controls">
                {editing ? (
                    <div className="flex flex-col gap-2" onClick={e => e.stopPropagation()}>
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
                                    className="w-full px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                                    placeholder="Digite ou escolha..."
                                    autoFocus
                                />
                                {showDropdown && (
                                    <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-gray-200 rounded-xl shadow-xl z-[100] p-1">
                                        {filteredCategories.length > 0 ? (
                                            filteredCategories.map(c => (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onMouseDown={(e) => {
                                                        // Use onMouseDown to prevent blur before click
                                                        e.preventDefault();
                                                        setSelectedCategory(c.name);
                                                        setShowDropdown(false);
                                                    }}
                                                    className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-indigo-50 rounded-lg transition-colors"
                                                >
                                                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                                                    {c.name}
                                                </button>
                                            ))
                                        ) : (
                                            <div className="px-3 py-2 text-[10px] text-gray-400 font-medium italic">
                                                Novo motivo: "{selectedCategory}"
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <button onClick={handleSaveCategory} className="p-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors">
                                <Check size={14} />
                            </button>
                            <button onClick={handleCancelEdit} className="p-1.5 rounded-lg bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors">
                                <X size={14} />
                            </button>
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={forceUpdate}
                                onChange={e => setForceUpdate(e.target.checked)}
                                className="w-3.5 h-3.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="text-[10px] font-medium text-gray-500 uppercase tracking-tight">
                                Aplicar a todas (incluir ajustes manuais)
                            </span>
                        </label>
                    </div>
                ) : (
                    <div className="flex items-center justify-between">
                        <button
                            onClick={(e) => { e.stopPropagation(); setEditing(true); }}
                            className="group/cat flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors hover:bg-indigo-50"
                        >
                            <span
                                className="w-2 h-2 rounded-full shrink-0 shadow-sm"
                                style={{ backgroundColor: categoryColor }}
                            />
                            <span className="text-xs font-semibold text-gray-600 group-hover/cat:text-indigo-600">
                                {beneficiary.default_category || 'Outros'}
                            </span>
                            <Pencil size={10} className="text-gray-300 opacity-0 group-hover/cat:opacity-100 transition-opacity" />
                        </button>

                        <button
                            onClick={(e) => { e.stopPropagation(); onSelect(); }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 text-indigo-600 text-[10px] font-bold uppercase tracking-wider hover:bg-indigo-100 transition-all active:scale-95"
                        >
                            Ver Transações
                            <ExternalLink size={10} />
                        </button>
                    </div>
                )}
            </div>

            {/* Stats Row */}
            <div className="flex items-center justify-between pt-3 border-t border-gray-50">
                <div className="flex items-center gap-1">
                    <TrendingUp size={12} className="text-gray-300" />
                    <span className="text-xs text-gray-400 font-medium">
                        {beneficiary.total_transactions} transações
                    </span>
                </div>
                <span className="text-sm font-bold text-gray-900">
                    {formatCurrency(beneficiary.total_amount)}
                </span>
            </div>
        </div>
    );
}
