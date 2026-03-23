'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Mail, Lock, User, AlertCircle, Loader2, Eye, EyeOff, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { NavbarLogo } from '@/components/AlphaCashLogo';
import { Syne, DM_Sans } from 'next/font/google';

const syne = Syne({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-syne' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-dm-sans' });

export default function SignupPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [fullName, setFullName] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        if (password.length < 8) {
            setError('A senha deve ter no mínimo 8 caracteres');
            setLoading(false);
            return;
        }

        try {
            const { error: signUpError } = await supabase.auth.signUp({
                email,
                password,
                options: { data: { full_name: fullName } }
            });
            if (signUpError) throw signUpError;

            const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
            if (signInError) throw signInError;

            setSuccess(true);
            setTimeout(() => { window.location.href = '/dashboard'; }, 1500);

        } catch (error: any) {
            setError(error.message || 'Erro ao criar conta');
        } finally {
            setLoading(false);
        }
    };

    const pwStrength = (() => {
        if (password.length === 0) return 0;
        if (password.length < 6) return 1;
        if (password.length < 8) return 2;
        if (password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password)) return 4;
        if (password.length >= 8) return 3;
        return 2;
    })();
    const pwColors = ['', '#EF4444', '#F59E0B', '#6366f1', '#10B981'];
    const pwLabels = ['', 'Fraca', 'Razoável', 'Boa', 'Forte'];

    const sharedCSS = `
        @keyframes authFadeUp {
            from { opacity: 0; transform: translateY(14px); }
            to   { opacity: 1; transform: translateY(0); }
        }
        .af1 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.05s both; }
        .af2 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.13s both; }
        .af3 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.21s both; }
        .af4 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.29s both; }
        .af5 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.37s both; }
        .af6 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.45s both; }
        .af7 { animation: authFadeUp 0.45s cubic-bezier(0.22,1,0.36,1) 0.53s both; }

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
        .auth-input-pw { padding-right: 2.75rem; }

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
        .pw-toggle {
            position: absolute; right: 0.875rem; top: 50%; transform: translateY(-50%);
            background: none; border: none; cursor: pointer;
            color: #9CA3AF; padding: 0.25rem;
            display: flex; align-items: center;
            transition: color 0.15s;
        }
        .pw-toggle:hover { color: #6366f1; }

        @keyframes successPop {
            0%   { transform: scale(0.5); opacity: 0; }
            60%  { transform: scale(1.1); }
            100% { transform: scale(1); opacity: 1; }
        }
        .success-icon { animation: successPop 0.5s cubic-bezier(0.22,1,0.36,1) 0.1s both; }

        @media (max-width: 768px) {
            .brand-panel { display: none !important; }
        }
    `;

    // ─── Brand Panel (shared) ───
    const BrandPanel = () => (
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
                    Sua jornada<br />financeira<br />
                    <span style={{ color: '#A78BFA' }}>começa aqui.</span>
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div className="glass-card">
                        <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.45)', marginBottom: '0.375rem', letterSpacing: '0.06em', textTransform: 'uppercase' }}>100% gratuito</div>
                        <div style={{ fontSize: '0.875rem', color: '#C4B5FD', fontWeight: 600, fontFamily: 'var(--font-syne)' }}>
                            Sem planos pagos, sem cartão de crédito
                        </div>
                    </div>
                    <div className="glass-card">
                        <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.45)', marginBottom: '0.375rem', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Privacidade</div>
                        <div style={{ fontSize: '0.875rem', color: '#C4B5FD', fontWeight: 600, fontFamily: 'var(--font-syne)' }}>
                            Extratos descartados após importação
                        </div>
                    </div>
                </div>
            </div>

            <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.25)' }}>
                © 2026 Alpha Cash · Gratuito
            </div>
        </div>
    );

    // ─── Success state ───
    if (success) {
        return (
            <div className={`${syne.variable} ${dmSans.variable}`} style={{ minHeight: '100vh', display: 'flex', fontFamily: 'var(--font-dm-sans), system-ui, sans-serif' }}>
                <style>{sharedCSS}</style>
                <BrandPanel />
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', background: '#fff' }}>
                    <div style={{ textAlign: 'center', maxWidth: '360px' }}>
                        <div className="success-icon" style={{ width: '72px', height: '72px', background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                            <CheckCircle size={36} style={{ color: '#10B981' }} />
                        </div>
                        <h2 className="af2" style={{ fontFamily: 'var(--font-syne)', fontSize: '1.75rem', fontWeight: 800, color: '#0F1623', marginBottom: '0.5rem' }}>
                            Conta criada!
                        </h2>
                        <p className="af3" style={{ color: '#6B7280', fontSize: '0.9375rem', marginBottom: '0.75rem' }}>
                            Bem-vindo ao Alpha Cash, {fullName.split(' ')[0]}!
                        </p>
                        <p className="af4" style={{ fontSize: '0.875rem', color: '#9CA3AF' }}>
                            Redirecionando para o dashboard...
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    // ─── Main form ───
    return (
        <div className={`${syne.variable} ${dmSans.variable}`} style={{ minHeight: '100vh', display: 'flex', fontFamily: 'var(--font-dm-sans), system-ui, sans-serif' }}>
            <style>{sharedCSS}</style>
            <BrandPanel />

            {/* Form Panel */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', background: '#fff', overflowY: 'auto' }}>
                <div style={{ width: '100%', maxWidth: '380px', paddingTop: '1rem', paddingBottom: '1rem' }}>

                    <div className="af1" style={{ marginBottom: '1.75rem' }}>
                        <h1 style={{ fontFamily: 'var(--font-syne)', fontWeight: 800, fontSize: '2rem', color: '#0F1623', marginBottom: '0.375rem', lineHeight: 1.1 }}>
                            Criar conta
                        </h1>
                        <p style={{ fontSize: '0.9375rem', color: '#6B7280' }}>
                            Gratuito para sempre · Sem cartão
                        </p>
                    </div>

                    {error && (
                        <div className="af1" style={{ marginBottom: '1.25rem', padding: '0.875rem 1rem', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', display: 'flex', alignItems: 'flex-start', gap: '0.625rem' }}>
                            <AlertCircle size={17} style={{ color: '#DC2626', flexShrink: 0, marginTop: '1px' }} />
                            <p style={{ fontSize: '0.875rem', color: '#B91C1C', fontWeight: 500, margin: 0 }}>{error}</p>
                        </div>
                    )}

                    <form onSubmit={handleSignup} style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>

                        {/* Name */}
                        <div className="af2">
                            <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#374151', marginBottom: '0.5rem', letterSpacing: '0.01em' }}>
                                Nome completo
                            </label>
                            <div style={{ position: 'relative' }}>
                                <User size={16} style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', pointerEvents: 'none' }} />
                                <input
                                    type="text"
                                    value={fullName}
                                    onChange={e => setFullName(e.target.value)}
                                    required
                                    className="auth-input"
                                    placeholder="João da Silva"
                                />
                            </div>
                        </div>

                        {/* Email */}
                        <div className="af3">
                            <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#374151', marginBottom: '0.5rem', letterSpacing: '0.01em' }}>
                                Email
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
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div className="af4">
                            <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#374151', marginBottom: '0.5rem', letterSpacing: '0.01em' }}>
                                Senha
                            </label>
                            <div style={{ position: 'relative' }}>
                                <Lock size={16} style={{ position: 'absolute', left: '0.875rem', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', pointerEvents: 'none' }} />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    required
                                    minLength={8}
                                    className="auth-input auth-input-pw"
                                    placeholder="Mínimo 8 caracteres"
                                />
                                <button type="button" className="pw-toggle" onClick={() => setShowPassword(v => !v)}>
                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                            {/* Password strength bar */}
                            {password.length > 0 && (
                                <div style={{ marginTop: '0.5rem' }}>
                                    <div style={{ display: 'flex', gap: '4px', marginBottom: '0.25rem' }}>
                                        {[1, 2, 3, 4].map(i => (
                                            <div key={i} style={{ flex: 1, height: '3px', borderRadius: '2px', background: i <= pwStrength ? pwColors[pwStrength] : '#E4E7EF', transition: 'background 0.3s' }} />
                                        ))}
                                    </div>
                                    <span style={{ fontSize: '0.75rem', color: pwColors[pwStrength], fontWeight: 600 }}>
                                        {pwLabels[pwStrength]}
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Terms */}
                        <div className="af5" style={{ fontSize: '0.8125rem', color: '#6B7280', lineHeight: 1.5 }}>
                            Ao criar sua conta, você concorda com nossos{' '}
                            <Link href="/terms" style={{ color: '#A78BFA', fontWeight: 600, textDecoration: 'none' }}>
                                Termos de Uso
                            </Link>
                            {' '}e a nossa{' '}
                            <Link href="/privacy" style={{ color: '#A78BFA', fontWeight: 600, textDecoration: 'none' }}>
                                Política de Privacidade
                            </Link>
                            .
                        </div>

                        {/* Submit */}
                        <div className="af6">
                            <button type="submit" disabled={loading} className="auth-btn">
                                {loading ? (
                                    <>
                                        <Loader2 size={18} className="animate-spin" />
                                        Criando conta...
                                    </>
                                ) : 'Criar conta grátis'}
                            </button>
                        </div>

                        <div className="af7" style={{ textAlign: 'center', paddingTop: '0.875rem', borderTop: '1px solid #F3F4F6' }}>
                            <p style={{ fontSize: '0.875rem', color: '#6B7280', margin: 0 }}>
                                Já tem uma conta?{' '}
                                <Link href="/login" style={{ fontWeight: 700, color: '#6366f1', textDecoration: 'none' }}>
                                    Entrar
                                </Link>
                            </p>
                        </div>

                    </form>
                </div>
            </div>
        </div>
    );
}
