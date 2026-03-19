'use client';

import React from 'react';
import Link from 'next/link';
import { Syne, DM_Sans } from 'next/font/google';
import { NavbarLogo } from '@/components/AlphaCashLogo';
import '../landing.css';

const syne = Syne({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-syne' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-dm-sans' });

export default function SecurityPage() {
    return (
        <div className={`${syne.variable} ${dmSans.variable} landing-body`} style={{ minHeight: '100vh', padding: '10rem 6% 5rem' }}>
            <nav className="landing-nav">
                <Link href="/" className="landing-brand">
                    <NavbarLogo theme="light" />
                </Link>
                <Link href="/" className="btn-nav">Voltar</Link>
            </nav>

            <div style={{ maxWidth: '800px', margin: '0 auto' }}>
                <h1 className="landing-h1" style={{ fontSize: '3rem', marginBottom: '2rem' }}>Política de Segurança</h1>
                <div style={{ color: 'var(--muted)', fontSize: '1.1rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <p>Segurança não é uma funcionalidade, é o nosso alicerce.</p>
                    
                    <h2 className="landing-h2" style={{ fontSize: '1.5rem', marginTop: '2rem', color: 'var(--text)' }}>1. Arquitetura de Isolamento</h2>
                    <p>Utilizamos <strong>PostgreSQL Row Level Security (RLS)</strong>. Isso significa que a segurança é aplicada diretamente no banco de dados. Mesmo um erro no código do frontend não permitiria que um usuário visse dados de outro.</p>

                    <h2 className="landing-h2" style={{ fontSize: '1.5rem', marginTop: '2rem', color: 'var(--text)' }}>2. Criptografia</h2>
                    <p>Todas as comunicações são protegidas por SSL/TLS de 256 bits. Dados sensíveis são criptografados em repouso seguindo os padrões da indústria.</p>

                    <h2 className="landing-h2" style={{ fontSize: '1.5rem', marginTop: '2rem', color: 'var(--text)' }}>3. Auditoria e Acesso</h2>
                    <p>Implementamos sistemas de detecção de anomalias e registros de auditoria para garantir a integridade de todas as operações realizadas na plataforma.</p>
                </div>
            </div>
        </div>
    );
}
