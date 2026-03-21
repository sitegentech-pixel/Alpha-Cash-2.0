'use client';

import React, { useState, useRef } from 'react';
import { X, Upload, CheckCircle, AlertCircle, Loader2, FileText, File } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { BANK_DISPLAY_NAME, type SupportedBank } from '@/lib/api-logic/detect-bank';

interface FileUploadStatus {
    file: File;
    status: 'pending' | 'processing' | 'success' | 'error';
    bank?: SupportedBank;
    inserted?: number;
    duplicates?: number;
    total?: number;
    error?: string;
}

interface MassUploadModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export const MassUploadModal = ({ isOpen, onClose, onSuccess }: MassUploadModalProps) => {
    const [files, setFiles] = useState<FileUploadStatus[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFiles = (selectedFiles: FileList | null) => {
        if (!selectedFiles) return;

        const newFiles: FileUploadStatus[] = Array.from(selectedFiles).map(file => ({
            file,
            status: 'pending'
        }));

        setFiles(prev => [...prev, ...newFiles]);
        processFiles(newFiles);
    };

    const processFiles = async (filesToProcess: FileUploadStatus[]) => {
        const { data: { session } } = await supabase.auth.getSession();

        for (const fileStatus of filesToProcess) {
            setFiles(prev => prev.map(f =>
                f.file === fileStatus.file ? { ...f, status: 'processing' } : f
            ));

            try {
                const formData = new FormData();
                formData.append('file', fileStatus.file);

                const headers: Record<string, string> = {};
                if (session?.access_token) {
                    headers['Authorization'] = `Bearer ${session.access_token}`;
                }

                const response = await fetch('/api/import', {
                    method: 'POST',
                    headers,
                    body: formData,
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || errorData.error || 'Erro no upload');
                }

                const result = await response.json();

                setFiles(prev => prev.map(f =>
                    f.file === fileStatus.file
                        ? {
                            ...f,
                            status: 'success',
                            bank: result.bank,
                            inserted: result.inserted,
                            duplicates: result.duplicates,
                            total: result.total
                        }
                        : f
                ));

            } catch (error: any) {
                setFiles(prev => prev.map(f =>
                    f.file === fileStatus.file
                        ? { ...f, status: 'error', error: error.message }
                        : f
                ));
            }
        }

        const allDone = filesToProcess.every(fp => {
            const current = files.find(f => f.file === fp.file);
            return current?.status === 'success' || current?.status === 'error';
        });

        if (allDone) onSuccess();
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => setIsDragging(false);

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
    };

    const handleClose = () => {
        setFiles([]);
        onClose();
    };

    if (!isOpen) return null;

    const allCompleted = files.length > 0 && files.every(f => f.status === 'success' || f.status === 'error');
    const successCount = files.filter(f => f.status === 'success').length;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[80vh] flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <div>
                        <h2 className="text-xl font-bold text-gray-800">Upload em Massa</h2>
                        <p className="text-sm text-gray-500 mt-1">
                            {files.length === 0
                                ? 'Selecione múltiplos arquivos CSV, PDF ou OFX'
                                : `${successCount} de ${files.length} processados`}
                        </p>
                    </div>
                    <button
                        onClick={handleClose}
                        className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
                    >
                        <X size={16} className="text-gray-600" />
                    </button>
                </div>

                {/* Drop Zone */}
                {files.length === 0 && (
                    <div
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        className={`m-6 border-2 border-dashed rounded-2xl p-12 flex flex-col items-center justify-center transition-all cursor-pointer ${
                            isDragging
                                ? 'border-indigo-500 bg-indigo-50'
                                : 'border-gray-200 hover:border-indigo-300 hover:bg-gray-50'
                        }`}
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <div className="w-16 h-16 rounded-full bg-indigo-100 flex items-center justify-center mb-4">
                            <Upload size={32} className="text-indigo-600" />
                        </div>
                        <p className="text-base font-semibold text-gray-800 mb-2">
                            Arraste arquivos aqui ou clique para selecionar
                        </p>
                        <p className="text-sm text-gray-500">
                            Nubank, Inter (CSV) · PicPay, Pluxee, BB, Caixa (PDF)
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                            Também aceitamos arquivos .OFX do Itaú, Bradesco, Santander e outros
                        </p>
                    </div>
                )}

                {/* File List */}
                {files.length > 0 && (
                    <div className="flex-1 overflow-y-auto p-6 space-y-3">
                        {files.map((fileStatus, index) => (
                            <div
                                key={index}
                                className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl border border-gray-100"
                            >
                                <div className="flex-shrink-0">
                                    {fileStatus.file.name.endsWith('.pdf') ? (
                                        <FileText size={24} className="text-red-500" />
                                    ) : fileStatus.file.name.endsWith('.ofx') || fileStatus.file.name.endsWith('.qfx') ? (
                                        <FileText size={24} className="text-blue-500" />
                                    ) : (
                                        <File size={24} className="text-green-500" />
                                    )}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-gray-800 truncate">
                                        {fileStatus.file.name}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        {fileStatus.status === 'pending' && '⏳ Aguardando...'}
                                        {fileStatus.status === 'processing' && '🔄 Processando...'}
                                        {fileStatus.status === 'success' && (
                                            <span className="text-green-600">
                                                Extrato do {fileStatus.bank ? BANK_DISPLAY_NAME[fileStatus.bank] ?? fileStatus.bank : 'banco'} importado com sucesso — {fileStatus.inserted} transações
                                                {fileStatus.duplicates && fileStatus.duplicates > 0
                                                    ? ` (${fileStatus.duplicates} duplicadas ignoradas)`
                                                    : ''}
                                            </span>
                                        )}
                                        {fileStatus.status === 'error' && (
                                            <span className="text-red-600">❌ {fileStatus.error}</span>
                                        )}
                                    </p>
                                </div>

                                <div className="flex-shrink-0">
                                    {fileStatus.status === 'processing' && (
                                        <Loader2 size={20} className="animate-spin text-indigo-600" />
                                    )}
                                    {fileStatus.status === 'success' && (
                                        <CheckCircle size={20} className="text-green-600" />
                                    )}
                                    {fileStatus.status === 'error' && (
                                        <AlertCircle size={20} className="text-red-600" />
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Footer */}
                <div className="p-6 border-t border-gray-100 flex gap-3">
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept=".csv,.pdf,.ofx,.qfx"
                        onChange={(e) => handleFiles(e.target.files)}
                        className="hidden"
                    />

                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={files.length > 0 && !allCompleted}
                        className="flex-1 px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {files.length === 0 ? 'Selecionar Arquivos' : 'Adicionar Mais'}
                    </button>

                    <button
                        onClick={handleClose}
                        className="flex-1 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors"
                    >
                        {allCompleted ? 'Concluir' : 'Fechar'}
                    </button>
                </div>
            </div>
        </div>
    );
};
