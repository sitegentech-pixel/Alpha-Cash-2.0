'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Syne, DM_Sans } from 'next/font/google';
import { NavbarLogo } from '@/components/AlphaCashLogo';
import '../landing.css';

const syne = Syne({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-syne' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-dm-sans' });

export default function SupportPage() {
    const [sent, setSent] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setSent(true);
    };

    return (
        <div className={`${syne.variable} ${dmSans.variable} landing-body`} style={{ minHeight: '100vh', padding: '10rem 6% 5rem' }}>
            <nav className="landing-nav">
                <Link href="/" className="landing-brand">
                    <NavbarLogo theme="light" />
                </Link>
                <Link href="/" className="btn-nav">Voltar</Link>
            </nav>

            <div style={{ maxWidth: '600px', margin: '0 auto' }}>
                <h1 className="landing-h1" style={{ fontSize: '3rem', marginBottom: '1rem' }}>Suporte</h1>
                <p style={{ color: 'var(--muted)', marginBottom: '3rem', fontSize: '1.1rem' }}>
                    Precisa de ajuda ou quer dar um feedback? Estamos aqui para ouvir você.
                </p>

                {sent ? (
                    <div style={{ background: 'rgba(16, 185, 129, 0.1)', padding: '2rem', borderRadius: '16px', textAlign: 'center', border: '1px solid var(--green)' }}>
                        <h2 className="landing-h2" style={{ color: 'var(--green)', fontSize: '1.5rem' }}>Mensagem enviada!</h2>
                        <p style={{ color: 'var(--text)', marginTop: '1rem' }}>Retornaremos o contato em breve no seu e-mail.</p>
                        <Link href="/" className="btn-primary" style={{ display: 'inline-block', marginTop: '2rem' }}>Ir para Home</Link>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 600 }}>Nome completo</label>
                            <input type="text" required style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '0.75rem', color: 'var(--text)' }} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 600 }}>E-mail</label>
                            <input type="email" required style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '0.75rem', color: 'var(--text)' }} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <label style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 600 }}>Assunto</label>
                            <select style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '0.75rem', color: 'var(--text)' }}>
                                <option>Dúvida Técnica</option>
                                <option>Problema Financeiro</option>
                                <option>Sugestão de Funcionalidade</option>
                                <option>Outro</option>
                            </select>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '2rem' }}>
                            <label style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 600 }}>Mensagem</label>
                            <textarea required rows={5} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '0.75rem', color: 'var(--text)', resize: 'none' }}></textarea>
                        </div>
                        <button type="submit" className="btn-primary">Enviar Mensagem</button>
                    </form>
                )}
            </div>
        </div>
    );
}
