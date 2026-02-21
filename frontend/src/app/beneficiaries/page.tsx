'use client';

import React, { useState, useCallback, useEffect } from 'react';
import {
    Users, Building2, Star, UserCheck, Search,
    SlidersHorizontal, ArrowDownAZ, ArrowDownWideNarrow,
    TrendingUp, RefreshCw, X, ArrowLeft,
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
        <main className="min-h-screen bg-[#f9fafb] p-4 md:p-6 lg:p-8 max-w-[1400px] mx-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <a
                        href="/dashboard"
                        className="p-2 hover:bg-gray-100 rounded-xl transition-colors text-gray-400 hover:text-gray-600"
                    >
                        <ArrowLeft size={20} />
                    </a>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Beneficiários</h1>
                        <p className="text-sm text-gray-400 font-medium">Gerencie e categorize seus pagamentos</p>
                    </div>
                </div>

                <button
                    onClick={handleExtract}
                    disabled={extracting}
                    className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white px-5 py-2.5 rounded-2xl font-semibold shadow-lg shadow-emerald-200 transition-all hover:scale-[1.03] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100 text-sm"
                >
                    <RefreshCw size={16} className={extracting ? 'animate-spin' : ''} />
                    {extracting ? 'Extraindo...' : 'Extrair Beneficiários'}
                </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                <StatCard icon={Users} label="Total" value={totalCount} color="indigo" />
                <StatCard icon={UserCheck} label="Pessoas" value={personCount} color="blue" />
                <StatCard icon={Building2} label="Empresas" value={businessCount} color="amber" />
                <StatCard icon={Star} label="Favoritos" value={favoriteCount} color="rose" />
            </div>

            {/* Search & Filters */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4 mb-6 flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" />
                    <input
                        type="text"
                        placeholder="Buscar beneficiário..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-gray-50 border border-gray-100 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 transition-all"
                    />
                    {search && (
                        <button
                            onClick={() => setSearch('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>

                <div className="flex gap-2 flex-wrap">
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
                        icon={<ArrowDownAZ size={14} />}
                        value={categoryFilter}
                        onChange={setCategoryFilter}
                        options={[
                            { value: 'all', label: 'Todas categorias' },
                            ...categories
                                .filter(c => !c.id.includes('sub'))
                                .map(c => ({ value: c.name, label: c.name })),
                        ]}
                    />

                    <FilterSelect
                        icon={<ArrowDownWideNarrow size={14} />}
                        value={sortBy}
                        onChange={setSortBy}
                        options={[
                            { value: 'amount', label: 'Maior valor' },
                            { value: 'frequency', label: 'Mais frequente' },
                            { value: 'name', label: 'A → Z' },
                        ]}
                    />
                </div>
            </div>

            {/* Beneficiary List */}
            {loading ? (
                <div className="flex items-center justify-center py-24">
                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-indigo-200 border-t-indigo-600" />
                </div>
            ) : beneficiaries.length === 0 ? (
                <div className="text-center py-24">
                    <Users size={48} className="mx-auto text-gray-200 mb-4" />
                    <h3 className="text-lg font-bold text-gray-400 mb-1">Nenhum beneficiário encontrado</h3>
                    <p className="text-sm text-gray-300 mb-6">Clique em &quot;Extrair Beneficiários&quot; para começar</p>
                    <button
                        onClick={handleExtract}
                        disabled={extracting}
                        className="bg-emerald-50 text-emerald-600 px-6 py-2.5 rounded-2xl font-semibold hover:bg-emerald-100 transition-colors text-sm"
                    >
                        Iniciar Extração
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {sortedBeneficiaries.map(b => (
                        <BeneficiaryCard
                            key={b.id}
                            beneficiary={b}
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
}: {
    icon: React.ElementType;
    label: string;
    value: number;
    color: 'indigo' | 'blue' | 'amber' | 'rose';
}) {
    const colorMap = {
        indigo: 'bg-indigo-50 text-indigo-600',
        blue: 'bg-blue-50 text-blue-600',
        amber: 'bg-amber-50 text-amber-600',
        rose: 'bg-rose-50 text-rose-600',
    };

    return (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4 transition-all hover:shadow-md">
            <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${colorMap[color]}`}>
                    <Icon size={18} />
                </div>
                <div>
                    <span className="text-xs text-gray-400 font-bold uppercase tracking-wider">{label}</span>
                    <h3 className="text-2xl font-bold text-gray-900">{value}</h3>
                </div>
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
        <div className="relative flex items-center">
            <span className="absolute left-3 text-gray-300 pointer-events-none">{icon}</span>
            <select
                value={value}
                onChange={e => onChange(e.target.value)}
                className="pl-8 pr-3 py-2.5 rounded-xl bg-gray-50 border border-gray-100 text-sm font-medium text-gray-600 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
            >
                {options.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                ))}
            </select>
        </div>
    );
}
