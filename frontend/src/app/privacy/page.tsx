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
                <p style={{ fontSize: '0.875rem', color: 'var(--muted)', marginBottom: '1rem', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                    Atualizado em março de 2026
                </p>

                <h1 className="landing-h1" style={{ fontSize: '3rem', marginBottom: '2.5rem' }}>
                    Política de Privacidade
                </h1>

                <div style={{ color: 'var(--muted)', fontSize: '1.1rem', lineHeight: '1.8', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

                    <p>
                        No Alpha Cash, seus dados financeiros pertencem a você — e apenas a você. Esta política explica de forma clara e direta o que coletamos, por que coletamos e como protegemos essas informações. Sem jargão jurídico desnecessário.
                    </p>

                    {/* Section 1 */}
                    <h2 style={{ fontSize: '1.4rem', marginTop: '2rem', color: '#A78BFA', fontFamily: 'var(--font-syne)', fontWeight: 700 }}>
                        1. Dados que coletamos
                    </h2>

                    <p>
                        Para criar sua conta, pedimos apenas seu e-mail e nome — informações gerenciadas com segurança pelo Supabase Auth. Quando você importa um extrato bancário (CSV ou PDF), o arquivo trafega pelo servidor exclusivamente para ser lido e convertido em transações. Ele nunca é gravado em disco nem persiste em banco de dados: após o processamento, é descartado da memória imediatamente.
                    </p>

                    <p>
                        Os dados que efetivamente ficam armazenados são aqueles que você mesmo escolhe registrar: transações, categorias, metas financeiras e eventuais feedbacks ou mensagens que você nos envie pelo sistema. Nada além disso.
                    </p>

                    {/* Section 2 */}
                    <h2 style={{ fontSize: '1.4rem', marginTop: '2rem', color: '#A78BFA', fontFamily: 'var(--font-syne)', fontWeight: 700 }}>
                        2. Como usamos suas informações
                    </h2>

                    <p>
                        Seus dados financeiros são usados para uma única finalidade: fazer o Alpha Cash funcionar para você. Isso inclui exibir seu histórico de transações, calcular o progresso das suas metas e gerar análises pela IA.
                    </p>

                    <p>
                        Quando você solicita uma análise ou conversa com o assistente de IA (Google Gemini), enviamos apenas dados agregados e resumidos — totais por categoria, médias mensais, esse tipo de coisa. O arquivo bruto do extrato jamais chega à IA, e nenhum dado pessoal identificável é transmitido.
                    </p>

                    {/* Section 3 */}
                    <h2 style={{ fontSize: '1.4rem', marginTop: '2rem', color: '#A78BFA', fontFamily: 'var(--font-syne)', fontWeight: 700 }}>
                        3. Armazenamento e segurança
                    </h2>

                    <p>
                        Todos os seus dados ficam no Supabase, um banco de dados PostgreSQL com isolamento rigoroso entre usuários via Row Level Security (RLS). Isso significa que, em nível de banco de dados, cada registro é filtrado pela sua identidade — nenhum outro usuário, nem mesmo o desenvolvedor, consegue acessar seus dados por meio de uma consulta comum.
                    </p>

                    <p>
                        Toda a comunicação entre seu navegador, nosso servidor e o banco de dados acontece por conexões criptografadas com HTTPS e TLS. Não vendemos, alugamos nem compartilhamos seus dados com terceiros de nenhuma forma.
                    </p>

                    {/* Section 4 */}
                    <h2 style={{ fontSize: '1.4rem', marginTop: '2rem', color: '#A78BFA', fontFamily: 'var(--font-syne)', fontWeight: 700 }}>
                        4. Seus direitos
                    </h2>

                    <p>
                        Você tem controle total sobre suas informações. É possível exportar seus dados ou excluir sua conta permanentemente a qualquer momento pelas configurações do seu perfil. Se preferir fazer isso por e-mail ou tiver qualquer dúvida sobre seus dados, entre em contato diretamente com a gente.
                    </p>

                    {/* Section 5 */}
                    <h2 style={{ fontSize: '1.4rem', marginTop: '2rem', color: '#A78BFA', fontFamily: 'var(--font-syne)', fontWeight: 700 }}>
                        5. Contato
                    </h2>

                    <p>
                        O Alpha Cash é desenvolvido e mantido por Jose Thiago de Oliveira Souza. Se você tiver perguntas sobre esta política ou quiser exercer qualquer direito sobre seus dados, fale com a gente:
                    </p>

                    <p>
                        <strong style={{ color: 'var(--text)' }}>E-mail:</strong>{' '}
                        <a href="mailto:sitegentech@gmail.com" style={{ color: '#A78BFA', textDecoration: 'none' }}>
                            sitegentech@gmail.com
                        </a>
                        <br />
                        <strong style={{ color: 'var(--text)' }}>LinkedIn:</strong>{' '}
                        <a
                            href="https://www.linkedin.com/in/thiago-souza-15bb92367/"
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#A78BFA', textDecoration: 'none' }}
                        >
                            linkedin.com/in/thiago-souza
                        </a>
                    </p>

                </div>
            </div>
        </div>
    );
}
