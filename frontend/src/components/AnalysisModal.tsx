'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import { X, Sparkles, Loader2, AlertCircle } from 'lucide-react';

interface AnalysisModalProps {
    isOpen: boolean;
    onClose: () => void;
    content: string | null;
    isLoading: boolean;
    error: string | null;
}

const AnalysisModal: React.FC<AnalysisModalProps> = ({ isOpen, onClose, content, isLoading, error }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            {/* Modal Container */}
            <div className="relative bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="p-6 border-b border-gray-50 flex items-center justify-between bg-gradient-to-r from-purple-50 to-white">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-purple-600 flex items-center justify-center text-white shadow-lg shadow-purple-200">
                            <Sparkles size={20} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-gray-800">Alpha Advisor</h2>
                            <p className="text-xs text-purple-600 font-medium tracking-wide uppercase">Insights do Oráculo Financeiro</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-gray-600"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content Area */}
                <div className="p-8 overflow-y-auto flex-grow prose prose-purple max-w-none">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-12 gap-4">
                            <Loader2 className="w-10 h-10 text-purple-600 animate-spin" />
                            <div className="text-center">
                                <p className="text-gray-800 font-bold">Analisando sua saúde financeira...</p>
                                <p className="text-sm text-gray-400 mt-1 italic">Consultando o oráculo financeiro e dados do Supabase</p>
                            </div>
                        </div>
                    ) : error ? (
                        <div className="flex flex-col items-center justify-center py-12 gap-4 text-center">
                            <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center text-red-500">
                                <AlertCircle size={32} />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Oops! Algo deu errado.</h3>
                                <p className="text-gray-500 mt-2 max-w-xs mx-auto">{error}</p>
                            </div>
                            <button
                                onClick={onClose}
                                className="mt-4 px-6 py-2 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-800 transition-all shadow-lg"
                            >
                                Tentar novamente mais tarde
                            </button>
                        </div>
                    ) : (
                        <div className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                            <ReactMarkdown
                                components={{
                                    h1: ({ node, ...props }) => <h1 className="text-2xl font-bold text-gray-800 mb-4 mt-6 first:mt-0" {...props} />,
                                    h2: ({ node, ...props }) => <h2 className="text-xl font-bold text-gray-800 mb-3 mt-6" {...props} />,
                                    p: ({ node, ...props }) => <p className="mb-4 text-gray-600 leading-relaxed" {...props} />,
                                    ul: ({ node, ...props }) => <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-600" {...props} />,
                                    li: ({ node, ...props }) => <li className="marker:text-purple-500" {...props} />,
                                    strong: ({ node, ...props }) => <strong className="font-bold text-gray-900" {...props} />,
                                }}
                            >
                                {content || ''}
                            </ReactMarkdown>
                        </div>
                    )}
                </div>

                {/* Footer */}
                {!isLoading && !error && (
                    <div className="p-6 border-t border-gray-50 bg-gray-50/50 flex justify-end">
                        <button
                            onClick={onClose}
                            className="px-8 py-3 bg-gray-900 text-white rounded-2xl font-bold hover:bg-gray-800 transition-all shadow-xl hover:-translate-y-0.5"
                        >
                            Entendi, valeu!
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AnalysisModal;
