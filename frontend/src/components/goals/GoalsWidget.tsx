'use client';

import { useState, useEffect } from 'react';
import { Target, ChevronRight, Plus, Loader2 } from 'lucide-react';
import Link from 'next/link';

export function GoalsWidget() {
    const [goals, setGoals] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchGoals() {
            try {
                const response = await fetch('/api/goals?status=active');
                if (response.ok) {
                    const data = await response.json();
                    // Pegar apenas as 3 metas com maior progresso/proximidade
                    setGoals(data.goals?.slice(0, 3) || []);
                }
            } catch (error) {
                console.error('Erro ao carregar widget de metas:', error);
            } finally {
                setLoading(false);
            }
        }
        fetchGoals();
    }, []);

    if (loading) {
        return (
            <div className="bg-white rounded-3xl p-6 shadow-sm h-full flex flex-col justify-center items-center gap-3">
                <Loader2 className="animate-spin text-indigo-500" size={24} />
                <span className="text-sm font-medium text-slate-400">Carregando metas...</span>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-3xl p-6 shadow-sm h-full flex flex-col">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                    <div className="p-2 bg-[#A78BFA]/10 text-[#A78BFA] rounded-xl">
                        <Target size={18} />
                    </div>
                    <h3 className="font-bold text-[#1A1A2E]">Metas Ativas</h3>
                </div>
                <Link
                    href="/goals"
                    className="text-indigo-600 hover:text-indigo-700 font-bold text-xs flex items-center gap-1 group"
                >
                    Ver todas
                    <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                </Link>
            </div>

            <div className="space-y-5 flex-1">
                {goals.length > 0 ? (
                    goals.map((goal) => (
                        <div key={goal.id} className="space-y-2">
                            <div className="flex justify-between items-end">
                                <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-lg">{goal.icon || '🎯'}</span>
                                    <span className="text-sm font-bold text-slate-700 truncate">{goal.title}</span>
                                </div>
                                <span className="text-[11px] font-black text-slate-400 uppercase">
                                    {goal.progress_percentage.toFixed(0)}%
                                </span>
                            </div>
                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                    className="h-full transition-all duration-1000 rounded-full"
                                    style={{
                                        width: `${Math.min(goal.progress_percentage, 100)}%`,
                                        backgroundColor: goal.color || '#6366f1'
                                    }}
                                />
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="flex flex-col items-center justify-center py-6 text-center h-full">
                        <div className="w-14 h-14 bg-[#A78BFA]/10 rounded-full flex items-center justify-center mb-4">
                            <Target size={24} className="text-[#A78BFA]" />
                        </div>
                        <p className="text-sm font-medium text-gray-500 mb-6 max-w-[200px]">
                            Defina uma meta e acompanhe seu progresso
                        </p>
                        <Link
                            href="/goals"
                            className="bg-[#A78BFA] text-white px-6 py-2.5 rounded-full font-bold shadow-[0_4px_14px_rgba(167,139,250,0.4)] hover:scale-105 active:scale-95 transition-all text-xs tracking-tight"
                        >
                            + Nova Meta
                        </Link>
                    </div>
                )}
            </div>

            {goals.length > 0 && (
                <div className="mt-6 pt-5 border-t border-slate-50">
                    <Link
                        href="/goals"
                        className="w-full flex items-center justify-center gap-2 py-3 bg-slate-50 hover:bg-slate-100 rounded-2xl text-slate-600 text-xs font-bold transition-all"
                    >
                        <Plus size={14} /> Adicionar Nova Meta
                    </Link>
                </div>
            )}
        </div>
    );
}
