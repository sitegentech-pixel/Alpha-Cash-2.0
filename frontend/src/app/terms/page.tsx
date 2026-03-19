'use client';

import React from 'react';
import Link from 'next/link';
import { Syne, DM_Sans } from 'next/font/google';
import { NavbarLogo } from '@/components/AlphaCashLogo';
import '../landing.css';

const syne = Syne({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-syne' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-dm-sans' });

export default function TermsPage() {
    return (
        <div className={`${syne.variable} ${dmSans.variable} landing-body`} style={{ minHeight: '100vh', padding: '10rem 6% 5rem' }}>
            <nav className="landing-nav">
                <Link href="/" className="landing-brand">
                    <NavbarLogo theme="light" />
                </Link>
                <Link href="/" className="btn-nav">Voltar</Link>
            </nav>

            <div style={{ maxWidth: '800px', margin: '0 auto' }}>
                <h1 className="landing-h1" style={{ fontSize: '3rem', marginBottom: '2rem' }}>Termos de Uso</h1>
                <div style={{ color: 'var(--muted)', fontSize: '1.1rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <p>Ao utilizar o Alpha Cash 2.0, você concorda com os seguintes termos:</p>
                    
                    <h2 className="landing-h2" style={{ fontSize: '1.5rem', marginTop: '2rem', color: 'var(--text)' }}>1. Uso do Serviço</h2>
                    <p>O Alpha Cash é uma ferramenta de auxílio à gestão financeira pessoal. As análises geradas pela IA são sugestões baseadas em dados e não constituem consultoria financeira profissional vinculante.</p>

                    <h2 className="landing-h2" style={{ fontSize: '1.5rem', marginTop: '2rem', color: 'var(--text)' }}>2. Responsabilidade</h2>
                    <p>Você é responsável pela precisão dos dados inseridos e pela segurança de suas credenciais de acesso.</p>

                    <h2 className="landing-h2" style={{ fontSize: '1.5rem', marginTop: '2rem', color: 'var(--text)' }}>3. Gratuidade</h2>
                    <p>O sistema é oferecido de forma gratuita em sua versão atual. Reservamo-nos o direito de modificar funcionalidades conforme a evolução do produto.</p>
                </div>
            </div>
        </div>
    );
}
