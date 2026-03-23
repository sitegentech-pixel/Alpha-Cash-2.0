'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Mail, AlertCircle, Loader2, CheckCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { NavbarLogo } from '@/components/AlphaCashLogo';
import { Syne, DM_Sans } from 'next/font/google';

const syne = Syne({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-syne' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-dm-sans' });

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/reset-password`,
            });
            if (error) throw error;
            setSent(true);
        } catch (error: any) {
            setError(error.message || 'Erro ao enviar email de redefinição');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className={`${syne.variable} ${dmSans.variable}`}
            style={{ minHeight: '100vh', display: 'flex', fontFamily: 'var(--font-dm-sans), system-ui, sans-serif' }}
        >
            <style>{`
                @keyframes authFadeUp {
                    from { opacity: 0; transform: translateY(14px); }
                    to   { opacity: 1; transform: translateY(0); }
                }
                .af1 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.05s both; }
                .af2 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.13s both; }
                .af3 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.21s both; }
                .af4 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.29s both; }
                .af5 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.37s both; }

                .auth-input {
                    width: 100%;
                    padding: 0.875rem 1rem 0.875rem 2.625rem;
                    background: #F7F8FC;
                    border: 1.5px solid #E4E7EF;
                    border-radius: 10px;
                    font-family: var(--font-dm-sans), system-ui, sans-serif;
                    font-size: 0.9375rem;
                    font-weight: 500;
                    color: #0F1623;
                    outline: none;
                    transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
                    box-sizing: border-box;
                }
                .auth-input:focus {
                    background: #fff;
                    border-color: #6366f1;
                    box-shadow: 0 0 0 3px rgba(99,102,241,0.13);
                }
                .auth-input::placeholder { color: #9CA3AF; font-weight: 400; }

                .auth-btn {
                    width: 100%;
                    padding: 0.9375rem 1.5rem;
                    background: #4f46e5;
                    color: #fff;
                    border: none;
                    border-radius: 10px;
                    font-family: var(--font-syne), system-ui, sans-serif;
                    font-weight: 800;
                    font-size: 1rem;
                    letter-spacing: 0.02em;
                    cursor: pointer;
                    transition: background 0.2s, transform 0.15s, box-shadow 0.2s;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 0.5rem;
                }
                .auth-btn:hover:not(:disabled) {
                    background: #4338ca;
                    box-shadow: 0 8px 24px rgba(79,70,229,0.32);
                    transform: translateY(-1px);
                }
                .auth-btn:active:not(:disabled) { transform: translateY(0); box-shadow: none; }
                .auth-btn:disabled { opacity: 0.55; cursor: not-allowed; }

                .brand-dots {
                    background-image: radial-gradient(circle, rgba(167,139,250,0.22) 1.5px, transparent 1.5px);
                    background-size: 28px 28px;
                }
                .glass-card {
                    background: rgba(255,255,255,0.055);
                    border: 1px solid rgba(255,255,255,0.09);
                    border-radius: 12px;
                    padding: 1rem 1.125rem;
                    backdrop-filter: blur(8px);
                }
                .back-link {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.375rem;
                    font-size: 0.875rem;
                    font-weight: 600;
                    color: #6B7280;
                    text-decoration: none;
                    transition: color 0.15s;
                }
                .back-link:hover { color: #6366f1; }

                @keyframes successPop {
                    0%   { transform: scale(0.5); opacity: 0; }
                    60%  { transform: scale(1.1); }
                    100% { transform: scale(1); opacity: 1; }
                }
                .success-icon { animation: successPop 0.5s cubic-bezier(0.22,1,0.36,1) 0.1s both; }

                @media (max-width: 768px) {
                    .brand-panel { display: none !important; }
                }
            `}</style>

            {/* ─── Brand Panel ─── */}
            <div
                className="brand-panel brand-dots"
                style={{
                    width: '42%',
                    minHeight: '100vh',
                    background: 'linear-gradient(150deg, #0D0F1C 0%, #161030 55%, #0D0F1C 100%)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    padding: '2.5rem',
                    position: 'relative',
                    overflow: 'hidden',
                    flexShrink: 0,
                }}
            >
                <div style={{ position: 'absolute', top: '12%', left: '10%', width: '320px', height: '320px', background: 'radial-gradient(circle, rgba(99,102,241,0.18) 0%, transparent 70%)', pointerEvents: 'none' }} />
                <div style={{ position: 'absolute', bottom: '15%', right: '-8%', width: '260px', height: '260px', background: 'radial-gradient(circle, rgba(139,92,246,0.14) 0%, transparent 70%)', pointerEvents: 'none' }} />

                <div><NavbarLogo theme="dark" /></div>

                <div>
                    <svg viewBox="0 0 220 52" fill="none" style={{ width: '180px', marginBottom: '1.5rem', opacity: 0.7 }}>
                        <path
                            d="M0,36 L32,36 L44,10 L56,44 L68,28 L82,36 L104,36 L122,4 L140,44 L152,36 L168,20 L184,36 L220,36"
                            stroke="#A78BFA"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>

                    <p style={{ fontFamily: 'var(--font-syne)', fontSize: '1.8rem', fontWeight: 800, color: '#fff', lineHeight: 1.2, marginBottom: '1.75rem', maxWidth: '260px' }}>
                        Recuperar<br />acesso à sua<br />
                        <span style={{ color: '#A78BFA' }}>conta.</span>
                    </p>

                    <div className="glass-card">
                        <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.45)', marginBottom: '0.375rem', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Segurança</div>
                        <div style={{ fontSize: '0.875rem', color: '#C4B5FD', fontWeight: 600, fontFamily: 'var(--font-syne)' }}>
                            Link de redefinição válido por 1 hora
                        </div>
                    </div>
                </div>

                <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.25)' }}>
                    © 2026 Alpha Cash · Gratuito
                </div>
            </div>

            {/* ─── Form Panel ─── */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', background: '#fff' }}>
                <div style={{ width: '100%', maxWidth: '380px' }}>

                    {sent ? (
                        <div style={{ textAlign: 'center' }}>
                            <div className="success-icon" style={{ width: '72px', height: '72px', background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                                <CheckCircle size={36} style={{ color: '#10B981' }} />
                            </div>
                            <h2 className="af2" style={{ fontFamily: 'var(--font-syne)', fontSize: '1.75rem', fontWeight: 800, color: '#0F1623', marginBottom: '0.5rem' }}>
                                Email enviado!
                            </h2>
                            <p className="af3" style={{ color: '#6B7280', fontSize: '0.9375rem', marginBottom: '0.5rem' }}>
                                Enviamos um link de redefinição para
                            </p>
                            <p className="af3" style={{ color: '#4f46e5', fontWeight: 700, fontSize: '0.9375rem', marginBottom: '1.5rem', wordBreak: 'break-all' }}>
                                {email}
                            </p>
                            <p className="af4" style={{ fontSize: '0.85rem', color: '#9CA3AF', marginBottom: '2rem' }}>
                                Verifique sua caixa de entrada e spam. O link expira em 1 hora.
                            </p>
                            <Link href="/login" className="back-link" style={{ justifyContent: 'center', display: 'flex' }}>
                                <ArrowLeft size={15} />
                                Voltar para o login
                            </Link>
                        </div>
                    ) : (
                        <>
                            <div className="af1" style={{ marginBottom: '0.75rem' }}>
                                <Link href="/login" className="back-link">
                                    <ArrowLeft size={15} />
                                    Voltar para o login
                                </Link>
                            </div>

                            <div className="af2" style={{ marginBottom: '2rem' }}>
                                <h1 style={{ fontFamily: 'var(--font-syne)', fontWeight: 800, fontSize: '2rem', color: '#0F1623', marginBottom: '0.375rem', lineHeight: 1.1 }}>
                                    Esqueceu a senha?
                                </h1>
                                <p style={{ fontSize: '0.9375rem', color: '#6B7280' }}>
                                    Informe seu email e enviaremos um link de redefinição.
                                </p>
                            </div>

                            {error && (
                                <div className="af1" style={{ marginBottom: '1.25rem', padding: '0.875rem 1rem', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', display: 'flex', alignItems: 'flex-start', gap: '0.625rem' }}>
                                    <AlertCircle size={17} style={{ color: '#DC2626', flexShrink: 0, marginTop: '1px' }} />
                                    <p style={{ fontSize: '0.875rem', color: '#B91C1C', fontWeight: 500, margin: 0 }}>{error}</p>
                                </div>
                            )}

                            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
                                <div className="af3">
                                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#374151', marginBottom: '0.5rem', letterSpacing: '0.01em' }}>
                                        Email da conta
                                    </label>
                                    <div style={{ position: 'relative' }}>
                                        <Mail size={16} style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', pointerEvents: 'none' }} />
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={e => setEmail(e.target.value)}
                                            required
                                            className="auth-input"
                                            placeholder="seu@email.com"
                                            autoFocus
                                        />
                                    </div>
                                </div>

                                <div className="af4">
                                    <button type="submit" disabled={loading} className="auth-btn">
                                        {loading ? (
                                            <>
                                                <Loader2 size={18} className="animate-spin" />
                                                Enviando...
                                            </>
                                        ) : 'Enviar link de redefinição'}
                                    </button>
                                </div>

                                <div className="af5" style={{ textAlign: 'center', paddingTop: '0.875rem', borderTop: '1px solid #F3F4F6' }}>
                                    <p style={{ fontSize: '0.875rem', color: '#6B7280', margin: 0 }}>
                                        Lembrou a senha?{' '}
                                        <Link href="/login" style={{ fontWeight: 700, color: '#6366f1', textDecoration: 'none' }}>
                                            Entrar
                                        </Link>
                                    </p>
                                </div>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
