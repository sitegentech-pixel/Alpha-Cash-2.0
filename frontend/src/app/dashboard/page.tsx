'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { BankCard } from '@/components/BankCard';
import { DateNavigation } from '@/components/DashboardControls';
import { LayoutGrid, Loader2, Sparkles, User, Plus, Calendar, Users, ListOrdered, Landmark, Target, Shield } from 'lucide-react';
import { TransactionService, Transaction, DashboardSummary } from '@/services/transactionService';
import AnalysisModal from '@/components/AnalysisModal';
import { useTransferAnalysis } from '@/hooks/useTransferAnalysis';
import { TransferAnalysisModal } from '@/components/TransferAnalysisModal';
import { NavbarLogo } from '@/components/AlphaCashLogo';
import { Toaster } from 'sonner';
import Link from 'next/link';
import { AddTransactionModal } from '@/components/AddTransactionModal';
import { AddWalletModal } from '@/components/AddWalletModal';
import { DeleteWalletModal } from '@/components/DeleteWalletModal';
import { createClient } from '@/lib/supabase/client';
import { BANK_DISPLAY_NAME, type SupportedBank } from '@/lib/api-logic/detect-bank';

// New Components
import { KPISection } from '@/components/dashboard/KPISection';
import { BalanceEvolutionChart } from '@/components/dashboard/charts/BalanceEvolutionChart';
import { RevenueExpensesChart } from '@/components/dashboard/charts/RevenueExpensesChart';
import { CategoryDistributionChart } from '@/components/dashboard/charts/CategoryDistributionChart';
import { TransactionList } from '@/components/dashboard/TransactionList';
import { GoalsWidget } from '@/components/goals/GoalsWidget';
import { BankCardsContainer } from '@/components/dashboard/BankCardsContainer';
import { SpendingAlerts } from '@/components/dashboard/alerts/SpendingAlerts';
import { WeeklyEngagementCard } from '@/components/dashboard/WeeklyEngagementCard';
import { ProfileInvitation } from '@/components/dashboard/ProfileInvitation';
import { DeepDiveModal } from '@/components/DeepDiveModal';
import { PixDonateCard } from '@/components/PixDonateCard';


export default function DashboardPage() {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [bankSummaries, setBankSummaries] = useState<any>(null);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [summary, setSummary] = useState<DashboardSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // AI Analysis State
    const [isAnalysisOpen, setIsAnalysisOpen] = useState(false);
    const [analysisContent, setAnalysisContent] = useState<string | null>(null);
    const [analysisLoading, setAnalysisLoading] = useState(false);
    const [analysisError, setAnalysisError] = useState<string | null>(null);

    // Profile Deep Dive State
    const [isProfileDeepDiveOpen, setIsProfileDeepDiveOpen] = useState(false);

    // Chart State
    const [categoryType, setCategoryType] = useState<'CREDIT' | 'DEBIT'>('DEBIT');

    // Manual feature modals
    const [isAddTransactionOpen, setIsAddTransactionOpen] = useState(false);
    const [isAddWalletOpen, setIsAddWalletOpen] = useState(false);
    const [wallets, setWallets] = useState<{ id: string; name: string; color: string }[]>([]);
    const [isAdmin, setIsAdmin] = useState(false);

    // Delete bank state
    const [deleteTarget, setDeleteTarget] = useState<{
        walletId?: string;
        name: string;        // slug usado na chamada da API (ex: 'itau')
        displayName: string; // nome exibido no modal (ex: 'Itaú')
        txCount: number;
        isFixed: boolean;
    } | null>(null);

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const year = currentDate.getFullYear();
            const month = String(currentDate.getMonth() + 1).padStart(2, '0');
            const monthParam = `${year}-${month}`;

            // Parallel fetch: Dashboard Data AND Bank Summaries
            const [dashboardRes, banksRes] = await Promise.all([
                fetch(`/api/dashboard?month=${monthParam}`, { cache: 'no-store' }),
                fetch(`/api/transactions/summary-by-bank?month=${monthParam}`, { cache: 'no-store' })
            ]);

            if (!dashboardRes.ok) throw new Error('Failed to fetch dashboard data');

            const dashboardData = await dashboardRes.json();

            // Handle bank summaries
            if (banksRes.ok) {
                const banksData = await banksRes.json();
                setBankSummaries(banksData);
            }

            // Update summary with new structure
            setSummary({
                totalCredits: dashboardData.monthCredits,
                totalDebits: dashboardData.monthDebits,
                balance: dashboardData.totalBalance,
                previousBalance: dashboardData.previousBalance,
                accounts: [] // We use bankSummaries now
            });

            setTransactions(dashboardData.transactions || []);
        } catch (err: any) {
            console.error('Error fetching dashboard data:', err);
            setError('Falha ao carregar dados. Verifique a conexão com o banco.');
        } finally {
            setLoading(false);
        }
    }, [currentDate]);

    const fetchWallets = useCallback(async () => {
        const res = await fetch('/api/wallets');
        if (res.ok) setWallets(await res.json());
    }, []);

    const handleDeleteRequest = useCallback((walletId: string | undefined, name: string, txCount: number) => {
        // Bancos fixos: importados via arquivo (CSV/PDF/OFX) — sem walletId de carteira manual
        const FIXED_BANKS = [
            'nubank', 'picpay', 'inter', 'pluxee', 'bb', 'caixa',
            // Bancos via OFX
            'itau', 'bradesco', 'santander', 'sicredi', 'sicoob', 'ofx',
        ];
        // Normaliza: remove acentos e converte para minúsculas (ex: "Itaú" → "itau")
        const slug = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const isFixed = FIXED_BANKS.includes(slug) || !walletId;
        const displayName = BANK_DISPLAY_NAME[slug as SupportedBank] ?? name;
        setDeleteTarget({ walletId, name: slug, displayName, txCount, isFixed });
    }, []);

    const handleDeleteConfirm = useCallback(async () => {
        if (!deleteTarget) return;
        const { walletId, name, isFixed } = deleteTarget;
        let res: Response;
        if (isFixed || !walletId) {
            res = await fetch(`/api/banks/${encodeURIComponent(name)}`, { method: 'DELETE' });
        } else {
            res = await fetch(`/api/wallets/${walletId}`, { method: 'DELETE' });
        }
        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error ?? 'Erro ao excluir banco');
        }
        await Promise.all([fetchData(), fetchWallets()]);
    }, [deleteTarget, fetchData, fetchWallets]);



    // Transfer Analysis Hook
    const {
        isAnalyzing: isTransferAnalyzing,
        isModalOpen: isTransferModalOpen,
        isConfirming: isTransferConfirming,
        pairs: transferPairs,
        selectedPairs: selectedTransferPairs,
        analyzeTransfers,
        confirmSelectedPairs,
        togglePairSelection,
        selectAll,
        deselectAll,
        setIsModalOpen: setIsTransferModalOpen
    } = useTransferAnalysis({
        onSuccess: fetchData // Refetch data after confirmation
    });


    useEffect(() => {
        fetchData();
        fetchWallets();
        fetch('/api/profiles/generate-background', { method: 'POST' }).catch(() => { });
        // Check admin role
        (async () => {
            const sb = createClient();
            const { data: { session } } = await sb.auth.getSession();
            if (!session?.user.id) return;
            const { data } = await sb
                .from('user_profiles')
                .select('role')
                .eq('user_id', session.user.id)
                .single();
            if (data?.role === 'admin') setIsAdmin(true);
        })();
    }, [fetchData, fetchWallets]);

    const handlePrevMonth = () => {
        setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const handleNextMonth = () => {
        setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const handleJumpMonth = (months: number) => {
        setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + months, 1));
    };

    const handleAnalyze = async () => {
        setIsAnalysisOpen(true);
        setAnalysisLoading(true);
        setAnalysisError(null);
        setAnalysisContent(null);

        try {
            const supabase = createClient();
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
            const response = await fetch(`${API_URL}/analyze`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': token ? `Bearer ${token}` : ''
                },
                body: JSON.stringify({
                    month: currentDate.getMonth() + 1,
                    year: currentDate.getFullYear()
                })
            });

            if (!response.ok) throw new Error('Erro na análise do Gemini');

            const result = await response.json();
            setAnalysisContent(result.advice);
        } catch (err: any) {
            setAnalysisError(err.message || 'Erro ao consultar o oráculo financeiro.');
        } finally {
            setAnalysisLoading(false);
        }
    };

    // --- Calculated Data for Charts ---

    const dailyEvolutionData = useMemo(() => {
        if (!summary) return [];
        const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
        return TransactionService.calculateDailyBalanceEvolution(
            transactions,
            summary.previousBalance,
            daysInMonth,
            currentDate.getFullYear(),
            currentDate.getMonth() + 1
        );
    }, [transactions, summary, currentDate]);

    const categoryDistributionData = useMemo(() => {
        return TransactionService.calculateCategoryDistribution(transactions, categoryType);
    }, [transactions, categoryType]);

    // --- Render ---

    return (
        <main className="min-h-screen bg-[#F5F5F7] relative pb-28 lg:pb-8">
            {/* Topbar Desktop */}
            <div className="hidden lg:flex sticky top-0 z-50 bg-white shadow-sm border-b border-gray-100 px-[3vw] h-18 py-4 items-center justify-between">
                <div className="flex items-center gap-2">
                    <NavbarLogo theme="light" className="w-[140px]" />
                </div>
                
                <div className="flex items-center gap-1 bg-gray-50/50 p-1 rounded-full border border-gray-100">
                    <Link href="/dashboard" className="px-5 py-2 text-base font-semibold rounded-full bg-[#A78BFA]/10 text-[#A78BFA] transition-all">Visão Geral</Link>
                    <Link href="/dashboard/annual" className="px-5 py-2 text-base font-semibold rounded-full text-gray-500 hover:text-gray-900 hover:bg-white transition-all">Visão Anual</Link>
                    <Link href="/beneficiaries" className="px-5 py-2 text-base font-semibold rounded-full text-gray-500 hover:text-gray-900 hover:bg-white transition-all">Beneficiários</Link>
                    <Link href="/goals" className="px-5 py-2 text-base font-semibold rounded-full text-gray-500 hover:text-gray-900 hover:bg-white transition-all">Metas</Link>
                </div>

                <div className="flex items-center gap-4">
                    {isAdmin && (
                        <Link
                            href="/admin"
                            className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-full text-sm font-bold text-amber-700 hover:bg-amber-100 transition-all"
                            title="Painel Admin"
                        >
                            <Shield size={15} />
                            Admin
                        </Link>
                    )}
                    <button 
                        id="btn-add-transaction"
                        onClick={() => setIsAddTransactionOpen(true)} 
                        className="flex items-center gap-2 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white px-6 py-2.5 rounded-full font-bold shadow-[0_4px_14px_rgba(139,92,246,0.3)] transition-all hover:scale-105 active:scale-95 text-sm tracking-tight"
                    >
                        <Plus size={18} /> Lançamento
                    </button>
                    <Link 
                        id="ai-chat-link"
                        href="/chat" 
                        className="flex items-center justify-center w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-all" 
                        title="Chat com IA"
                    >
                        <Sparkles size={18} />
                    </Link>
                    <Link href="/profile" className="flex items-center justify-center w-10 h-10 bg-gray-100 rounded-full text-gray-600 hover:bg-gray-200 transition-all" title="Meu Perfil">
                        <User size={18} />
                    </Link>
                </div>
            </div>

            {/* Topbar Mobile */}
            <div className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md shadow-sm border-b border-gray-100">
                <div className="px-4 py-3 flex items-center justify-between">
                    <NavbarLogo theme="light" className="w-[100px]" />
                    <div className="flex items-center gap-2">
                        <Link href="/dashboard/annual" className="px-3 py-1.5 text-xs font-semibold rounded-full text-indigo-500 bg-indigo-50/50 hover:bg-indigo-50 transition-all border border-indigo-100/50">Visão Anual</Link>
                        <Link href="/chat" className="flex items-center space-x-1 justify-center rounded-full bg-[#8B5CF6]/10 text-[#8B5CF6] active:scale-95 transition-transform px-3 py-1.5" title="Chat com IA">
                            <Sparkles size={16} />
                        </Link>
                    </div>
                </div>
            </div>

            <div className="w-full px-4 lg:px-[3vw] mx-auto space-y-8 mt-6 lg:mt-8">

                {/* 1. Date Navigation */}
                <div id="date-navigation" className="flex justify-center mb-6">
                    <DateNavigation
                        currentDate={currentDate}
                        onPrevMonth={handlePrevMonth}
                        onNextMonth={handleNextMonth}
                        onJump={handleJumpMonth}
                        onAnalyze={handleAnalyze}
                    />
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-3xl text-sm animate-in fade-in slide-in-from-top-2">
                        {error}
                    </div>
                )}

                {/* 1.5 Weekly Engagement */}
                <WeeklyEngagementCard />

                {/* 2. KPI Section */}
                <div id="kpi-section">
                    <KPISection
                        previousBalance={summary?.previousBalance || 0}
                        monthRevenue={summary?.totalCredits || 0}
                        monthExpenses={summary?.totalDebits || 0}
                        currentBalance={summary?.balance || 0}
                        loading={loading}
                    />
                </div>

                {/* 2.5 Alerts Section */}
                <section>
                    <div className="flex items-center gap-2 text-gray-400 mb-3 px-2">
                        <Sparkles size={16} />
                        <span className="text-xs font-bold uppercase tracking-widest">Alertas Inteligentes</span>
                    </div>
                    <SpendingAlerts />
                </section>

                {/* 3. Bank Cards (Grid com DnD via Context Component) */}
                <section id="bank-accounts-section" className="animate-in fade-in slide-in-from-bottom-2 duration-300" style={{ animationDelay: '400ms' }}>
                    <div className="flex justify-between items-end mb-3 px-2">
                        <div className="flex items-center gap-2 text-gray-400">
                            <LayoutGrid size={16} />
                            <span className="text-xs font-bold uppercase tracking-widest">Minhas Contas</span>
                        </div>

                        <button
                            id="btn-analyze-transfers"
                            onClick={analyzeTransfers}
                            disabled={isTransferAnalyzing}
                            className={`
                                flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-bold transition-all
                                ${isTransferAnalyzing
                                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                    : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100 hover:scale-105 active:scale-95'
                                }
                            `}
                        >
                            {isTransferAnalyzing ? (
                                <>
                                    <Loader2 className="animate-spin" size={14} />
                                    Buscando Transferências...
                                </>
                            ) : (
                                <>
                                    🔗 Analisar Transferências
                                </>
                            )}
                        </button>
                    </div>

                    <BankCardsContainer
                        bankSummaries={bankSummaries}
                        wallets={wallets}
                        onDeleteRequest={handleDeleteRequest}
                        loading={loading}
                        onAddWallet={() => setIsAddWalletOpen(true)}
                        onImport={fetchData}
                    />
                </section>

                {/* 4. Charts Semi-Grid */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-auto">
                    {/* Row 1: Balance Evolution (7 cols) & Category (5 cols) */}
                    <div className="lg:col-span-7 h-[400px]">
                        <BalanceEvolutionChart
                            data={dailyEvolutionData}
                            initialBalance={summary?.previousBalance || 0}
                        />
                    </div>

                    <div className="lg:col-span-5 h-[400px]">
                        <CategoryDistributionChart
                            data={categoryDistributionData}
                            type={categoryType}
                            onTypeChange={setCategoryType}
                            onAddRequest={() => setIsAddTransactionOpen(true)}
                        />
                    </div>

                    {/* Row 2: Goals (4 cols) & Transactions (8 cols) */}
                    <div id="goals-widget" className="lg:col-span-4 min-h-[400px]">
                        <GoalsWidget />
                    </div>
                    
                    <div className="lg:col-span-8 h-[600px] w-full">
                        <TransactionList transactions={transactions} onSuccess={fetchData} />
                    </div>
                </section>

                {/* Modals */}
                <AnalysisModal
                    isOpen={isAnalysisOpen}
                    onClose={() => setIsAnalysisOpen(false)}
                    content={analysisContent}
                    isLoading={analysisLoading}
                    error={analysisError}
                />

                <TransferAnalysisModal
                    isOpen={isTransferModalOpen}
                    pairs={transferPairs}
                    selectedPairs={selectedTransferPairs}
                    isConfirming={isTransferConfirming}
                    onClose={() => setIsTransferModalOpen(false)}
                    onConfirm={confirmSelectedPairs}
                    onTogglePair={togglePairSelection}
                    onSelectAll={selectAll}
                    onDeselectAll={deselectAll}
                />

                <ProfileInvitation onAccept={() => setIsProfileDeepDiveOpen(true)} />

                <DeepDiveModal
                    isOpen={isProfileDeepDiveOpen}
                    onClose={() => setIsProfileDeepDiveOpen(false)}
                />

                {/* Manual Features Modals */}
                <AddTransactionModal
                    isOpen={isAddTransactionOpen}
                    onClose={() => setIsAddTransactionOpen(false)}
                    onSuccess={() => { fetchData(); fetchWallets(); }}
                />
                <AddWalletModal
                    isOpen={isAddWalletOpen}
                    onClose={() => setIsAddWalletOpen(false)}
                    onSuccess={() => { fetchWallets(); fetchData(); }}
                />
                <DeleteWalletModal
                    isOpen={!!deleteTarget}
                    onClose={() => setDeleteTarget(null)}
                    onConfirm={handleDeleteConfirm}
                    walletName={deleteTarget?.displayName ?? ''}
                    transactionCount={deleteTarget?.txCount}
                />

                <Toaster richColors position="top-center" closeButton />

                {/* PIX Donate — mobile only, acima do BottomNav */}

                <div className="lg:hidden px-4 pb-2 mb-20">
                    <PixDonateCard variant="inline" />
                </div>

                {/* Mobile Bottom Navigation */}
                <div className="lg:hidden fixed bottom-0 left-0 w-full bg-white shadow-[0_-4px_20px_rgba(0,0,0,0.05)] z-50 rounded-t-3xl border-t border-gray-100 px-6 py-2 pb-safe-area">
                    <div className="flex justify-between items-center relative">
                        <Link href="/dashboard" className="flex flex-col items-center p-2 text-[#A78BFA]">
                            <LayoutGrid size={24} />
                            <span className="text-[10px] font-bold mt-1">Início</span>
                        </Link>
                        <Link href="/goals" className="flex flex-col items-center p-2 text-gray-400 hover:text-[#8B5CF6] transition-colors">
                            <Target size={24} />
                            <span className="text-[10px] font-bold mt-1">Metas</span>
                        </Link>
                        
                        {/* FAB Button */}
                        <div className="relative -top-6">
                            <button onClick={() => setIsAddTransactionOpen(true)} className="flex items-center justify-center w-14 h-14 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-full shadow-[0_8px_16px_rgba(139,92,246,0.3)] hover:scale-105 active:scale-95 transition-all" title="Lançamento">
                                <Plus size={28} />
                            </button>
                        </div>
                        
                        <Link href="/beneficiaries" className="flex flex-col items-center p-2 text-gray-400 hover:text-[#8B5CF6] transition-colors">
                            <Users size={24} />
                            <span className="text-[10px] font-bold mt-1">Benefic.</span>
                        </Link>
                        <Link href="/profile" className="flex flex-col items-center p-2 text-gray-400 hover:text-gray-600 transition-colors">
                            <User size={24} />
                            <span className="text-[10px] font-bold mt-1">Perfil</span>
                        </Link>
                        {isAdmin && (
                            <Link href="/admin" className="flex flex-col items-center p-2 text-amber-500">
                                <Shield size={24} />
                                <span className="text-[10px] font-bold mt-1">Admin</span>
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}
