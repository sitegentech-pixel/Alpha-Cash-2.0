"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { NavbarLogo } from '@/components/AlphaCashLogo';
import { PixDonateCard } from '@/components/PixDonateCard';
import {
    Zap, Rocket, ShieldCheck, Lock, Activity,
    Clock, TrendingDown, Target, CheckCircle2,
    Shield, Key, ClipboardList, Share,
    Wrench, Handshake, Trophy, Trash2, Linkedin
} from 'lucide-react';
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from 'next/font/google';
import './landing.css';

const bricolage = Bricolage_Grotesque({ subsets: ['latin'], weight: ['400', '600', '700', '800'], variable: '--font-display', display: 'swap' });
const plusJakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-body', display: 'swap' });

export default function LandingPage() {
    const [isScrolled, setIsScrolled] = useState(false);
    const [mockName, setMockName] = useState('Usuário');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [currentRating, setCurrentRating] = useState(5);
    const [hoverRating, setHoverRating] = useState(0);
    const [successMsg, setSuccessMsg] = useState(false);

    useEffect(() => {
        const names = ['Carlos', 'Ana', 'João', 'Mariana', 'Pedro', 'Lucas', 'Beatriz', 'Rafael', 'Juliana'];
        setMockName(names[Math.floor(Math.random() * names.length)]);

        const handleScroll = () => {
             setIsScrolled(window.scrollY > 80);
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        document.querySelectorAll('a[href^="#"]').forEach((el) => {
            el.addEventListener('click', (e) => {
                const targetId = el.getAttribute('href');
                if (targetId && targetId !== '#') {
                    const target = document.querySelector(targetId);
                    if (target) {
                        e.preventDefault();
                        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        setIsMobileMenuOpen(false);
                    }
                }
            });
        });

        const revealObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
        
        document.querySelectorAll('.reveal').forEach((el) => {
            revealObserver.observe(el);
        });

        const animateCounter = (el: Element) => {
            const target = parseInt(el.getAttribute('data-target') || '0', 10);
            const suffix = el.getAttribute('data-suffix') || '';
            const duration = 1600;
            const start = performance.now();
            const update = (now: number) => {
                const progress = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                el.textContent = Math.floor(eased * target) + suffix;
                if (progress < 1) requestAnimationFrame(update);
            };
            requestAnimationFrame(update);
        };

        const counterObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    animateCounter(entry.target);
                    counterObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });
        document.querySelectorAll('[data-target]').forEach((el) => counterObserver.observe(el));

        const animateMockStat = (el: Element, target: number, prefix: string) => {
            const duration = 1400;
            const start = performance.now();
            const update = (now: number) => {
                const p = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - p, 3);
                const val = Math.floor(eased * target);
                el.textContent = prefix + val.toLocaleString('pt-BR');
                if (p < 1) requestAnimationFrame(update);
            };
            requestAnimationFrame(update);
        };
        const mockObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    const target = parseInt(entry.target.getAttribute('data-count') || '0', 10);
                    animateMockStat(entry.target, target, 'R$ ');
                    mockObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.4 });
        document.querySelectorAll('.mock-stat-value[data-count]').forEach(el => mockObserver.observe(el));

        return () => {
            revealObserver.disconnect();
            counterObserver.disconnect();
            mockObserver.disconnect();
        };
    }, []);

    const toggleFaq = (e: React.MouseEvent) => {
        const item = e.currentTarget.parentElement;
        if (!item) return;
        const isOpen = item.classList.contains('open');
        
        document.querySelectorAll('.faq-item').forEach(i => {
           i.classList.remove('open');
           i.querySelector('.faq-question')?.setAttribute('aria-expanded', 'false');
           i.querySelector('.faq-answer')?.classList.remove('open');
        });

        if (!isOpen) {
           item.classList.add('open');
           e.currentTarget.setAttribute('aria-expanded', 'true');
           item.querySelector('.faq-answer')?.classList.add('open');
        }
    };

    const handleFeedbackSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        
        const formData = new FormData(e.currentTarget);
        const name = (document.getElementById('fbName') as HTMLInputElement)?.value;
        const email = (document.getElementById('fbEmail') as HTMLInputElement)?.value;
        const message = (document.getElementById('fbMessage') as HTMLTextAreaElement)?.value;

        try {
            const response = await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    email,
                    message,
                    rating: currentRating
                })
            });

            if (response.ok) {
                setSuccessMsg(true);
                // Reset form
                (e.target as HTMLFormElement).reset();
                setCurrentRating(5);
                setTimeout(() => setSuccessMsg(false), 6000);
            } else {
                const err = await response.json();
                alert(err.error || 'Erro ao enviar feedback');
            }
        } catch (error) {
            console.error('Erro ao enviar feedback:', error);
            alert('Falha na conexão ao enviar feedback');
        }
    };

    const barData = [
        { inc: 62, exp: 45 },
        { inc: 48, exp: 38 },
        { inc: 75, exp: 52 },
        { inc: 55, exp: 60 },
        { inc: 88, exp: 48 },
        { inc: 92, exp: 55 }
    ];

    return (
        <div className={`landing-page ${bricolage.variable} ${plusJakarta.variable}`}>
            <nav className={`nav ${isScrolled ? 'scrolled' : ''}`} id="nav" role="navigation" aria-label="Menu principal">
                <div className="nav-inner">
                    <Link href="/" className="nav-brand" aria-label="Alpha Cash - Início">
                        <NavbarLogo theme="light" />
                    </Link>

                    <nav className={`nav-links ${isMobileMenuOpen ? 'open' : ''}`} id="navLinks" aria-label="Links de navegação">
                        <a href="#features">Funcionalidades</a>
                        <a href="#banks">Bancos</a>
                        <a href="#security">Segurança</a>
                        <a href="#faq">FAQ</a>
                    </nav>

                    <div className="nav-actions">
                        <Link href="/dashboard" className="btn btn-primary nav-cta" aria-label="Acessar plataforma">
                            <span className="nav-cta-text">Acessar Sistema</span>
                            <svg className="icon" style={{width: '16px', height: '16px'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="9 18 15 12 9 6"></polyline>
                            </svg>
                        </Link>
                        <button className="mobile-menu-btn" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-label="Abrir menu" aria-expanded={isMobileMenuOpen}>
                            {!isMobileMenuOpen ? (
                                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <line x1="3" y1="6" x2="21" y2="6"></line>
                                    <line x1="3" y1="12" x2="21" y2="12"></line>
                                    <line x1="3" y1="18" x2="21" y2="18"></line>
                                </svg>
                            ) : (
                                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            )}
                        </button>
                    </div>
                </div>
            </nav>

            <section className="hero" aria-labelledby="heroTitle">
                <div className="hero-bg" aria-hidden="true">
                    <div className="hero-dots"></div>
                </div>
                <div className="hero-inner">
                    <div className="hero-content">
                        <div className="hero-badge-wrap reveal">
                            <div className="hero-badge-dot" aria-hidden="true"></div>
                            <Zap size={16} className="inline-icon" /> Lançamento Exclusivo
                        </div>

                        <h1 className="hero-title reveal reveal-delay-1" id="heroTitle">
                            Controle Total<br/>
                            das Suas <span className="gradient-text">Finanças</span>
                        </h1>

                        <p className="hero-subtitle reveal reveal-delay-2">
                            Importe extratos, analise gastos com IA e alcance suas metas.<br/>
                            Sem planilhas, sem complicação.
                        </p>

                        <div className="hero-ctas reveal reveal-delay-3">
                            <Link href="/dashboard" className="btn btn-primary btn-lg btn-pulse" aria-label="Testar demo grátis">
                                <Rocket size={20} className="inline-icon" /> Acessar Sistema
                                <span className="btn-badge">IA Integrada</span>
                            </Link>
                            <a href="#how-it-works" className="btn btn-outline btn-lg">
                                Ver como funciona ↓
                            </a>
                        </div>

                        <div className="hero-badges reveal reveal-delay-4" role="list" aria-label="Garantias">
                            <span className="trust-badge" role="listitem"><ShieldCheck size={16} className="inline-icon"/> Totalmente Inteligente</span>
                            <span className="trust-badge" role="listitem"><Lock size={16} className="inline-icon"/> Dados Seguros</span>
                            <span className="trust-badge" role="listitem"><Activity size={16} className="inline-icon"/> Análise Instantânea</span>
                        </div>
                    </div>

                    <div className="hero-visual reveal reveal-delay-2" aria-hidden="true">
                        <div className="dashboard-mock">
                            <div className="mock-header">
                                <div className="mock-dots">
                                    <div className="mock-dot red"></div>
                                    <div className="mock-dot yellow"></div>
                                    <div className="mock-dot green"></div>
                                </div>
                                <div className="mock-url">alphacash.app/dashboard</div>
                            </div>
                            <div className="mock-body">
                                <div className="mock-topbar">
                                    <div className="mock-greeting">Olá, <strong>{mockName} 👋</strong></div>
                                    <div className="mock-period">Mar 2026</div>
                                </div>
                                <div className="mock-stats">
                                    <div className="mock-stat-card income">
                                        <div className="mock-stat-label">Receitas</div>
                                        <div className="mock-stat-value" data-count="8420">R$ 0</div>
                                    </div>
                                    <div className="mock-stat-card expense">
                                        <div className="mock-stat-label">Despesas</div>
                                        <div className="mock-stat-value" data-count="3180">R$ 0</div>
                                    </div>
                                    <div className="mock-stat-card savings">
                                        <div className="mock-stat-label">Economia</div>
                                        <div className="mock-stat-value" data-count="5240">R$ 0</div>
                                    </div>
                                </div>
                                <div className="mock-chart-area">
                                    <div className="mock-chart-label">Últimos 6 meses</div>
                                    <div className="mock-bars" id="mockBars">
                                        {barData.map((d, i) => (
                                            <div key={i} style={{flex: 1, display: 'flex', alignItems: 'flex-end', gap: '2px'}}>
                                                <div className="mock-bar inc" style={{height: `${d.inc}%`, animationDelay: `${i * 0.08}s`}}></div>
                                                <div className="mock-bar exp" style={{height: `${d.exp}%`, animationDelay: `${i * 0.08 + 0.04}s`}}></div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mock-months">
                                        <span className="mock-month">OUT</span>
                                        <span className="mock-month">NOV</span>
                                        <span className="mock-month">DEZ</span>
                                        <span className="mock-month">JAN</span>
                                        <span className="mock-month">FEV</span>
                                        <span className="mock-month">MAR</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <div className="stats-strip" role="region" aria-label="Estatísticas do sistema">
                <div className="stats-inner">
                    <div className="stats-item">
                        <div className="stats-value" data-target="300" data-suffix="+">0+</div>
                        <div className="stats-label">Extratos processados</div>
                    </div>
                    <div className="stats-item">
                        <div className="stats-value" data-target="95" data-suffix="%">0%</div>
                        <div className="stats-label">Precisão da IA</div>
                    </div>
                    <div className="stats-item">
                        <div className="stats-value" data-target="42">0</div>
                        <div className="stats-label">Usuários ativos</div>
                    </div>
                    <div className="stats-item">
                        <div className="stats-value">24/7</div>
                        <div className="stats-label">IA disponível</div>
                    </div>
                </div>
            </div>

            {/* ─── Trust Banner ─── */}
            <div className="trust-strip" aria-label="Garantias de segurança e privacidade">
                <div className="trust-strip-inner">
                    <div className="trust-strip-item">
                        <Shield size={14} className="trust-strip-icon" aria-hidden="true" />
                        <span>Seus extratos não são armazenados — processados e descartados imediatamente</span>
                    </div>
                    <div className="trust-strip-sep" aria-hidden="true" />
                    <div className="trust-strip-item">
                        <Lock size={14} className="trust-strip-icon" aria-hidden="true" />
                        <span>Dados isolados por conta com criptografia ponta a ponta</span>
                    </div>
                    <div className="trust-strip-sep" aria-hidden="true" />
                    <div className="trust-strip-item">
                        <Trash2 size={14} className="trust-strip-icon" aria-hidden="true" />
                        <span>Delete sua conta e todos os dados a qualquer momento</span>
                    </div>
                    <div className="trust-strip-sep" aria-hidden="true" />
                    <Link href="/privacy" className="trust-strip-link">
                        Ver política de privacidade completa →
                    </Link>
                </div>
            </div>

            <section id="how-it-works" style={{padding: '100px 0', background: 'var(--bg)'}} aria-labelledby="problemTitle">
                <div className="container">
                    <div className="section-header reveal">
                        <div className="section-badge">Por que o Alpha Cash?</div>
                        <h2 className="section-title" id="problemTitle">Pare de perder tempo com planilhas</h2>
                        <p className="section-subtitle">Transformamos um processo doloroso em 3 passos simples.</p>
                    </div>

                    <div className="problem-grid reveal">
                        <div className="problem-side">
                            <div className="side-label"><TrendingDown size={18} className="inline-icon"/> Sem o Sistema</div>
                            <div className="side-title">A realidade de hoje</div>
                            <div className="problem-item">
                                <div className="problem-icon" aria-hidden="true"><Clock size={20} /></div>
                                <div className="problem-text"><strong>5+ horas/mês</strong> organizando extratos manualmente no Excel</div>
                            </div>
                            <div className="problem-item">
                                <div className="problem-icon" aria-hidden="true"><TrendingDown size={20} /></div>
                                <div className="problem-text"><strong>Sem visão clara</strong> de onde o dinheiro está indo</div>
                            </div>
                            <div className="problem-item">
                                <div className="problem-icon" aria-hidden="true"><Target size={20} /></div>
                                <div className="problem-text"><strong>Metas financeiras</strong> que nunca saem do papel</div>
                            </div>
                        </div>

                        <div className="problem-divider" aria-hidden="true">
                            <div className="divider-line"></div>
                            <div className="divider-icon">→</div>
                            <div className="divider-line"></div>
                        </div>

                        <div className="solution-side">
                            <div className="side-label"><CheckCircle2 size={18} className="inline-icon"/> Com o Alpha Cash</div>
                            <div className="side-title">3 passos e pronto</div>
                            <div className="solution-step">
                                <div className="step-num" aria-label="Passo 1">1</div>
                                <div className="step-text"><strong>Importe seu extrato</strong> — PDF, OFX ou CSV do seu banco. Ou adicione manualmente.</div>
                            </div>
                            <div className="solution-step">
                                <div className="step-num" aria-label="Passo 2">2</div>
                                <div className="step-text"><strong>IA categoriza tudo</strong> automaticamente e identifica padrões de gasto.</div>
                            </div>
                            <div className="solution-step">
                                <div className="step-num" aria-label="Passo 3">3</div>
                                <div className="step-text"><strong>Dashboard com insights</strong> acionáveis — metas, ROI e beneficiários em tempo real.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section id="banks" className="banks-section" aria-labelledby="banksTitle">
                <div className="container">
                    <div className="section-header reveal">
                        <div className="section-badge">Compatibilidade</div>
                        <h2 className="section-title" id="banksTitle">Bancos suportados</h2>
                        <p className="section-subtitle">Importe extratos dos principais bancos e cartões brasileiros</p>
                    </div>

                    <div className="banks-grid reveal">
                        <div className="bank-card">
                            <div className="bank-logo logo-nu" aria-hidden="true">Nu</div>
                            <span className="bank-name">Nubank</span>
                        </div>
                        <div className="bank-card">
                            <div className="bank-logo logo-pp" aria-hidden="true">PP</div>
                            <span className="bank-name">PicPay</span>
                        </div>
                        <div className="bank-card">
                            <div className="bank-logo logo-px" aria-hidden="true">PX</div>
                            <span className="bank-name">Pluxee</span>
                        </div>
                        <div className="bank-card">
                            <div className="bank-logo logo-bb" aria-hidden="true">BB</div>
                            <span className="bank-name">Banco do Brasil</span>
                        </div>
                    </div>

                    <p className="banks-note">
                        <span>✓</span> Mais bancos sendo adicionados. Você também pode inserir transações manualmente.
                    </p>
                </div>
            </section>

            <section id="features" className="features-section" aria-labelledby="featuresTitle">
                <div className="container">
                    <div className="section-header reveal">
                        <div className="section-badge">Funcionalidades</div>
                        <h2 className="section-title" id="featuresTitle">Tudo que você precisa para<br/>organizar suas finanças</h2>
                    </div>

                    <div className="features-grid">
                        <div className="feature-card reveal">
                            <div className="feature-icon-wrap" aria-hidden="true">
                                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                                    <line x1="8" y1="21" x2="16" y2="21"></line>
                                    <line x1="12" y1="17" x2="12" y2="21"></line>
                                </svg>
                            </div>
                            <h3 className="feature-title">Chat com IA</h3>
                            <p className="feature-desc">Tire dúvidas sobre seus gastos, peça análises personalizadas e receba recomendações 24/7 diretamente no sistema.</p>
                        </div>

                        <div className="feature-card reveal reveal-delay-1">
                            <div className="feature-icon-wrap" aria-hidden="true">
                                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                                </svg>
                            </div>
                            <h3 className="feature-title">Deep Dive</h3>
                            <p className="feature-desc">IA faz perguntas estratégicas sobre suas transações para entender seus hábitos financeiros.
                                <span className="feature-badge">Exclusivo</span>
                            </p>
                        </div>

                        <div className="feature-card reveal reveal-delay-2">
                            <div className="feature-icon-wrap" aria-hidden="true">
                                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="10"></circle>
                                    <polyline points="12 6 12 12 16 14"></polyline>
                                </svg>
                            </div>
                            <h3 className="feature-title">Metas Financeiras</h3>
                            <p className="feature-desc">Defina objetivos, acompanhe progresso em tempo real e veja estimativas de quando vai alcançá-los.</p>
                        </div>

                        <div className="feature-card reveal reveal-delay-3">
                            <div className="feature-icon-wrap" aria-hidden="true">
                                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                                    <line x1="1" y1="10" x2="23" y2="10"></line>
                                </svg>
                            </div>
                            <h3 className="feature-title">Multi-Contas</h3>
                            <p className="feature-desc">Visualize todas as suas contas bancárias em um único painel. Organize como preferir.</p>
                        </div>

                        <div className="feature-card reveal">
                            <div className="feature-icon-wrap" aria-hidden="true">
                                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="20" x2="18" y2="10"></line>
                                    <line x1="12" y1="20" x2="12" y2="4"></line>
                                    <line x1="6" y1="20" x2="6" y2="14"></line>
                                </svg>
                            </div>
                            <h3 className="feature-title">Dashboards em Tempo Real</h3>
                            <p className="feature-desc">Receitas, despesas, saldo e economia sempre visíveis. Gráficos automáticos por categoria e período.</p>
                        </div>

                        <div className="feature-card reveal reveal-delay-1">
                            <div className="feature-icon-wrap" aria-hidden="true">
                                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                    <line x1="16" y1="2" x2="16" y2="6"></line>
                                    <line x1="8" y1="2" x2="8" y2="6"></line>
                                    <line x1="3" y1="10" x2="21" y2="10"></line>
                                </svg>
                            </div>
                            <h3 className="feature-title">Relatórios Anuais</h3>
                            <p className="feature-desc">Visão consolidada com gráficos de evolução, heatmap de atividade e análise mês a mês.</p>
                        </div>
                    </div>
                </div>
            </section>

            <section id="security" className="security-section" aria-labelledby="securityTitle">
                <div className="container">
                    <div className="section-header reveal">
                        <div className="section-badge">🔒 Segurança</div>
                        <h2 className="section-title" id="securityTitle">
                            Seus dados estão<br/>
                            <span className="gradient-text">completamente protegidos</span>
                        </h2>
                        <p className="section-subtitle">Construído com as mesmas práticas de segurança usadas por bancos digitais.</p>
                    </div>

                    <div className="security-grid">
                        <div className="security-card reveal">
                            <div className="sec-icon" aria-hidden="true"><Shield size={24} /></div>
                            <h3 className="security-title">Isolamento Total</h3>
                            <p className="security-desc">Cada usuário tem seus dados completamente separados. É impossível outros usuários verem suas transações.</p>
                        </div>
                        <div className="security-card reveal reveal-delay-1">
                            <div className="sec-icon" aria-hidden="true"><Key size={24} /></div>
                            <h3 className="security-title">Criptografia</h3>
                            <p className="security-desc">Todas as comunicações são criptografadas. Suas informações financeiras nunca trafegam sem proteção.</p>
                        </div>
                        <div className="security-card reveal reveal-delay-2">
                            <div className="sec-icon" aria-hidden="true"><ClipboardList size={24} /></div>
                            <h3 className="security-title">LGPD Compliant</h3>
                            <p className="security-desc">Total conformidade com a Lei Geral de Proteção de Dados. Você tem controle total sobre suas informações.</p>
                        </div>
                        <div className="security-card reveal reveal-delay-3">
                            <div className="sec-icon" aria-hidden="true"><Share size={24} /></div>
                            <h3 className="security-title">Exportação Livre</h3>
                            <p className="security-desc">Exporte todas as suas transações em CSV a qualquer momento. Delete sua conta quando quiser.</p>
                        </div>
                    </div>

                    <div className="security-note reveal">
                        <div className="note-check" aria-hidden="true">✓</div>
                        <p><strong>Importante:</strong> Nunca pedimos senha do seu banco. Você importa extratos manualmente ou via arquivo. Nenhuma integração automática com bancos é necessária.</p>
                    </div>
                </div>
            </section>

            <section id="feedback" style={{padding: '100px 0', background: 'var(--bg)'}} aria-labelledby="feedbackTitle">
                <div className="container">
                    <div className="section-header reveal">
                        <div className="section-badge">Comunidade</div>
                        <h2 className="section-title" id="feedbackTitle">Deixe seu feedback</h2>
                        <p className="section-subtitle">Sua opinião constrói o produto. Os melhores feedbacks aparecem aqui!</p>
                    </div>

                    <div className="feedback-layout">
                        <div className="feedback-form-card reveal">
                            <h3 className="feedback-form-title">Compartilhe sua experiência</h3>
                            <p className="feedback-form-sub">Será revisado antes de aparecer publicamente</p>

                            <form onSubmit={handleFeedbackSubmit} noValidate>
                                <div className="form-group">
                                    <label htmlFor="fbName">Seu nome <span style={{color: 'var(--danger)'}}>*</span></label>
                                    <input type="text" id="fbName" placeholder="Ex: Maria Silva" required autoComplete="name"/>
                                </div>
                                <div className="form-group">
                                    <label htmlFor="fbEmail">Email <span style={{color: 'var(--text-3)', fontWeight: 400}}>(opcional)</span></label>
                                    <input type="email" id="fbEmail" placeholder="seu@email.com" autoComplete="email"/>
                                </div>
                                <div className="form-group">
                                    <label htmlFor="fbMessage">Sua experiência <span style={{color: 'var(--danger)'}}>*</span></label>
                                    <textarea id="fbMessage" rows={4} placeholder="Conte como o Alpha Cash está te ajudando..." required></textarea>
                                </div>
                                <div className="form-group">
                                    <label>Avaliação</label>
                                    <div className="star-row" role="group" aria-label="Avaliação de 1 a 5 estrelas">
                                        {[1, 2, 3, 4, 5].map(star => (
                                            <button
                                                key={star}
                                                type="button"
                                                className={`star-btn ${star <= (hoverRating || currentRating) ? 'active' : ''}`}
                                                onMouseEnter={() => setHoverRating(star)}
                                                onMouseLeave={() => setHoverRating(0)}
                                                onClick={() => setCurrentRating(star)}
                                                aria-label={`${star} estrela${star > 1 ? 's' : ''}`}
                                            >
                                                ★
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <button type="submit" className="btn btn-primary btn-block">
                                    Enviar Feedback →
                                </button>

                                {successMsg && (
                                    <div className="success-msg show" role="alert" aria-live="polite">
                                        ✓ Feedback enviado com sucesso! Será analisado antes de ser publicado.
                                    </div>
                                )}
                                <p className="form-note">Seu feedback será analisado antes de ser publicado 🔍</p>
                            </form>
                        </div>

                        <div className="feedback-info">
                            <div className="feedback-why-card reveal reveal-delay-1">
                                <h3 className="feedback-why-title">Por que seu feedback importa?</h3>
                                <ul className="feedback-why-list">
                                    <li>
                                        <div className="why-icon blue" aria-hidden="true"><Wrench size={18} /></div>
                                        <span>Cada sugestão vai direto para o backlog de desenvolvimento do produto</span>
                                    </li>
                                    <li>
                                        <div className="why-icon green" aria-hidden="true"><Zap size={18} /></div>
                                        <span>Os feedbacks mais votados são priorizados nas próximas versões</span>
                                    </li>
                                    <li>
                                        <div className="why-icon yellow" aria-hidden="true"><Target size={18} /></div>
                                        <span>Usuários que contribuem têm acesso antecipado às novas funcionalidades</span>
                                    </li>
                                    <li>
                                        <div className="why-icon blue" aria-hidden="true"><Handshake size={18} /></div>
                                        <span>Você ajuda outros usuários a terem controle financeiro garantido</span>
                                    </li>
                                </ul>
                            </div>

                            <div className="feedback-guarantee reveal reveal-delay-2">
                                <div className="guarantee-emoji" aria-hidden="true"><Trophy size={28} /></div>
                                <div className="guarantee-title">Produto construído pela comunidade</div>
                                <p className="guarantee-text">O Alpha Cash é um produto em constante evolução. Cada linha de código é influenciada pelos usuários reais.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section id="demo" style={{padding: '80px 0', background: 'var(--surface)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)'}} aria-labelledby="demoTitle">
                <div className="container">
                    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '60px', alignItems: 'center'}} className="demo-grid reveal">
                        <div>
                            <div className="section-badge" style={{marginBottom: '20px'}}>🚀 SISTEMA LIBERADO</div>
                            <h2 className="section-title" style={{textAlign: 'left', marginBottom: '16px'}} id="demoTitle">Comece Hoje Mesmo</h2>
                            <p style={{fontSize: '17px', color: 'var(--text-2)', marginBottom: '28px', lineHeight: 1.7}}>Acesse a versão completa do sistema sem compromisso.</p>
                            <Link href="/dashboard" className="btn btn-primary btn-lg btn-pulse" aria-label="Acessar plataforma">
                                Acessar Plataforma →
                            </Link>
                        </div>

                        <div>
                            <ul style={{listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '14px'}}>
                                <li style={{display: 'flex', alignItems: 'center', gap: '14px', background: 'var(--accent-light)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 'var(--radius-md)', padding: '14px 18px'}}>
                                    <CheckCircle2 style={{color: 'var(--primary)'}} size={20} aria-hidden="true"/>
                                    <span style={{fontSize: '15px', fontWeight: 500, color: 'var(--text-1)'}}>Todos os recursos de IA liberados</span>
                                </li>
                                <li style={{display: 'flex', alignItems: 'center', gap: '14px', background: 'var(--accent-light)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 'var(--radius-md)', padding: '14px 18px'}}>
                                    <CheckCircle2 style={{color: 'var(--primary)'}} size={20} aria-hidden="true"/>
                                    <span style={{fontSize: '15px', fontWeight: 500, color: 'var(--text-1)'}}>Layout atualizado e otimizado</span>
                                </li>
                                <li style={{display: 'flex', alignItems: 'center', gap: '14px', background: 'var(--accent-light)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 'var(--radius-md)', padding: '14px 18px'}}>
                                    <CheckCircle2 style={{color: 'var(--primary)'}} size={20} aria-hidden="true"/>
                                    <span style={{fontSize: '15px', fontWeight: 500, color: 'var(--text-1)'}}>Suporte e comunidade</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </section>

            <section id="faq" className="faq-section" aria-labelledby="faqTitle">
                <div className="container">
                    <div className="section-header reveal">
                        <h2 className="section-title" id="faqTitle">Perguntas frequentes</h2>
                    </div>
                    <div className="faq-list" role="list">

                        <div className="faq-item" role="listitem">
                            <div className="faq-question" role="button" tabIndex={0} aria-expanded="false" onClick={toggleFaq} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && toggleFaq(e as unknown as React.MouseEvent)}>
                                <span>Vocês guardam meu extrato bancário?</span>
                                <span className="faq-chevron" aria-hidden="true">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                                </span>
                            </div>
                            <div className="faq-answer">Não. Quando você faz upload de um CSV ou PDF, o arquivo é lido em memória, as transações são extraídas e o arquivo é descartado imediatamente. Nenhum extrato fica armazenado em nossos servidores.</div>
                        </div>

                        <div className="faq-item" role="listitem">
                            <div className="faq-question" role="button" tabIndex={0} aria-expanded="false" onClick={toggleFaq} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && toggleFaq(e as unknown as React.MouseEvent)}>
                                <span>Preciso informar senha do banco?</span>
                                <span className="faq-chevron" aria-hidden="true">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                                </span>
                            </div>
                            <div className="faq-answer">Nunca. O Alpha Cash trabalha com extratos exportados pelo próprio app do seu banco — você baixa o arquivo e faz upload aqui. Não existe integração direta com bancos e nenhuma credencial bancária é solicitada.</div>
                        </div>

                        <div className="faq-item" role="listitem">
                            <div className="faq-question" role="button" tabIndex={0} aria-expanded="false" onClick={toggleFaq} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && toggleFaq(e as unknown as React.MouseEvent)}>
                                <span>É realmente seguro usar?</span>
                                <span className="faq-chevron" aria-hidden="true">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                                </span>
                            </div>
                            <div className="faq-answer">Sim. Seus dados financeiros ficam armazenados com isolamento por conta (row-level security no Supabase) — nenhum outro usuário tem acesso aos seus dados. Toda comunicação é criptografada. Você pode excluir sua conta e todos os dados a qualquer momento.</div>
                        </div>

                        <div className="faq-item" role="listitem">
                            <div className="faq-question" role="button" tabIndex={0} aria-expanded="false" onClick={toggleFaq} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && toggleFaq(e as unknown as React.MouseEvent)}>
                                <span>Por que é gratuito?</span>
                                <span className="faq-chevron" aria-hidden="true">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                                </span>
                            </div>
                            <div className="faq-answer">O Alpha Cash está em fase de demonstração, desenvolvido de forma independente. O objetivo agora é validar o produto com usuários reais. Se ele te ajudar, considere apoiar com um PIX — isso ajuda a manter os servidores no ar.</div>
                        </div>

                        <div className="faq-item" role="listitem">
                            <div className="faq-question" role="button" tabIndex={0} aria-expanded="false" onClick={toggleFaq} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && toggleFaq(e as unknown as React.MouseEvent)}>
                                <span>Quais bancos são suportados?</span>
                                <span className="faq-chevron" aria-hidden="true">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                                </span>
                            </div>
                            <div className="faq-answer">Atualmente: Nubank (CSV), PicPay (PDF), Pluxee/Sodexo (PDF), Banco do Brasil (PDF), Caixa Econômica Federal (PDF) e Banco Inter (PDF). Também aceitamos arquivos .OFX, compatíveis com Itaú, Bradesco e Santander.</div>
                        </div>

                    </div>
                </div>
            </section>

            <section className="cta-section" aria-labelledby="ctaTitle">
                <div className="cta-inner reveal">
                    <div className="cta-label">
                        <div className="cta-dot" aria-hidden="true"></div>
                        DISPONÍVEL AGORA
                    </div>
                    <h2 className="cta-title" id="ctaTitle">
                        Pronto para organizar<br/>suas finanças?
                    </h2>
                    <p className="cta-subtitle">Acesso automático e rápido sob um novo ecossistema financeiro premium.</p>
                    <Link href="/dashboard" className="btn cta-btn" aria-label="Acessar o Alpha Cash">
                        Acessar Sistema →
                    </Link>
                    <div className="cta-features" role="list">
                        <div className="cta-feat" role="listitem"><span className="cta-feat-check" aria-hidden="true">✓</span> Controle total</div>
                        <div className="cta-feat" role="listitem"><span className="cta-feat-check" aria-hidden="true">✓</span> Exporte seus dados</div>
                    </div>
                </div>
            </section>

            {/* Seção de doação PIX */}
            <section className="pix-section" aria-labelledby="donateTitle">
                <div className="pix-inner reveal">
                    <h2 id="donateTitle" className="pix-section-title">
                        Ajude a manter o Alpha Cash gratuito
                    </h2>
                    <p className="pix-section-sub">
                        O Alpha Cash está em fase demo e é mantido de forma independente.<br/>
                        Se ele te ajudou, considere contribuir com qualquer valor.
                    </p>
                    <PixDonateCard variant="landing" />
                </div>
            </section>

            <footer className="footer" role="contentinfo">
                <div className="container">
                    <div className="footer-human-grid">

                        {/* ── Coluna esquerda: brand + autor ── */}
                        <div className="footer-human-brand">
                            <NavbarLogo theme="dark" />
                            <p className="footer-tagline" style={{marginTop: '14px', marginBottom: '20px'}}>
                                Inteligência financeira pessoal.<br/>Controle total, sem complicação.
                            </p>
                            <p style={{fontSize: '11px', color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '10px', fontWeight: 600}}>
                                Desenvolvido de forma independente por
                            </p>
                            <a
                                href="https://www.linkedin.com/in/thiago-souza-15bb92367/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="footer-author-link"
                                aria-label="LinkedIn de Jose Thiago de Oliveira Souza"
                            >
                                <div className="footer-author-avatar" aria-hidden="true">TS</div>
                                <div>
                                    <div style={{fontSize: '14px', fontWeight: 700, color: '#fff', lineHeight: 1.2}}>Jose Thiago</div>
                                    <div style={{display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#A78BFA', marginTop: '2px'}}>
                                        <Linkedin size={11} />
                                        linkedin.com/in/thiago-souza
                                    </div>
                                </div>
                            </a>
                        </div>

                        {/* ── Coluna centro: navegação ── */}
                        <div className="footer-human-nav">
                            <div className="footer-col-title">Navegar</div>
                            <a href="/">Início</a>
                            <a href="#features">Funcionalidades</a>
                            <a href="#banks">Bancos suportados</a>
                            <a href="#security">Segurança</a>
                            <a href="#faq">FAQ</a>
                            <div className="footer-col-title" style={{marginTop: '24px'}}>Legal</div>
                            <a href="/privacy">Política de Privacidade</a>
                            <a href="/terms">Termos de Uso</a>
                        </div>

                        {/* ── Coluna direita: PIX ── */}
                        <div className="footer-human-pix">
                            <div className="footer-col-title">Apoie o projeto</div>
                            <p style={{fontSize: '13px', color: 'rgba(255,255,255,0.5)', lineHeight: 1.6, marginBottom: '16px'}}>
                                O Alpha Cash é gratuito e mantido de forma independente. Se ele te ajudou, qualquer contribuição faz diferença.
                            </p>
                            <PixDonateCard variant="inline" />
                            <a
                                href="mailto:sitegentech@gmail.com"
                                style={{display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'rgba(255,255,255,0.45)', textDecoration: 'none', marginTop: '16px', transition: 'color 0.2s'}}
                                onMouseEnter={e => (e.currentTarget.style.color = '#fff')}
                                onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.45)')}
                            >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                                sitegentech@gmail.com
                            </a>
                        </div>

                    </div>

                    <div className="footer-bottom" style={{flexDirection: 'column', alignItems: 'flex-start', gap: '6px'}}>
                        <p>© 2026 Alpha Cash · Projeto independente em fase demo · 🇧🇷 Feito no Brasil</p>
                        <p style={{fontSize: '12px', color: 'rgba(255,255,255,0.28)'}}>
                            Não somos um banco. Não armazenamos senhas ou credenciais bancárias.
                        </p>
                    </div>
                </div>
            </footer>
        </div>
    );
}