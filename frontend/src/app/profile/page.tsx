'use client';

import React, { useState, useEffect } from 'react';
import { User, Sparkles, Loader2, Save, History, Edit3, X, CheckCircle2, ArrowLeft, Brain, Clock, Mail, LogOut } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/hooks/use-auth';
import { supabase } from '@/lib/supabase';

interface UserProfile {
    user_id: string;
    full_name?: string;
    ai_insights?: Record<string, string>;
}

interface AIQuestion {
    id: string;
    question: string;
    answer: string | null;
    status: 'pending' | 'answered';
    created_at: string;
}

export default function ProfilePage() {
    const router = useRouter();
    const { user } = useAuth();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [history, setHistory] = useState<AIQuestion[]>([]);
    const [loading, setLoading] = useState(true);

    // Edit Form State
    const [name, setName] = useState('');
    const [savingName, setSavingName] = useState(false);

    // Edit History state
    const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
    const [editAnswer, setEditAnswer] = useState('');
    const [savingAnswer, setSavingAnswer] = useState<string | null>(null);

    useEffect(() => {
        fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [profileRes, historyRes] = await Promise.all([
                fetch('/api/profiles/me'),
                fetch('/api/profiles/history')
            ]);

            if (profileRes.ok) {
                const data = await profileRes.json();
                setProfile(data.profile);
                // Use profile name, or fall back to auth user metadata (set on signup)
                const profileName = data.profile?.full_name || '';
                const authName = user?.user_metadata?.full_name || user?.user_metadata?.name || '';
                setName(profileName || authName);
            }

            if (historyRes.ok) {
                const data = await historyRes.json();
                setHistory(data.history || []);
            }
        } catch (error) {
            console.error('Error fetching profile data:', error);
            toast.error('Erro ao buscar dados do perfil.');
        } finally {
            setLoading(false);
        }
    };

    const handleSaveName = async () => {
        setSavingName(true);
        try {
            const res = await fetch('/api/profiles/me', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ full_name: name })
            });

            if (!res.ok) throw new Error('Falha ao atualizar nome');
            toast.success('Perfil atualizado com sucesso!');
        } catch (error) {
            toast.error('Não foi possível salvar as alterações.');
        } finally {
            setSavingName(false);
        }
    };

    const handleSaveAnswer = async (id: string) => {
        if (!editAnswer.trim()) return;
        setSavingAnswer(id);
        try {
            const res = await fetch(`/api/profiles/history/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ answer: editAnswer })
            });

            if (!res.ok) throw new Error('Falha ao atualizar resposta');

            // Update local state
            setHistory(prev => prev.map(q => q.id === id ? { ...q, answer: editAnswer, status: 'answered' } : q));
            setEditingQuestionId(null);
            toast.success('Resposta atualizada. A IA foi ajustada!');
        } catch (error) {
            toast.error('Erro ao salvar resposta.');
        } finally {
            setSavingAnswer(null);
        }
    };

    const startEditing = (question: AIQuestion) => {
        setEditingQuestionId(question.id);
        setEditAnswer(question.answer || '');
    };

    const handleSignOut = async () => {
        await supabase.auth.signOut();
        router.push('/login');
    };

    return (
        <main className="min-h-screen bg-[#F5F5F7] px-4 md:px-6 lg:px-8 py-6">
            {/* Topbar */}
            <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                    <Link
                        href="/dashboard"
                        className="p-2 bg-white rounded-full shadow-sm text-gray-400 hover:text-[#8B5CF6] transition-all"
                    >
                        <ArrowLeft size={20} />
                    </Link>
                    <div>
                        <h1 className="text-xl font-bold text-[#1A1A2E]">Meu Perfil</h1>
                        <p className="text-xs text-gray-400">Personalize seus dados para uma análise mais precisa</p>
                    </div>
                </div>
                {/* Lado direito vazio conforme instrução */}
                <div />
            </div>

            {loading ? (
                <div className="flex items-center justify-center p-20">
                    <Loader2 className="animate-spin text-[#8B5CF6]" size={40} />
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                    {/* Coluna Esquerda: Sessão Pessoal e Info (Desktop: col-span-1) */}
                    <div className="lg:col-span-1 space-y-6 flex flex-col">
                        {/* Card Pessoal */}
                        <section className="bg-white rounded-2xl shadow-sm p-6 order-1">
                            <div className="flex items-center justify-between gap-3 mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="bg-[#EDE9FE] text-[#8B5CF6] rounded-xl p-2 w-fit">
                                        <User size={20} />
                                    </div>
                                    <h2 className="font-semibold text-[#1A1A2E]">Pessoal</h2>
                                </div>
                                <button
                                    onClick={handleSignOut}
                                    title="Trocar de conta"
                                    className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 transition-colors font-medium"
                                >
                                    <LogOut size={14} />
                                    Trocar de conta
                                </button>
                            </div>

                            <div className="space-y-4">
                                {/* Email (read-only) */}
                                <div>
                                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 block">
                                        E-mail
                                    </label>
                                    <div className="flex items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
                                        <Mail size={14} className="text-gray-400 shrink-0" />
                                        <span className="text-sm text-gray-500 truncate">
                                            {user?.email || '—'}
                                        </span>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 block">
                                        Como devemos te chamar?
                                    </label>
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Seu nome completo"
                                        className="rounded-xl border border-gray-200 px-4 py-3 text-sm w-full focus:ring-2 focus:ring-[#A78BFA]/20 focus:border-[#A78BFA] transition-all outline-none"
                                    />
                                </div>

                                <button
                                    onClick={handleSaveName}
                                    disabled={savingName || name === (profile?.full_name || '')}
                                    className={`w-full md:w-fit rounded-full px-6 py-2 text-sm font-medium transition-all ${savingName || name === (profile?.full_name || '')
                                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                            : 'bg-[#8B5CF6] text-white shadow-[0_4px_14px_rgba(139,92,246,0.3)] hover:bg-[#7C3AED] hover:-translate-y-0.5'
                                        }`}
                                >
                                    {savingName ? (
                                        <div className="flex items-center gap-2">
                                            <Loader2 size={16} className="animate-spin" />
                                            <span>Salvando...</span>
                                        </div>
                                    ) : (
                                        'Salvar Alterações'
                                    )}
                                </button>
                            </div>
                        </section>

                        {/* Card Inteligência Privada */}
                        <section className="bg-white rounded-2xl shadow-sm p-6 order-3 lg:order-2">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="bg-[#EDE9FE] text-[#8B5CF6] rounded-xl p-2 w-fit">
                                    <Sparkles size={20} />
                                </div>
                                <h2 className="font-semibold text-[#1A1A2E]">Inteligência Privada</h2>
                            </div>
                            <p className="text-sm text-gray-500 leading-relaxed italic">
                                A Alpha AI usa o seu histórico de Deep Dive para construir um modelo neural exclusivo sobre suas metas e intenções. Quanto mais você responde, mais cirúrgica ela se torna.
                            </p>

                            <div className="border-t border-gray-50 mt-4 pt-4 flex items-center gap-2">
                                <Brain size={14} className="text-[#A78BFA]" />
                                <span className="text-xs text-gray-400">Modelo atualizado com cada resposta</span>
                            </div>
                        </section>
                    </div>

                    {/* Coluna Direita: Histórico Deep Dive (Desktop: col-span-2) */}
                    <div className="lg:col-span-2 order-2 lg:order-3">
                        <div className="bg-white rounded-2xl shadow-sm p-6 min-h-full">
                            <div className="flex items-center justify-between mb-8">
                                <div className="flex items-center gap-3">
                                    <History size={22} className="text-[#8B5CF6]" />
                                    <h2 className="font-semibold text-[#1A1A2E] text-lg">Histórico de Análises</h2>
                                </div>
                                <div className="bg-[#EDE9FE] text-[#8B5CF6] text-xs font-bold rounded-full px-3 py-1">
                                    {history.length} {history.length === 1 ? 'registro' : 'registros'}
                                </div>
                            </div>

                            <div className="space-y-4">
                                {history.length === 0 ? (
                                    <div className="py-20 flex flex-col items-center text-center">
                                        <div className="bg-gray-50 rounded-full p-4 mb-4">
                                            <History size={32} className="text-[#A78BFA]" />
                                        </div>
                                        <h3 className="font-medium text-[#1A1A2E]">Nenhuma análise registrada ainda</h3>
                                        <p className="text-xs text-gray-400 mt-1">Complete o Deep Dive para enriquecer seu perfil</p>
                                    </div>
                                ) : (
                                    history.map((item) => (
                                        <div
                                            key={item.id}
                                            className={`rounded-2xl p-4 transition-all ${item.status === 'answered'
                                                    ? 'bg-white border border-gray-100 hover:shadow-sm'
                                                    : 'bg-[#FFFBEB] border border-amber-100'
                                                }`}
                                        >
                                            <div className="flex justify-between items-start gap-4 mb-3">
                                                <p className="text-sm font-medium text-[#1A1A2E] leading-relaxed">
                                                    {item.question}
                                                </p>
                                                {item.status === 'answered' ? (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#10B981] bg-[#F0FDF4] rounded-full px-2 py-0.5 uppercase tracking-tight">
                                                        <CheckCircle2 size={12} /> Respondido
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-500 bg-amber-50 rounded-full px-2 py-0.5 uppercase tracking-tight">
                                                        <Clock size={12} /> Pendente
                                                    </span>
                                                )}
                                            </div>

                                            {editingQuestionId === item.id ? (
                                                <div className="space-y-3 mt-4 animate-in fade-in slide-in-from-top-1 duration-200">
                                                    <textarea
                                                        autoFocus
                                                        value={editAnswer}
                                                        onChange={(e) => setEditAnswer(e.target.value)}
                                                        className="w-full p-4 text-sm bg-white border border-[#A78BFA]/30 rounded-xl focus:ring-2 focus:ring-[#A78BFA]/20 outline-none resize-none min-h-[120px] shadow-sm"
                                                    />
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            onClick={() => setEditingQuestionId(null)}
                                                            className="px-4 py-2 text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors"
                                                        >
                                                            Cancelar
                                                        </button>
                                                        <button
                                                            onClick={() => handleSaveAnswer(item.id)}
                                                            disabled={savingAnswer === item.id || !editAnswer.trim()}
                                                            className="flex items-center gap-2 px-6 py-2 text-sm font-bold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] rounded-full shadow-md disabled:opacity-50 transition-all"
                                                        >
                                                            {savingAnswer === item.id ? <Loader2 size={16} className="animate-spin" /> : 'Salvar Resposta'}
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="relative group">
                                                    {item.answer ? (
                                                        <div className="px-3 py-2 bg-[#F5F5F7] rounded-xl text-sm text-gray-600 mt-2">
                                                            <p className="whitespace-pre-wrap">{item.answer}</p>
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs italic text-gray-400 mt-2">
                                                            Aguardando resposta no painel principal...
                                                        </p>
                                                    )}

                                                    {item.status === 'answered' && (
                                                        <button
                                                            onClick={() => startEditing(item)}
                                                            className="mt-2 text-xs text-[#8B5CF6] font-semibold hover:underline flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                        >
                                                            <Edit3 size={12} /> Editar Resposta
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>

                </div>
            )}
            <Toaster richColors position="top-center" closeButton />
        </main>
    );
}
