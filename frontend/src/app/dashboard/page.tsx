'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { BankCard } from '@/components/BankCard';
import { DateNavigation, SummaryIndicator } from '@/components/DashboardControls';
import { TransactionTable } from '@/components/TransactionTable';
import { DailyFlowChart } from '@/components/DailyFlowChart';
import { ImportButton } from '@/components/ImportButton';
import { LayoutGrid, List, Loader2 } from 'lucide-react';
import { TransactionService, Transaction, DashboardSummary } from '@/services/transactionService';
import AnalysisModal from '@/components/AnalysisModal';

export default function DashboardPage() {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [summary, setSummary] = useState<DashboardSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // AI Analysis State
    const [isAnalysisOpen, setIsAnalysisOpen] = useState(false);
    const [analysisContent, setAnalysisContent] = useState<string | null>(null);
    const [analysisLoading, setAnalysisLoading] = useState(false);
    const [analysisError, setAnalysisError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const year = currentDate.getFullYear();
            const month = String(currentDate.getMonth() + 1).padStart(2, '0');
            const monthParam = `${year}-${month}`;

            // Fetch from new optimized dashboard API
            const response = await fetch(`/api/dashboard?month=${monthParam}`);

            if (!response.ok) {
                throw new Error('Failed to fetch dashboard data');
            }

            const data = await response.json();

            // Update summary with new structure
            setSummary({
                totalCredits: data.monthCredits,
                totalDebits: data.monthDebits,
                balance: data.totalBalance,
                previousBalance: data.previousBalance,
                accounts: [] // Will be populated from transactions if needed
            });

            setTransactions(data.transactions || []);
        } catch (err: any) {
            console.error('Error fetching dashboard data:', err);
            setError('Falha ao carregar dados. Verifique a conexão com o banco.');
        } finally {
            setLoading(false);
        }
    }, [currentDate]);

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

    // Preparar dados para o gráfico (agrupar por dia)
    const chartData = React.useMemo(() => {
        const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
        const data = Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const dayStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

            const dayTransactions = transactions.filter(t => t.date === dayStr);
            const entries = dayTransactions
                .filter(t => t.type === 'CREDIT')
                .reduce((sum, t) => sum + Number(t.amount), 0);
            const exits = dayTransactions
                .filter(t => t.type === 'DEBIT')
                .reduce((sum, t) => sum + Number(t.amount), 0);

            return {
                date: dayStr,
                entries,
                exits
            };
        });
        return data;
    }, [transactions, currentDate]);

    return (
        <main className="min-h-screen bg-gray-50/50 p-4 md:p-8">
            <div className="max-w-7xl mx-auto space-y-8">

                {/* Header & Date Navigation */}
                <section>
                    <div className="flex items-center gap-2 text-gray-400 mb-1">
                        <LayoutGrid size={16} />
                        <span className="text-xs font-bold uppercase tracking-widest">Contas Bancárias</span>
                    </div>
                    <section className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden min-h-[160px]">
                        <DateNavigation
                            currentDate={currentDate}
                            onPrevMonth={handlePrevMonth}
                            onNextMonth={handleNextMonth}
                            onJump={handleJumpMonth}
                            onAnalyze={handleAnalyze}
                        />
                        <div className="h-[250px] flex items-center justify-center border-t border-gray-50 bg-gray-50/30">
                            <ImportButton onSuccess={fetchData} />
                        </div>
                    </section>
                </section>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-3xl text-sm">
                        {error}
                    </div>
                )}

                {/* Bank Cards Grid */}
                <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 min-h-[200px]">
                    {loading && !summary ? (
                        Array.from({ length: 2 }).map((_, i) => (
                            <div key={i} className="h-48 bg-gray-100 animate-pulse rounded-3xl" />
                        ))
                    ) : (
                        summary?.accounts.map((acc, index) => (
                            <BankCard
                                key={index}
                                bankType={acc.bankType}
                                accountName={acc.name}
                                balance={acc.balance}
                                creditTotal={acc.credits}
                                debitTotal={acc.debits}
                            />
                        ))
                    )}

                    <div className="h-48 flex items-center justify-center bg-gray-50/50 rounded-3xl border border-dashed border-gray-200">
                        <ImportButton onSuccess={fetchData} />
                    </div>
                </section>

                {/* Summary Indicators */}
                <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 min-h-[160px]">
                    {summary?.previousBalance !== undefined && summary.previousBalance !== 0 && (
                        <SummaryIndicator
                            label="Saldo Anterior"
                            value={summary.previousBalance}
                            percentage={0}
                            type={summary.previousBalance >= 0 ? 'positive' : 'negative'}
                        />
                    )}
                    <SummaryIndicator
                        label="Entradas do Mês"
                        value={summary?.totalCredits || 0}
                        percentage={0} // TODO: Cálculo comparativo
                        type="positive"
                    />
                    <SummaryIndicator
                        label="Saídas do Mês"
                        value={summary?.totalDebits || 0}
                        percentage={0}
                        type="negative"
                    />
                    <SummaryIndicator
                        label="Saldo Atual"
                        value={summary?.balance || 0}
                        percentage={0}
                        type={summary?.balance && summary.balance >= 0 ? 'positive' : 'negative'}
                    />
                </section>

                {/* Charts & Table Grid */}
                <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-8">
                        <DailyFlowChart data={chartData} />
                        <div>
                            <div className="flex items-center gap-2 text-gray-400 mb-4 px-2">
                                <List size={16} />
                                <span className="text-xs font-bold uppercase tracking-widest">Últimas Transações</span>
                                {loading && <Loader2 className="animate-spin ml-auto" size={16} />}
                            </div>
                            <TransactionTable transactions={transactions} />
                        </div>
                    </div>

                    {/* Right Sidebar / Additional Info */}
                    <div className="space-y-8">
                        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                            <h3 className="text-lg font-bold text-gray-800 mb-4">Distribuição por Categoria</h3>
                            <div className="aspect-square bg-gray-50 rounded-2xl flex items-center justify-center border border-dashed border-gray-200">
                                <span className="text-xs text-gray-400">Gráfico de Rosca em breve</span>
                            </div>
                        </div>

                        <div className="bg-indigo-600 p-6 rounded-3xl text-white shadow-lg shadow-indigo-100 relative overflow-hidden group">
                            <div className="relative z-10">
                                <h3 className="text-lg font-bold mb-2">Alpha Cash Plus</h3>
                                <p className="text-sm text-indigo-100 mb-4 opacity-80">Desbloqueie análises preditivas avançadas com o poder do Gemini.</p>
                                <button className="bg-white text-indigo-600 px-4 py-2 rounded-xl text-xs font-bold hover:bg-indigo-50 transition-colors">
                                    Saiba mais
                                </button>
                            </div>
                            <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-indigo-500 rounded-full opacity-20 group-hover:scale-110 transition-transform" />
                        </div>
                    </div>
                </section>

                <AnalysisModal
                    isOpen={isAnalysisOpen}
                    onClose={() => setIsAnalysisOpen(false)}
                    content={analysisContent}
                    isLoading={analysisLoading}
                    error={analysisError}
                />
            </div>
        </main>
    );
}
