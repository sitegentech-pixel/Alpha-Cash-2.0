'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Plus, LayoutGrid, List, Sparkles, TrendingUp, Filter, AlertCircle, Loader2, Target, ArrowLeft } from 'lucide-react';
import { GoalCard } from '@/components/goals/GoalCard';
import { NewGoalModal } from '@/components/goals/NewGoalModal';
import { ContributeModal } from '@/components/goals/ContributeModal';
import { Toaster, toast } from 'sonner';

export default function GoalsPage() {
    const [goals, setGoals] = useState<any[]>([]);
    const [analysis, setAnalysis] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('active');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

    // Modals
    const [showNewGoal, setShowNewGoal] = useState(false);
    const [selectedGoal, setSelectedGoal] = useState<any>(null);
    const [showContribute, setShowContribute] = useState(false);

    const fetchGoals = useCallback(async () => {
        setLoading(true);
        try {
            const response = await fetch(`/api/goals?status=${filter}`);
            if (!response.ok) throw new Error('Erro ao buscar metas');
            const data = await response.json();
            setGoals(data.goals || []);
        } catch (error) {
            toast.error('Não foi possível carregar as metas');
        } finally {
            setLoading(false);
        }
    }, [filter]);

    const fetchAnalysis = useCallback(async () => {
        try {
            const response = await fetch('/api/goals/analyze');
            if (response.ok) {
                const data = await response.json();
                setAnalysis(data);
            }
        } catch (error) {
            console.error('Erro na análise IA:', error);
        }
    }, []);

    useEffect(() => {
        fetchGoals();
        fetchAnalysis();
    }, [fetchGoals, fetchAnalysis]);

    const handleDeleteGoal = async (id: string) => {
        if (!confirm('Tem certeza que deseja excluir esta meta?')) return;
        try {
            const response = await fetch(`/api/goals/${id}`, { method: 'DELETE' });
            if (!response.ok) throw new Error('Erro ao deletar');
            toast.success('Meta removida');
            fetchGoals();
        } catch (error) {
            toast.error('Erro ao deletar meta');
        }
    };

    const handleContribute = (goal: any) => {
        setSelectedGoal(goal);
        setShowContribute(true);
    };

    const handleStatusChange = async (id: string, status: string) => {
        try {
            const response = await fetch(`/api/goals/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
            });
            if (!response.ok) throw new Error('Erro ao atualizar status');
            toast.success(`Meta ${status === 'paused' ? 'pausada' : 'retomada'}`);
            fetchGoals();
        } catch (error) {
            toast.error('Erro ao atualizar meta');
        }
    };

    const totalTarget = goals.reduce((sum, g) => sum + g.target_amount, 0);
    const totalSaved = goals.reduce((sum, g) => sum + g.current_amount, 0);
    const overallProgress = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;

    return (
        <main className="min-h-screen bg-[#F8FAFC] pb-20">
            {/* Header Section */}
            <div className="bg-white border-b border-slate-200 sticky top-0 z-30">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <Link
                                href="/dashboard"
                                className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-500 hover:text-slate-900"
                                title="Voltar para Dashboard"
                            >
                                <ArrowLeft size={24} />
                            </Link>
                            <div>
                                <h1 className="text-3xl font-black text-slate-900 tracking-tight">Metas Financeiras</h1>
                                <p className="text-slate-500 font-medium">Transforme seus sonhos em planos executáveis</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setShowNewGoal(true)}
                                className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold hover:bg-slate-800 transition-all shadow-lg shadow-slate-200 active:scale-95"
                            >
                                <Plus size={20} /> Nova Meta
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">

                {/* Top Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white p-6 rounded-[24px] border border-slate-100 shadow-sm overflow-hidden relative group">
                        <div className="flex justify-between items-center mb-4">
                            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                                <Target size={24} />
                            </div>
                            <span className="text-2xl font-black text-slate-900">{overallProgress.toFixed(1)}%</span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Progresso Geral</h3>
                        <p className="text-xl font-bold text-slate-900 mt-1">Conquistado</p>
                        <div className="mt-4 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${overallProgress}%` }} />
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-[24px] border border-slate-100 shadow-sm">
                        <div className="p-3 bg-green-50 text-green-600 rounded-xl w-fit mb-4">
                            <TrendingUp size={24} />
                        </div>
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Total Acumulado</h3>
                        <p className="text-3xl font-black text-slate-900 mt-1">
                            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalSaved)}
                        </p>
                    </div>

                    <div className="bg-indigo-600 p-6 rounded-[24px] shadow-xl text-white relative overflow-hidden group">
                        <Sparkles className="absolute -right-4 -top-4 text-indigo-400 opacity-30 rotate-12 group-hover:scale-150 transition-transform duration-700" size={120} />
                        <div className="relative z-10">
                            <div className="p-2 bg-indigo-500 rounded-lg w-fit mb-4">
                                <Sparkles size={20} />
                            </div>
                            <h3 className="text-sm font-bold text-indigo-100 uppercase tracking-wider">Análise do Oráculo</h3>
                            <p className="text-sm font-medium mt-2 leading-relaxed opacity-90">
                                {analysis?.monthlySurplus > 0
                                    ? `Seu fôlego mensal é de R$ ${analysis.monthlySurplus.toFixed(2)}. Com este ritmo, você pode acelerar algumas metas.`
                                    : "Seu orçamento atual está apertado. Priorize metas essenciais ou de menor valor primeiro."}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Controls & Filters */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                    <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl">
                        {['active', 'completed', 'paused'].map((s) => (
                            <button
                                key={s}
                                onClick={() => setFilter(s)}
                                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${filter === s
                                    ? 'bg-white text-slate-900 shadow-sm'
                                    : 'text-slate-400 hover:text-slate-600'
                                    }`}
                            >
                                {s === 'active' ? 'Ativas' : s === 'completed' ? 'Concluídas' : 'Pausadas'}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded-lg ${viewMode === 'grid' ? 'bg-slate-100 text-slate-900' : 'text-slate-400'}`}
                        >
                            <LayoutGrid size={20} />
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded-lg ${viewMode === 'list' ? 'bg-slate-100 text-slate-900' : 'text-slate-400'}`}
                        >
                            <List size={20} />
                        </button>
                    </div>
                </div>

                {/* AI Insight Bar */}
                {analysis?.analyses?.some((a: any) => a.status === 'at_risk') && (
                    <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex items-center gap-4 text-amber-800 animate-pulse">
                        <AlertCircle className="text-amber-500 shrink-0" size={24} />
                        <div className="text-sm">
                            <span className="font-bold">Atenção Necessária:</span> {analysis.analyses.find((a: any) => a.status === 'at_risk').recommendation}
                        </div>
                    </div>
                )}

                {/* Goals Grid */}
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-4">
                        <Loader2 className="animate-spin text-indigo-500" size={40} />
                        <p className="text-slate-400 font-medium">Sincronizando seus sonhos...</p>
                    </div>
                ) : goals.length > 0 ? (
                    <div className={viewMode === 'grid'
                        ? "grid grid-cols-1 md:grid-cols-2 gap-6"
                        : "flex flex-col gap-4"
                    }>
                        {goals.map((goal) => (
                            <GoalCard
                                key={goal.id}
                                goal={goal}
                                onUpdate={fetchGoals}
                                onDelete={handleDeleteGoal}
                                onContribute={handleContribute}
                                onStatusChange={handleStatusChange}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-32 bg-white rounded-[32px] border-2 border-dashed border-slate-200">
                        <div className="w-20 h-20 bg-slate-50 rounded-3xl flex items-center justify-center text-3xl mb-6">🎯</div>
                        <h3 className="text-xl font-bold text-slate-900">Nenhuma meta {filter === 'active' ? 'ativa' : filter}</h3>
                        <p className="text-slate-500 mt-2 max-w-xs text-center">
                            Você ainda não tem metas {filter}. Que tal começar planejando seu próximo grande objetivo?
                        </p>
                        <button
                            onClick={() => setShowNewGoal(true)}
                            className="mt-8 px-8 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                        >
                            Criar Primeira Meta
                        </button>
                    </div>
                )}
            </div>

            {/* Modals */}
            {showNewGoal && (
                <NewGoalModal
                    onClose={() => setShowNewGoal(false)}
                    onSuccess={() => { setShowNewGoal(false); fetchGoals(); fetchAnalysis(); }}
                />
            )}

            {showContribute && selectedGoal && (
                <ContributeModal
                    goal={selectedGoal}
                    onClose={() => setShowContribute(false)}
                    onSuccess={() => { setShowContribute(false); fetchGoals(); fetchAnalysis(); }}
                />
            )}

            <Toaster richColors position="bottom-right" />
        </main>
    );
}
