'use client';

import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Eye, Ban, CheckCircle, Trash2 } from 'lucide-react';

export interface AdminUser {
    id: string;
    email: string;
    full_name: string | null;
    role: string;
    is_active: boolean;
    created_at: string;
    last_login_at: string | null;
    subscription_tier: string;
    total_transactions: number;
    total_conversations: number;
    total_messages: number;
}

interface UserTableProps {
    users: AdminUser[];
    onView: (user: AdminUser) => void;
    onBan: (userId: string) => void;
    onActivate: (userId: string) => void;
    onDeleteRequest: (userId: string) => void;
}

const ROLE_STYLES: Record<string, string> = {
    admin: 'bg-indigo-100 text-indigo-700',
    banned: 'bg-red-100 text-red-700',
    user: 'bg-emerald-100 text-emerald-700',
};

export default function UserTable({
    users,
    onView,
    onBan,
    onActivate,
    onDeleteRequest,
}: UserTableProps) {
    if (users.length === 0) {
        return (
            <div className="py-16 text-center text-gray-400 font-medium">
                Nenhum usuário encontrado
            </div>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                        {['Usuário', 'Role', 'Atividade', 'Stats', 'Ações'].map((col, i) => (
                            <th
                                key={col}
                                className={`px-6 py-4 text-xs font-black text-gray-600 uppercase tracking-wider ${
                                    i === 4 ? 'text-right' : 'text-left'
                                }`}
                            >
                                {col}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                    {users.map((user) => (
                        <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                            {/* User info */}
                            <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 bg-indigo-100 rounded-full flex items-center justify-center shrink-0">
                                        <span className="text-indigo-600 font-black text-sm">
                                            {(user.full_name || user.email).charAt(0).toUpperCase()}
                                        </span>
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-900 text-sm">
                                            {user.full_name || 'Sem nome'}
                                        </p>
                                        <p className="text-xs text-gray-500">{user.email}</p>
                                        <p className="text-xs text-gray-400 mt-0.5">
                                            Criado{' '}
                                            {formatDistanceToNow(new Date(user.created_at), {
                                                addSuffix: true,
                                                locale: ptBR,
                                            })}
                                        </p>
                                    </div>
                                </div>
                            </td>

                            {/* Role */}
                            <td className="px-6 py-4">
                                <span
                                    className={`inline-flex px-3 py-1 rounded-full text-xs font-bold uppercase ${
                                        ROLE_STYLES[user.role] ?? 'bg-gray-100 text-gray-700'
                                    }`}
                                >
                                    {user.role}
                                </span>
                                {!user.is_active && (
                                    <span className="ml-2 inline-flex px-2 py-1 bg-gray-100 text-gray-500 rounded-full text-xs font-bold">
                                        INATIVO
                                    </span>
                                )}
                            </td>

                            {/* Atividade */}
                            <td className="px-6 py-4">
                                <p className="text-sm text-gray-700 font-medium">
                                    {user.last_login_at
                                        ? formatDistanceToNow(new Date(user.last_login_at), {
                                              addSuffix: true,
                                              locale: ptBR,
                                          })
                                        : 'Nunca acessou'}
                                </p>
                            </td>

                            {/* Stats */}
                            <td className="px-6 py-4">
                                <div className="text-sm space-y-1">
                                    <p className="text-gray-700">
                                        <span className="font-bold">{user.total_transactions}</span>{' '}
                                        transações
                                    </p>
                                    <p className="text-gray-700">
                                        <span className="font-bold">{user.total_conversations}</span>{' '}
                                        conversas IA
                                    </p>
                                </div>
                            </td>

                            {/* Ações */}
                            <td className="px-6 py-4 text-right space-x-1">
                                <button
                                    onClick={() => onView(user)}
                                    className="inline-flex p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                    title="Ver detalhes"
                                >
                                    <Eye size={16} />
                                </button>

                                {user.role === 'banned' ? (
                                    <button
                                        onClick={() => onActivate(user.id)}
                                        className="inline-flex p-2 text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                        title="Ativar usuário"
                                    >
                                        <CheckCircle size={16} />
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => onBan(user.id)}
                                        className="inline-flex p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Banir usuário"
                                    >
                                        <Ban size={16} />
                                    </button>
                                )}

                                <button
                                    onClick={() => onDeleteRequest(user.id)}
                                    className="inline-flex p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Deletar usuário"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
