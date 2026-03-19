'use client';

import { useState, useEffect, useCallback } from 'react';
import { Star, RefreshCw, Download } from 'lucide-react';
import FeedbackTable, { type Feedback } from '@/components/admin/FeedbackTable';

export default function FeedbacksPage() {
    const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
    const [loading, setLoading] = useState(true);
    const [ratingFilter, setRatingFilter] = useState(0); // 0 = all
    const [error, setError] = useState<string | null>(null);

    const loadFeedbacks = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch('/api/admin/feedbacks', { cache: 'no-store' });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Erro ao carregar feedbacks');
            setFeedbacks(json.feedbacks || []);
        } catch (err: any) {
            console.error('Error loading feedbacks:', err);
            setError(err.message || 'Erro ao carregar feedbacks do banco de dados');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadFeedbacks();
    }, [loadFeedbacks]);


    function exportToCSV() {
        if (feedbacks.length === 0) return;
        const header = 'Nome,Email,Rating,Mensagem,Data';
        const rows = feedbacks.map((f) =>
            [`"${f.name}"`, `"${f.email}"`, f.rating, `"${f.message.replace(/"/g, '""')}"`, f.created_at].join(',')
        );
        const csv = [header, ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `feedbacks-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    const avgRating =
        feedbacks.length > 0
            ? (feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length).toFixed(1)
            : '—';

    const fiveStars = feedbacks.filter((f) => f.rating === 5).length;

    const filtered =
        ratingFilter === 0 ? feedbacks : feedbacks.filter((f) => f.rating === ratingFilter);

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Feedbacks</h1>
                    <p className="text-gray-500 mt-1 font-medium">
                        Avaliações e comentários dos usuários
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={exportToCSV}
                        disabled={feedbacks.length === 0}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all disabled:opacity-40"
                    >
                        <Download size={16} />
                        Exportar CSV
                    </button>
                    <button
                        onClick={loadFeedbacks}
                        disabled={loading}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all disabled:opacity-50"
                    >
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        Atualizar
                    </button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                    <p className="text-sm font-semibold text-gray-500 mb-1">Total de Feedbacks</p>
                    <p className="text-3xl font-black text-gray-900">{feedbacks.length}</p>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                    <p className="text-sm font-semibold text-gray-500 mb-1">Rating Médio</p>
                    <div className="flex items-center gap-2">
                        <p className="text-3xl font-black text-yellow-500">{avgRating}</p>
                        <Star size={22} className="fill-yellow-400 text-yellow-400" />
                    </div>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                    <p className="text-sm font-semibold text-gray-500 mb-1">5 Estrelas</p>
                    <p className="text-3xl font-black text-emerald-600">{fiveStars}</p>
                </div>
            </div>

            {/* Feedback List */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-200 flex items-center justify-between flex-wrap gap-3">
                    <p className="text-sm font-semibold text-gray-500">
                        {filtered.length} feedback{filtered.length !== 1 ? 's' : ''}
                    </p>
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                            Filtrar por:
                        </span>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => setRatingFilter(0)}
                                className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${
                                    ratingFilter === 0
                                        ? 'bg-gray-900 text-white'
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                Todos
                            </button>
                            {[5, 4, 3, 2, 1].map((r) => (
                                <button
                                    key={r}
                                    onClick={() => setRatingFilter(r)}
                                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-sm font-bold transition-all ${
                                        ratingFilter === r
                                            ? 'bg-yellow-400 text-yellow-900'
                                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    }`}
                                >
                                    {r}
                                    <Star size={12} className="fill-current" />
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {error ? (
                    <div className="py-20 text-center">
                        <p className="text-red-500 font-bold">Erro: {error}</p>
                        <p className="text-gray-500 text-sm mt-2">
                            Verifique se as políticas RLS estão aplicadas corretamente no banco.
                        </p>
                    </div>
                ) : loading ? (
                    <div className="py-20 flex justify-center">
                        <div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full" />
                    </div>
                ) : (
                    <FeedbackTable feedbacks={filtered} />
                )}
            </div>
        </div>
    );
}
