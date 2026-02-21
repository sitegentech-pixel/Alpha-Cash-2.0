'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { BankCard } from '@/components/BankCard';
import { DateNavigation } from '@/components/DashboardControls';
import { ImportButton } from '@/components/ImportButton';
import { LayoutGrid, Loader2, Sparkles } from 'lucide-react';
import { TransactionService, Transaction, DashboardSummary } from '@/services/transactionService';
import AnalysisModal from '@/components/AnalysisModal';
import { ChatPage } from '@/components/chat/ChatPage';
import { useTransferAnalysis } from '@/hooks/useTransferAnalysis';
import { TransferAnalysisModal } from '@/components/TransferAnalysisModal';
import { Toaster } from 'sonner';

// New Components
import { KPISection } from '@/components/dashboard/KPISection';
import { BalanceEvolutionChart } from '@/components/dashboard/charts/BalanceEvolutionChart';
import { RevenueExpensesChart } from '@/components/dashboard/charts/RevenueExpensesChart';
import { CategoryDistributionChart } from '@/components/dashboard/charts/CategoryDistributionChart';
import { TransactionList } from '@/components/dashboard/TransactionList';
import { GoalsWidget } from '@/components/goals/GoalsWidget';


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

    // AI Chat Modal State
    const [isAIChatOpen, setIsAIChatOpen] = useState(false);

    // Chart State
    const [categoryType, setCategoryType] = useState<'CREDIT' | 'DEBIT'>('DEBIT');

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
    }, [fetchData]);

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
            const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
            const response = await fetch(`${API_URL}/analyze`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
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
        <main className="min-h-screen bg-gray-50/50 p-4 md:p-8">
            <div className="max-w-7xl mx-auto space-y-6">

                {/* 1. Header & Navigation */}
                <section className="flex flex-col lg:flex-row gap-6 justify-between items-end lg:items-center">
                    <div className="w-full lg:w-auto flex-1">
                        <section className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden min-h-[140px] flex flex-col justify-between">
                            <DateNavigation
                                currentDate={currentDate}
                                onPrevMonth={handlePrevMonth}
                                onNextMonth={handleNextMonth}
                                onJump={handleJumpMonth}
                                onAnalyze={handleAnalyze}
                            />
                        </section>
                    </div>

                    <div className="flex gap-4 items-center">
                        <button
                            onClick={() => setIsAIChatOpen(true)}
                            className="btn-ai-analyze flex items-center gap-2 px-5 py-3 rounded-xl text-white font-semibold text-sm transition-all hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0"
                            style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
                        >
                            <Sparkles size={18} />
                            Analisar com IA
                        </button>
                        <ImportButton onSuccess={fetchData} />
                    </div>
                </section>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-3xl text-sm animate-in fade-in slide-in-from-top-2">
                        {error}
                    </div>
                )}

                {/* 2. KPI Section */}
                <KPISection
                    previousBalance={summary?.previousBalance || 0}
                    monthRevenue={summary?.totalCredits || 0}
                    monthExpenses={summary?.totalDebits || 0}
                    currentBalance={summary?.balance || 0}
                    loading={loading}
                />

                {/* 3. Bank Cards (Grid) */}
                <section>
                    <div className="flex justify-between items-end mb-3 px-2">
                        <div className="flex items-center gap-2 text-gray-400">
                            <LayoutGrid size={16} />
                            <span className="text-xs font-bold uppercase tracking-widest">Minhas Contas</span>
                        </div>

                        <button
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

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {loading && !bankSummaries ? (
                            Array.from({ length: 2 }).map((_, i) => (
                                <div key={i} className="h-52 bg-gray-100 animate-pulse rounded-3xl" />
                            ))
                        ) : (
                            bankSummaries && Object.entries(bankSummaries).map(([bankName, summary]) => {
                                if (bankName !== 'nubank' && bankName !== 'picpay') return null;
                                return (
                                    <BankCard
                                        key={bankName}
                                        bankType={bankName as 'nubank' | 'picpay'}
                                        accountName={bankName === 'nubank' ? 'Nubank' : 'PicPay'}
                                        summary={summary as any}
                                    />
                                );
                            })
                        )}

                        {/* Empty State / Add Card Placeholder */}
                        <div className="h-52 flex flex-col items-center justify-center bg-gray-50/50 rounded-3xl border-2 border-dashed border-gray-200 hover:border-indigo-200 hover:bg-indigo-50/10 transition-colors group cursor-pointer">
                            <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                                <span className="text-2xl text-gray-300 group-hover:text-indigo-400">+</span>
                            </div>
                            <span className="text-sm font-medium text-gray-400 group-hover:text-indigo-500">Adicionar Banco</span>
                        </div>
                    </div>
                </section>

                {/* 4. Charts Grid (Main Content) */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-auto">
                    {/* Row 1: Balance Evolution (Full Width on Mobile, 8 cols on Desktop) */}
                    <div className="lg:col-span-8 h-[400px]">
                        <BalanceEvolutionChart
                            data={dailyEvolutionData}
                            initialBalance={summary?.previousBalance || 0}
                        />
                    </div>

                    {/* Row 1.2: Category Distribution and Goals Widget */}
                    <div className="lg:col-span-4 flex flex-col gap-6">
                        <div className="h-[400px]">
                            <CategoryDistributionChart
                                data={categoryDistributionData}
                                type={categoryType}
                                onTypeChange={setCategoryType}
                            />
                        </div>
                        <div className="flex-1 min-h-[400px]">
                            <GoalsWidget />
                        </div>
                    </div>


                    {/* Row 2: Revenue vs Expenses (Full Width) */}
                    {/* <div className="lg:col-span-12 h-[350px]">
                        <RevenueExpensesChart 
                            data={dailyEvolutionData} // It uses the same daily breakdown
                            totalRevenue={summary?.totalCredits || 0}
                            totalExpenses={summary?.totalDebits || 0}
                        />
                    </div> */}
                </section>

                {/* 5. Transaction List (Full Width) */}
                <section className="h-[600px]">
                    <TransactionList transactions={transactions} onSuccess={fetchData} />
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
                <ChatPage
                    isOpen={isAIChatOpen}
                    onClose={() => setIsAIChatOpen(false)}
                />
                <Toaster richColors position="top-center" closeButton />
            </div>
        </main>
    );
}
