'use client';

import React, { useState, useCallback, useEffect } from 'react';
import {
    Users, Building2, Star, UserCheck, Search,
    SlidersHorizontal, ArrowDownAZ, ArrowDownWideNarrow,
    TrendingUp, RefreshCw, X, ArrowLeft, Scan, LayoutGrid, List, ArrowUpDown, Tag, Loader2,
    ChevronDown,
} from 'lucide-react';
import { BeneficiaryCard } from '@/components/BeneficiaryCard';
import { BeneficiaryDetailPanel } from '@/components/BeneficiaryDetailPanel';

interface Beneficiary {
    id: string;
    name: string;
    display_name?: string;
    type: 'person' | 'business' | 'government' | 'unknown' | 'bank';
    default_category: string;
    total_transactions: number;
    total_amount: number;
    first_transaction_date: string;
    last_transaction_date: string;
    is_favorite: boolean;
    notes?: string;
    tags?: string[];
}

interface Category {
    id: string;
    name: string;
    icon: string;
    color: string;
}

export default function BeneficiariesPage() {
    const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [extracting, setExtracting] = useState(false);
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [sortBy, setSortBy] = useState('amount');
    const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

    // Persistence of viewMode
    useEffect(() => {
        const saved = localStorage.getItem('beneficiarios_view_mode') as 'grid' | 'list';
        if (saved && (saved === 'grid' || saved === 'list')) {
            setViewMode(saved);
        }
    }, []);

    const toggleViewMode = (mode: 'grid' | 'list') => {
        setViewMode(mode);
        localStorage.setItem('beneficiarios_view_mode', mode);
    };

    const fetchBeneficiaries = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search) params.set('search', search);
            if (typeFilter !== 'all') params.set('type', typeFilter);
            if (categoryFilter !== 'all') params.set('category', categoryFilter);
            params.set('sort', sortBy);

            const res = await fetch(`/api/beneficiaries?${params}`);
            const data = await res.json();
            setBeneficiaries(data.beneficiaries || []);
        } catch (err) {
            console.error('Error fetching beneficiaries:', err);
        } finally {
            if (!silent) setLoading(false);
        }
    }, [search, typeFilter, categoryFilter, sortBy]);

    const fetchCategories = async () => {
        try {
            const res = await fetch('/api/categories');
            const data = await res.json();
            setCategories(data.categories || []);
        } catch (err) {
            console.error('Error fetching categories:', err);
        }
    };

    useEffect(() => {
        fetchCategories();
        fetchBeneficiaries();
    }, [fetchBeneficiaries]);

    const handleExtract = async () => {
        setExtracting(true);
        try {
            const res = await fetch('/api/beneficiaries/extract', { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                await fetchBeneficiaries();
            }
        } catch (err) {
            console.error('Error extracting:', err);
        } finally {
            setExtracting(false);
        }
    };

    const handleCategoryChange = async (id: string, newCategory: string, forceUpdate = false) => {
        // Count affected
        const beneficiary = beneficiaries.find(b => b.id === id);
        if (!beneficiary) return;

        if (beneficiary.total_transactions > 10 && !forceUpdate) {
            const confirmed = window.confirm(
                `Esta ação irá atualizar até ${beneficiary.total_transactions} transações.\nContinuar?`
            );
            if (!confirmed) return;
        }

        if (forceUpdate) {
            const confirmed = window.confirm(
                `ATENÇÃO: Isso irá SOBRESCREVER todos os ajustes manuais feitos em transações deste beneficiário.\n\nTem certeza que deseja forçar a categoria "${newCategory}" para todas as ${beneficiary.total_transactions} transações?`
            );
            if (!confirmed) return;
        }

        try {
            const res = await fetch(`/api/beneficiaries/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    default_category: newCategory,
                    force_update: forceUpdate
                }),
            });

            if (res.ok) {
                setBeneficiaries(prev =>
                    prev.map(b => b.id === id ? { ...b, default_category: newCategory } : b)
                );
                fetchCategories(); // Refresh categories to include the new one
            }
        } catch (err) {
            console.error('Error updating category:', err);
        }
    };

    const handleTypeChange = async (id: string, newType: string) => {
        try {
            const res = await fetch(`/api/beneficiaries/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: newType }),
            });

            if (res.ok) {
                const data = await res.json();
                setBeneficiaries(prev =>
                    prev.map(b => b.id === id ? { ...b, type: data.beneficiary.type } : b)
                );
            }
        } catch (err) {
            console.error('Error updating type:', err);
        }
    };

    const handleNameChange = async (id: string, newName: string) => {
        try {
            const res = await fetch(`/api/beneficiaries/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ display_name: newName }),
            });

            if (res.ok) {
                setBeneficiaries(prev =>
                    prev.map(b => b.id === id ? { ...b, display_name: newName } : b)
                );
            }
        } catch (err) {
            console.error('Error updating name:', err);
        }
    };

    const handleFavoriteToggle = async (id: string) => {
        // Toggle locally for instant feedback
        setBeneficiaries(prev =>
            prev.map(b => b.id === id ? { ...b, is_favorite: !b.is_favorite } : b)
        );

        try {
            const res = await fetch(`/api/beneficiaries/${id}/favorite`, { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                // Confirm with server state
                setBeneficiaries(prev =>
                    prev.map(b => b.id === id ? { ...b, is_favorite: data.is_favorite } : b)
                );
            }
        } catch (err) {
            console.error('Error toggling favorite:', err);
            // Rollback on error
            setBeneficiaries(prev =>
                prev.map(b => b.id === id ? { ...b, is_favorite: !b.is_favorite } : b)
            );
        }
    };

    // Stats
    const totalCount = beneficiaries.length;
    const personCount = beneficiaries.filter(b => b.type === 'person').length;
    const businessCount = beneficiaries.filter(b => b.type === 'business').length;
    const favoriteCount = beneficiaries.filter(b => b.is_favorite).length;

    const selectedBeneficiary = selectedBeneficiaryId
        ? beneficiaries.find(b => b.id === selectedBeneficiaryId) || null
        : null;

    const sortedBeneficiaries = [...beneficiaries].sort((a, b) => {
        // Always prioritize favorites
        if (a.is_favorite && !b.is_favorite) return -1;
        if (!a.is_favorite && b.is_favorite) return 1;

        // Then secondary sort
        if (sortBy === 'amount') return b.total_amount - a.total_amount;
        if (sortBy === 'frequency') return b.total_transactions - a.total_transactions;
        if (sortBy === 'name') return (a.display_name || a.name).localeCompare(b.display_name || b.name);
        return 0;
    });

    return (
        <main className="min-h-screen bg-[#F5F5F7] px-4 py-6 md:px-6 md:py-8 lg:px-8">
            {/* Topbar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                <div className="flex items-center gap-4">
                    <a
                        href="/dashboard"
                        className="p-2 hover:bg-white rounded-full transition-all text-gray-400 hover:text-[#8B5CF6] group shadow-sm bg-white"
                        aria-label="Voltar para Dashboard"
                    >
                        <ArrowLeft size={18} className="group-hover:-translate-x-0.5 transition-transform" />
                    </a>
                    <div>
                        <h1 className="text-xl md:text-2xl font-bold text-[#1A1A2E] tracking-tight">Beneficiários</h1>
                        <p className="text-[10px] md:text-xs text-gray-400 font-medium tracking-wide">Gerencie e categorize seus pagamentos</p>
                    </div>
                </div>

                <button
                    id="btn-beneficiary-extract"
                    onClick={handleExtract}
                    disabled={extracting}
                    className="flex items-center justify-center gap-2 bg-[#8B5CF6] text-white px-6 py-2.5 md:py-2 rounded-full font-medium shadow-[0_4px_14px_rgba(139,92,246,0.3)] hover:bg-[#7C3AED] transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed text-sm"
                >
                    {extracting ? <Loader2 size={16} className="animate-spin" /> : <Scan size={16} />}
                    <span className="hidden md:inline">
                        {extracting ? 'Analisando...' : 'Identificar Beneficiários'}
                    </span>
                    <span className="md:hidden">
                        {extracting ? 'Analisando...' : 'Identificar'}
                    </span>
                </button>
            </div>

            {/* KPI Cards */}
            <div id="beneficiaries-stats" className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard 
                    icon={Users} 
                    label="TOTAL" 
                    value={totalCount} 
                    color="indigo" 
                />
                <StatCard 
                    icon={UserCheck} 
                    label="PESSOAS" 
                    value={personCount} 
                    color="green" 
                />
                <StatCard 
                    icon={Building2} 
                    label="EMPRESAS" 
                    value={businessCount} 
                    color="purple" 
                />
                <StatCard 
                    icon={Star} 
                    label="FAVORITOS" 
                    value={favoriteCount} 
                    color="amber" 
                    emptyText={favoriteCount === 0 ? "Marque beneficiários frequentes" : undefined}
                />
            </div>

            {/* Toolbar: Search & Filters */}
            <div className="bg-white rounded-[2.5rem] shadow-sm p-4 mb-6 flex flex-col lg:flex-row items-stretch lg:items-center gap-4">
                {/* Search */}
                <div className="relative flex-1 group">
                    <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-[#8B5CF6] transition-colors" />
                    <input
                        type="text"
                        placeholder="Buscar beneficiário..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 rounded-full bg-gray-50 border border-gray-100 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#A78BFA]/20 focus:border-[#A78BFA] focus:bg-white transition-all"
                    />
                    {search && (
                        <button
                            onClick={() => setSearch('')}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2 overflow-x-auto pb-1 lg:pb-0 scrollbar-hide">
                    <FilterSelect
                        icon={<SlidersHorizontal size={14} />}
                        value={typeFilter}
                        onChange={setTypeFilter}
                        options={[
                            { value: 'all', label: 'Todos os tipos' },
                            { value: 'person', label: 'Pessoas' },
                            { value: 'business', label: 'Empresas' },
                            { value: 'bank', label: 'Bancos / Inst. Finan.' },
                            { value: 'government', label: 'Governo' },
                            { value: 'unknown', label: 'Não classificado' },
                        ]}
                    />

                    <FilterSelect
                        icon={<Tag size={14} />}
                        value={categoryFilter}
                        onChange={setCategoryFilter}
                        options={[
                            { value: 'all', label: 'Todas as categorias' },
                            ...categories
                                .filter(c => !c.id.includes('sub'))
                                .map(c => ({ value: c.name, label: c.name })),
                        ]}
                    />

                    <FilterSelect
                        icon={<ArrowUpDown size={14} />}
                        value={sortBy}
                        onChange={setSortBy}
                        options={[
                            { value: 'amount', label: 'Maior valor' },
                            { value: 'frequency', label: 'Mais frequente' },
                            { value: 'name', label: 'A → Z' },
                        ]}
                    />

                    <div className="h-8 w-px bg-gray-100 mx-2 hidden lg:block" />

                    {/* View Toggle */}
                    <div className="flex items-center gap-1 p-1 bg-gray-50 rounded-xl border border-gray-100">
                        <button
                            onClick={() => toggleViewMode('grid')}
                            className={`p-1.5 rounded-lg transition-all ${viewMode === 'grid' 
                                ? 'bg-white text-[#8B5CF6] shadow-sm' 
                                : 'text-gray-400 hover:text-gray-600'
                            }`}
                            title="Visualização em Grade"
                        >
                            <LayoutGrid size={18} />
                        </button>
                        <button
                            onClick={() => toggleViewMode('list')}
                            className={`p-1.5 rounded-lg transition-all ${viewMode === 'list' 
                                ? 'bg-white text-[#8B5CF6] shadow-sm' 
                                : 'text-gray-400 hover:text-gray-600'
                            }`}
                            title="Visualização em Lista"
                        >
                            <List size={18} />
                        </button>
                    </div>
                </div>
            </div>

            {/* List / Grid Container */}
            {loading ? (
                <div className="flex items-center justify-center py-32">
                    <div className="animate-spin rounded-full h-10 w-10 border-2 border-[#EDE9FE] border-t-[#8B5CF6]" />
                </div>
            ) : beneficiaries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-32 text-center animate-in fade-in slide-in-from-bottom-4">
                    <div className="p-6 bg-[#EDE9FE] rounded-[2rem] text-[#A78BFA] mb-6">
                        <Users size={48} />
                    </div>
                    <h3 className="text-xl font-bold text-[#1A1A2E] mb-2">Nenhum beneficiário identificado</h3>
                    <p className="text-sm text-gray-400 max-w-sm mb-8">
                        Clique em <strong>Identificar Beneficiários</strong> para analisar suas transações automaticamente
                    </p>
                    <button
                        onClick={handleExtract}
                        disabled={extracting}
                        className="bg-[#8B5CF6] text-white px-8 py-3 rounded-full font-bold shadow-lg shadow-[#8B5CF6]/20 hover:scale-[1.03] active:scale-[0.97] transition-all"
                    >
                        {extracting ? 'Analisando...' : 'Identificar Agora'}
                    </button>
                </div>
            ) : (
                <div className={viewMode === 'grid' 
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" 
                    : "flex flex-col gap-3 w-full"
                }>
                    {sortedBeneficiaries.map(b => (
                        <BeneficiaryCard
                            key={b.id}
                            beneficiary={b}
                            viewMode={viewMode}
                            categories={categories}
                            onCategoryChange={handleCategoryChange}
                            onFavoriteToggle={handleFavoriteToggle}
                            onTypeChange={handleTypeChange}
                            onDescriptionChange={handleNameChange}
                            onSelect={() => setSelectedBeneficiaryId(b.id)}
                        />
                    ))}
                </div>
            )}

            {/* Detail Panel (slide-in) */}
            {selectedBeneficiary && (
                <BeneficiaryDetailPanel
                    beneficiary={selectedBeneficiary}
                    categories={categories}
                    onClose={() => setSelectedBeneficiaryId(null)}
                    onRefresh={(silent) => {
                        fetchBeneficiaries(silent);
                        fetchCategories();
                    }}
                />
            )}

        </main>
    );
}

// ──────── Sub-components ────────

function StatCard({
    icon: Icon,
    label,
    value,
    color,
    emptyText,
}: {
    icon: React.ElementType;
    label: string;
    value: number;
    color: 'indigo' | 'green' | 'purple' | 'amber';
    emptyText?: string;
}) {
    const colorMap = {
        indigo: { bg: 'bg-[#EDE9FE]', text: 'text-[#8B5CF6]' },
        green: { bg: 'bg-[#D1FAE5]', text: 'text-[#10B981]' },
        purple: { bg: 'bg-[#EDE9FE]', text: 'text-[#A78BFA]' },
        amber: { bg: 'bg-[#FEF3C7]', text: 'text-[#F59E0B]' },
    };

    return (
        <div className="bg-white rounded-2xl shadow-sm p-5 transition-all hover:shadow-md border border-transparent hover:border-gray-50 flex flex-col gap-3 group">
            <div className="flex items-center justify-between">
                <div className={`p-2 rounded-xl ${colorMap[color].bg} ${colorMap[color].text} transition-transform group-hover:scale-110`}>
                    <Icon size={18} />
                </div>
            </div>
            <div>
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{label}</span>
                <h3 className="text-2xl font-bold text-[#1A1A2E] leading-tight">{value}</h3>
                {emptyText && (
                    <p className="text-[10px] text-gray-400 mt-1 font-medium">{emptyText}</p>
                )}
            </div>
        </div>
    );
}

function FilterSelect({
    icon,
    value,
    onChange,
    options,
}: {
    icon: React.ReactNode;
    value: string;
    onChange: (val: string) => void;
    options: { value: string; label: string }[];
}) {
    return (
        <div className="relative flex items-center group">
            <span className="absolute left-3.5 text-gray-300 pointer-events-none group-focus-within:text-[#8B5CF6] transition-colors">{icon}</span>
            <select
                value={value}
                onChange={e => onChange(e.target.value)}
                className="pl-9 pr-8 py-2.5 rounded-full bg-white border border-gray-200 text-sm font-semibold text-gray-600 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#A78BFA]/20 focus:border-[#8B5CF6] transition-all hover:border-gray-300"
            >
                {options.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                ))}
            </select>
            <div className="absolute right-3.5 pointer-events-none text-gray-300">
                <ChevronDown size={12} />
            </div>
        </div>
    );
}
