'use client';

import { useState, useEffect } from 'react';
import { Target, Send, Loader2, X } from 'lucide-react';

const QUESTIONS = []; // Mantido como array vazio para evitar erros de referência se houver, mas a lógica agora é dinâmica

export function WeeklyEngagementCard() {
    const [profile, setProfile] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [answer, setAnswer] = useState('');
    const [isVisible, setIsVisible] = useState(false);
    const [currentQuestion, setCurrentQuestion] = useState<any>(null);

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/profiles/me');

            if (!res.ok) {
                setLoading(false);
                return;
            }

            const data = await res.json();
            const userProfile = data.profile;

            setProfile(userProfile);

            // Checar se já passou 7 dias
            const lastEngagement = userProfile?.last_engagement_date ? new Date(userProfile.last_engagement_date) : null;
            const now = new Date();

            if (!lastEngagement || (now.getTime() - lastEngagement.getTime()) > 7 * 24 * 60 * 60 * 1000) {
                // Buscar uma pergunta dinâmica da IA
                try {
                    const qRes = await fetch('/api/profiles/generate-question');
                    const qData = await qRes.json();

                    if (qData.success && qData.question) {
                        setCurrentQuestion(qData.question);
                        setIsVisible(true);
                    }
                } catch (qErr) {
                    console.error('Error fetching dynamic question:', qErr);
                }
            }
        } catch (err) {
            console.error('Error fetching profile:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!answer.trim()) return;

        try {
            setSaving(true);

            const res = await fetch('/api/profiles/me', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ai_insights: {
                        [currentQuestion.key]: answer
                    },
                    update_engagement_date: true
                })
            });

            if (!res.ok) {
                const errText = await res.text();
                console.error('[WeeklyEngagementCard] Falha ao salvar:', res.status, errText);
                alert(`Ops! Ocorreu um erro ao salvar seu perfil financeiro (Status ${res.status}). Tente novamente.`);
                return;
            }

            setIsVisible(false);
        } catch (err) {
            console.error('Error saving insight:', err);
            alert('Não foi possível conectar ao servidor. Verifique sua conexão.');
        } finally {
            setSaving(false);
        }
    };

    if (loading || !isVisible) return null;

    return (
        <div className="bg-gradient-to-br from-[#6B4EFF] to-[#5A3EE0] rounded-2xl p-6 shadow-xl mb-8 relative text-white animate-in slide-in-from-top-4 fade-in">
            <button
                onClick={() => setIsVisible(false)}
                className="absolute top-4 right-4 text-white/70 hover:text-white transition-colors"
            >
                <X size={20} />
            </button>

            <div className="flex items-center gap-4 mb-4">
                <div className="bg-white/20 p-3 rounded-full">
                    <Target className="text-white" size={24} />
                </div>
                <div>
                    <h3 className="font-bold text-lg">Seu Perfil Financeiro</h3>
                    <p className="text-white/80 text-sm">Me ajude a conhecer você para insights mais precisos.</p>
                </div>
            </div>

            <div className="mt-4">
                <p className="font-semibold text-[15px] mb-3">{currentQuestion.question}</p>
                <div className="flex items-center gap-3">
                    <input
                        type="text"
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        placeholder={currentQuestion?.placeholder || "Ex: Quero financiar um apartamento no final do ano..."}
                        className="flex-1 min-w-0 bg-white/10 border border-white/20 rounded-xl px-4 py-2.5 text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-white/50 transition-all text-ellipsis"
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); }}
                    />
                    <button
                        onClick={handleSave}
                        disabled={saving || !answer.trim()}
                        className="bg-white text-[#6B4EFF] hover:bg-gray-50 px-5 py-2.5 rounded-xl font-bold transition-all shadow-sm active:scale-95 disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center shrink-0 w-12"
                    >
                        {saving ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                    </button>
                </div>
            </div>
        </div>
    );
}
