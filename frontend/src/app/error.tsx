'use client';

import Link from 'next/link';

interface ErrorPageProps {
    error: Error & { digest?: string };
    reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
    return (
        <div
            className="min-h-screen flex flex-col items-center justify-center p-6"
            style={{ background: 'var(--background)', color: 'var(--foreground)' }}
        >
            {/* Logo Pulse - vermelho */}
            <div className="w-24 h-24 mb-8">
                <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                    <circle cx="50" cy="50" r="46" stroke="#ef4444" strokeWidth="2" opacity="0.3">
                        <animate attributeName="r" values="46;50;46" dur="2s" repeatCount="indefinite" />
                        <animate attributeName="opacity" values="0.3;0.1;0.3" dur="2s" repeatCount="indefinite" />
                    </circle>
                    <circle cx="50" cy="50" r="38" fill="#1e1b4b" stroke="#ef4444" strokeWidth="1.5" opacity="0.6">
                        <animate attributeName="r" values="38;41;38" dur="2s" repeatCount="indefinite" />
                    </circle>
                    <polyline
                        points="15,50 35,50 45,60 60,25 75,50 85,50"
                        stroke="#ef4444"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                    />
                </svg>
            </div>

            {/* Código */}
            <p className="text-red-400 font-bold text-lg tracking-widest uppercase mb-2">
                Erro 500
            </p>

            {/* Título */}
            <h1 className="text-6xl font-black text-center mb-4" style={{ color: 'var(--foreground)' }}>
                Algo deu errado
            </h1>

            {/* Subtítulo */}
            <p className="text-gray-500 text-center max-w-md mb-4 text-base">
                Ocorreu um erro inesperado. Tente novamente ou volte para a página inicial.
            </p>

            {/* Mensagem de erro em dev */}
            {process.env.NODE_ENV === 'development' && error?.message && (
                <div className="mb-8 px-4 py-3 bg-red-950 border border-red-800 rounded-xl max-w-lg w-full">
                    <p className="text-red-400 text-xs font-mono break-all">{error.message}</p>
                </div>
            )}

            {/* Botões */}
            <div className="flex items-center gap-3 mt-2">
                <button
                    onClick={reset}
                    className="px-8 py-3 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl transition-all hover:scale-105 shadow-lg shadow-red-500/20"
                >
                    Tentar novamente
                </button>
                <Link
                    href="/"
                    className="px-8 py-3 bg-indigo-500 hover:bg-indigo-600 text-white font-bold rounded-xl transition-all hover:scale-105 shadow-lg shadow-indigo-500/20"
                >
                    Voltar para Home
                </Link>
            </div>
        </div>
    );
}
