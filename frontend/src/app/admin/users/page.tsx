'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Search, RefreshCw } from 'lucide-react';
import UserTable, { type AdminUser } from '@/components/admin/UserTable';

export default function UsersPage() {
    const supabase = createClient();

    const [users, setUsers] = useState<AdminUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);

    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const { data } = await supabase
                .from('admin_users_stats')
                .select('*')
                .order('created_at', { ascending: false });
            setUsers(data || []);
        } catch (err) {
            console.error('Error loading users:', err);
        } finally {
            setLoading(false);
        }
    }, [supabase]);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    const logAction = useCallback(
        async (action: string, targetUserId: string) => {
            const { data: { session } } = await supabase.auth.getSession();
            const target = users.find((u) => u.id === targetUserId);
            await supabase.from('admin_audit_logs').insert({
                admin_id: session?.user.id,
                admin_email: session?.user.email,
                action,
                target_user_id: targetUserId,
                target_user_email: target?.email,
                details: { timestamp: new Date().toISOString() },
            });
        },
        [supabase, users]
    );

    const handleBan = useCallback(
        async (userId: string) => {
            if (!confirm('Banir este usuário?')) return;
            await supabase
                .from('user_profiles')
                .update({ role: 'banned', is_active: false })
                .eq('user_id', userId);
            await logAction('user_banned', userId);
            loadUsers();
        },
        [supabase, logAction, loadUsers]
    );

    const handleActivate = useCallback(
        async (userId: string) => {
            await supabase
                .from('user_profiles')
                .update({ role: 'user', is_active: true })
                .eq('user_id', userId);
            await logAction('user_activated', userId);
            loadUsers();
        },
        [supabase, logAction, loadUsers]
    );

    const handleDeleteRequest = useCallback(
        async (userId: string) => {
            if (!confirm('Registrar solicitação de deleção nos logs?')) return;
            await logAction('user_deletion_requested', userId);
            alert('Solicitação registrada. Delete o usuário pelo Supabase Dashboard.');
        },
        [logAction]
    );

    const today = new Date();
    const filtered = users.filter((u) => {
        const s = search.toLowerCase();
        const matchSearch =
            u.email?.toLowerCase().includes(s) || u.full_name?.toLowerCase().includes(s);
        const matchRole = roleFilter === 'all' || u.role === roleFilter;
        return matchSearch && matchRole;
    });

    const activeToday = users.filter(
        (u) => u.last_login_at && new Date(u.last_login_at) > new Date(today.getTime() - 86_400_000)
    ).length;

    const newThisWeek = users.filter(
        (u) => new Date(u.created_at) > new Date(today.getTime() - 7 * 86_400_000)
    ).length;

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Usuários</h1>
                    <p className="text-gray-500 mt-1 font-medium">
                        Gestão de todos os usuários cadastrados
                    </p>
                </div>
                <button
                    onClick={loadUsers}
                    disabled={loading}
                    className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all disabled:opacity-50"
                >
                    <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                    Atualizar
                </button>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                    <p className="text-sm font-semibold text-gray-500 mb-1">Total de Usuários</p>
                    <p className="text-3xl font-black text-gray-900">{users.length.toLocaleString('pt-BR')}</p>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                    <p className="text-sm font-semibold text-gray-500 mb-1">Ativos Hoje</p>
                    <p className="text-3xl font-black text-emerald-600">{activeToday}</p>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                    <p className="text-sm font-semibold text-gray-500 mb-1">Novos (7 dias)</p>
                    <p className="text-3xl font-black text-indigo-600">{newThisWeek}</p>
                </div>
            </div>

            {/* Table Card */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                {/* Filters */}
                <div className="p-6 border-b border-gray-200 flex flex-wrap gap-3 items-center justify-between">
                    <p className="text-sm font-semibold text-gray-500">
                        {filtered.length} usuário{filtered.length !== 1 ? 's' : ''} exibido{filtered.length !== 1 ? 's' : ''}
                    </p>
                    <div className="flex flex-wrap gap-3">
                        <div className="relative">
                            <Search
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                size={15}
                            />
                            <input
                                type="text"
                                placeholder="Buscar por email ou nome..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-200 outline-none font-medium text-gray-700 min-w-[220px]"
                            />
                        </div>
                        <select
                            title="Filtro de role"
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                            className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 focus:ring-2 focus:ring-indigo-200 outline-none"
                        >
                            <option value="all">Todos os Roles</option>
                            <option value="user">Usuários</option>
                            <option value="admin">Admins</option>
                            <option value="banned">Banidos</option>
                        </select>
                    </div>
                </div>

                {loading ? (
                    <div className="py-20 flex justify-center">
                        <div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full" />
                    </div>
                ) : (
                    <UserTable
                        users={filtered}
                        onView={setSelectedUser}
                        onBan={handleBan}
                        onActivate={handleActivate}
                        onDeleteRequest={handleDeleteRequest}
                    />
                )}
            </div>

            {/* User Modal */}
            {selectedUser && (
                <div
                    className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
                    onClick={() => setSelectedUser(null)}
                >
                    <div
                        className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-8"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-2xl font-black text-gray-900">Detalhes do Usuário</h2>
                            <button
                                onClick={() => setSelectedUser(null)}
                                title="Fechar"
                                className="p-2 hover:bg-gray-100 rounded-xl text-gray-600 font-bold text-lg transition-colors"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            {[
                                { label: 'Nome', value: selectedUser.full_name || 'Não informado' },
                                { label: 'Email', value: selectedUser.email },
                                { label: 'Role', value: selectedUser.role?.toUpperCase() },
                                { label: 'Plano', value: selectedUser.subscription_tier?.toUpperCase() },
                            ].map(({ label, value }) => (
                                <div key={label}>
                                    <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-1">
                                        {label}
                                    </p>
                                    <p className="font-semibold text-gray-900">{value}</p>
                                </div>
                            ))}
                            <div className="col-span-2">
                                <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-1">
                                    ID
                                </p>
                                <p className="font-mono text-sm text-gray-600 break-all">{selectedUser.id}</p>
                            </div>
                        </div>
                        <div className="pt-5 mt-5 border-t border-gray-100">
                            <h3 className="font-bold text-gray-900 mb-3">Estatísticas</h3>
                            <div className="grid grid-cols-3 gap-3">
                                {[
                                    { label: 'Transações', val: selectedUser.total_transactions },
                                    { label: 'Conversas IA', val: selectedUser.total_conversations },
                                    { label: 'Msgs IA', val: selectedUser.total_messages },
                                ].map(({ label, val }) => (
                                    <div key={label} className="text-center p-4 bg-gray-50 rounded-2xl">
                                        <p className="text-2xl font-black text-gray-900">{val ?? 0}</p>
                                        <p className="text-xs text-gray-500 mt-1 font-medium">{label}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
