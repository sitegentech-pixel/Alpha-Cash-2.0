'use client';

import React from 'react';
import Link from 'next/link';
import { Syne, DM_Sans } from 'next/font/google';
import { NavbarLogo } from '@/components/AlphaCashLogo';
import '../landing.css';

const syne = Syne({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-syne' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-dm-sans' });

export default function PrivacyPage() {
    return (
        <div className={`${syne.variable} ${dmSans.variable} landing-body`} style={{ minHeight: '100vh', padding: '10rem 6% 5rem' }}>
            <nav className="landing-nav">
                <Link href="/" className="landing-brand">
                    <NavbarLogo theme="light" />
                </Link>
                <Link href="/" className="btn-nav">Voltar</Link>
            </nav>

            <div style={{ maxWidth: '800px', margin: '0 auto' }}>
                <h1 className="landing-h1" style={{ fontSize: '3rem', marginBottom: '2rem' }}>Política de Privacidade</h1>
                <div style={{ color: 'var(--muted)', fontSize: '1.1rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <p>Sua privacidade é nossa prioridade absoluta. No Alpha Cash 2.0, acreditamos que seus dados financeiros pertencem exclusivamente a você.</p>
                    
                    <h2 className="landing-h2" style={{ fontSize: '1.5rem', marginTop: '2rem', color: 'var(--text)' }}>1. Coleta de Dados</h2>
                    <p>Coletamos apenas as informações necessárias para autenticação (e-mail e nome) e as transações que você escolhe registrar manual ou via importação de arquivo.</p>

                    <h2 className="landing-h2" style={{ fontSize: '1.5rem', marginTop: '2rem', color: 'var(--text)' }}>2. Segurança e Isolamento</h2>
                    <p>Utilizamos tecnologias de isolamento de dados no nível do banco de dados (Row Level Security), garantindo que nenhum outro usuário ou mesmo administrador possa acessar seus registros.</p>

                    <h2 className="landing-h2" style={{ fontSize: '1.5rem', marginTop: '2rem', color: 'var(--text)' }}>3. Seus Direitos</h2>
                    <p>Você pode exportar todos os seus dados em CSV ou deletar sua conta permanentemente a qualquer momento através das configurações do seu perfil.</p>
                    
                    <p style={{ marginTop: '3rem' }}>Última atualização: Março de 2026</p>
                </div>
            </div>
        </div>
    );
}
