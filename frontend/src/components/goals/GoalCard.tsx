'use client';

import { useState } from 'react';
import { TrendingUp, Calendar, DollarSign, MoreVertical, Edit, Trash2, Pause, Play, Target } from 'lucide-react';

interface Goal {
    id: string;
    title: string;
    description?: string;
    icon?: string;
    color?: string;
    type: string;
    target_amount: number;
    current_amount: number;
    monthly_contribution?: number;
    progress_percentage: number;
    remaining_amount: number;
    days_remaining?: number;
    months_to_complete?: number;
    status: 'active' | 'completed' | 'paused' | 'cancelled';
}

interface GoalCardProps {
    goal: Goal;
    onUpdate: () => void;
    onEdit?: (goal: Goal) => void;
    onDelete?: (id: string) => void;
    onContribute?: (goal: Goal) => void;
    onStatusChange?: (id: string, newStatus: string) => void;
}

export function GoalCard({ goal, onUpdate, onEdit, onDelete, onContribute, onStatusChange }: GoalCardProps) {
    const [showMenu, setShowMenu] = useState(false);

    const progressColor =
        goal.progress_percentage >= 80 ? 'bg-green-500' :
            goal.progress_percentage >= 50 ? 'bg-indigo-500' :
                goal.progress_percentage >= 25 ? 'bg-amber-500' : 'bg-slate-400';

    const formatCurrency = (value: number) =>
        new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

    return (
        <div
            className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-all p-6 border-l-4 group relative"
            style={{ borderLeftColor: goal.color || '#6366f1' }}
        >
            <div className="flex items-start justify-between gap-4">
                {/* Left Side */}
                <div className="flex items-start gap-4 flex-1">
                    {/* Icon */}
                    <div
                        className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                        style={{ backgroundColor: `${goal.color}15`, color: goal.color }}
                    >
                        {goal.icon || '🎯'}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                            <h3 className="text-xl font-bold truncate">{goal.title}</h3>
                            {goal.status === 'paused' && (
                                <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-bold uppercase rounded-md">
                                    Pausada
                                </span>
                            )}
                        </div>
                        {goal.description && (
                            <p className="text-sm text-slate-500 mb-4 line-clamp-1">{goal.description}</p>
                        )}

                        {/* Progress Bar */}
                        <div className="mb-4">
                            <div className="flex justify-between text-sm mb-1.5">
                                <span className="font-bold text-slate-900">
                                    {formatCurrency(goal.current_amount)}
                                </span>
                                <span className="text-slate-500">
                                    de {formatCurrency(goal.target_amount)}
                                </span>
                            </div>

                            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                    className={`h-full ${progressColor} transition-all duration-700 rounded-full`}
                                    style={{ width: `${Math.min(goal.progress_percentage, 100)}%` }}
                                />
                            </div>

                            <div className="flex justify-between text-[11px] font-medium text-slate-400 mt-1.5">
                                <span>{goal.progress_percentage.toFixed(0)}% concluído</span>
                                {goal.remaining_amount > 0 && (
                                    <span>Faltam {formatCurrency(goal.remaining_amount)}</span>
                                )}
                            </div>
                        </div>

                        {/* Stats Grid */}
                        <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
                            {goal.days_remaining !== undefined && goal.days_remaining > 0 && (
                                <div className="flex items-center gap-1.5 text-slate-600">
                                    <Calendar size={14} className="text-slate-400" />
                                    <span>{goal.days_remaining} dias restantes</span>
                                </div>
                            )}

                            {goal.monthly_contribution && goal.monthly_contribution > 0 && (
                                <div className="flex items-center gap-1.5 text-slate-600">
                                    <TrendingUp size={14} className="text-slate-400" />
                                    <span>{formatCurrency(goal.monthly_contribution)}/mês</span>
                                </div>
                            )}

                            {goal.months_to_complete !== undefined && goal.months_to_complete > 0 && (
                                <div className="flex items-center gap-1.5 text-indigo-600 font-medium">
                                    <Target size={14} />
                                    <span>~{goal.months_to_complete} meses p/ completar</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Side - Actions */}
                <div className="flex items-center gap-2">
                    {goal.status === 'active' && onContribute && (
                        <button
                            onClick={() => onContribute(goal)}
                            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-colors shadow-sm"
                        >
                            Contribuir
                        </button>
                    )}

                    <div className="relative">
                        <button
                            onClick={() => setShowMenu(!showMenu)}
                            className="p-2 hover:bg-slate-50 text-slate-400 hover:text-slate-600 rounded-xl transition-colors"
                        >
                            <MoreVertical size={20} />
                        </button>

                        {showMenu && (
                            <>
                                <div
                                    className="fixed inset-0 z-10"
                                    onClick={() => setShowMenu(false)}
                                />
                                <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-100 rounded-xl shadow-xl z-20 py-2 animate-in fade-in zoom-in duration-200">
                                    {onEdit && (
                                        <button
                                            onClick={() => { onEdit(goal); setShowMenu(false); }}
                                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                                        >
                                            <Edit size={16} /> Editar
                                        </button>
                                    )}
                                    {goal.status === 'active' && (
                                        <button
                                            onClick={() => { onStatusChange?.(goal.id, 'paused'); setShowMenu(false); }}
                                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                                        >
                                            <Pause size={16} /> Pausar
                                        </button>
                                    )}
                                    {goal.status === 'paused' && (
                                        <button
                                            onClick={() => { onStatusChange?.(goal.id, 'active'); setShowMenu(false); }}
                                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                                        >
                                            <Play size={16} /> Retomar
                                        </button>
                                    )}
                                    {onDelete && (
                                        <button
                                            onClick={() => { onDelete(goal.id); setShowMenu(false); }}
                                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                                        >
                                            <Trash2 size={16} /> Deletar
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* Visual Milestones */}
            <div className="mt-6 flex gap-1 items-center">
                {[25, 50, 75, 100].map(m => (
                    <div
                        key={m}
                        className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${goal.progress_percentage >= m
                            ? progressColor
                            : 'bg-slate-100'
                            }`}
                        title={`${m}% reached`}
                    />
                ))}
            </div>
        </div>
    );
}
