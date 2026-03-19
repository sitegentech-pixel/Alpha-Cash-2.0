'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
    Users,
    Activity,
    MessageSquare,
    TrendingUp,
    Search,
    Ban,
    CheckCircle,
    Trash2,
    Eye,
    RefreshCw,
} from 'lucide-react';
import MetricsCard from '@/components/admin/MetricsCard';
import UserTable, { type AdminUser } from '@/components/admin/UserTable';
import Link from 'next/link';

interface SystemMetrics {
    total_users: number;
    new_users_today: number;
    active_users_today: number;
    banned_users: number;
    total_transactions: number;
    transactions_today: number;
    total_ai_conversations: number;
    ai_conversations_today: number;
}

export default function AdminDashboard() {
    const router = useRouter();
    const supabase = createClient();

    const [isAdmin, setIsAdmin] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);

    const checkAdminAccess = useCallback(async () => {
        try {
            const {
                data: { session },
            } = await supabase.auth.getSession();

            if (!session) {
                router.push('/login');
                return;
            }

            const { data: profile } = await supabase
                .from('user_profiles')
                .select('role')
                .eq('user_id', session.user.id)
                .single();

            if (profile?.role !== 'admin') {
                router.push('/dashboard');
                return;
            }

            setIsAdmin(true);
        } catch {
            router.push('/dashboard');
        }
    }, [router, supabase]);

    const loadData = useCallback(async () => {
        setRefreshing(true);
        try {
            await supabase.rpc('update_system_metrics');

            const { data: usersData } = await supabase
                .from('admin_users_stats')
                .select('*')
                .order('created_at', { ascending: false });

            setUsers(usersData || []);

            const { data: metricsData } = await supabase
                .from('system_metrics')
                .select('*')
                .order('metric_date', { ascending: false })
                .limit(1)
                .single();

            setMetrics(metricsData);
        } catch (err) {
            console.error('Error loading admin data:', err);
        } finally {
            setRefreshing(false);
            setLoading(false);
        }
    }, [supabase]);

    useEffect(() => {
        checkAdminAccess().then(() => loadData());
    }, [checkAdminAccess, loadData]);

    const logAdminAction = useCallback(
        async (action: string, targetUserId: string) => {
            const {
                data: { session },
            } = await supabase.auth.getSession();
            const targetUser = users.find((u) => u.id === targetUserId);

            await supabase.from('admin_audit_logs').insert({
                admin_id: session?.user.id,
                admin_email: session?.user.email,
                action,
                target_user_id: targetUserId,
                target_user_email: targetUser?.email,
                details: { timestamp: new Date().toISOString() },
            });
        },
        [supabase, users]
    );

    const handleBanUser = useCallback(
        async (userId: string) => {
            if (!confirm('Tem certeza que deseja banir este usuário?')) return;
            await supabase
                .from('user_profiles')
                .update({ role: 'banned', is_active: false })
                .eq('user_id', userId);
            await logAdminAction('user_banned', userId);
            loadData();
        },
        [supabase, logAdminAction, loadData]
    );

    const handleActivateUser = useCallback(
        async (userId: string) => {
            await supabase
                .from('user_profiles')
                .update({ role: 'user', is_active: true })
                .eq('user_id', userId);
            await logAdminAction('user_activated', userId);
            loadData();
        },
        [supabase, logAdminAction, loadData]
    );

    const handleDeleteRequest = useCallback(
        async (userId: string) => {
            if (
                !confirm(
                    'ATENÇÃO: Deleções permanentes devem ser feitas pelo Supabase Dashboard. Deseja registrar a solicitação?'
                )
            )
                return;
            await logAdminAction('user_deletion_requested', userId);
            alert('Solicitação de deleção registrada nos logs administrativos.');
        },
        [logAdminAction]
    );

    const filteredUsers = users.filter((user) => {
        const search = searchTerm.toLowerCase();
        const matchesSearch =
            user.email?.toLowerCase().includes(search) ||
            user.full_name?.toLowerCase().includes(search);
        const matchesRole = roleFilter === 'all' || user.role === roleFilter;
        return matchesSearch && matchesRole;
    });

    if (!isAdmin || loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full mx-auto mb-4" />
                    <p className="text-gray-500 font-medium">Verificando acesso...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-black text-gray-900">Dashboard</h1>
                    <p className="text-gray-500 mt-1 font-medium">
                        Visão geral do Alpha Cash 2.0
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={loadData}
                        disabled={refreshing}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all disabled:opacity-50"
                    >
                        <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
                        Atualizar
                    </button>
                    <button
                        onClick={() => router.push('/dashboard')}
                        className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
                    >
                        ← Ir ao App
                    </button>
                </div>
            </div>

            {/* Metrics Grid */}
            {metrics && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    <MetricsCard
                        title="Total de Usuários"
                        value={metrics.total_users}
                        icon={<Users size={22} className="text-indigo-600" />}
                        iconBg="bg-indigo-50"
                        subtitle={`+${metrics.new_users_today} cadastros hoje`}
                    />
                    <MetricsCard
                        title="Ativos Hoje"
                        value={metrics.active_users_today}
                        icon={<Activity size={22} className="text-emerald-600" />}
                        iconBg="bg-emerald-50"
                    />
                    <MetricsCard
                        title="Transações"
                        value={metrics.total_transactions}
                        icon={<TrendingUp size={22} className="text-blue-600" />}
                        iconBg="bg-blue-50"
                        subtitle={`+${metrics.transactions_today} hoje`}
                    />
                    <MetricsCard
                        title="Conversas com IA"
                        value={metrics.total_ai_conversations}
                        icon={<MessageSquare size={22} className="text-gray-700" />}
                        iconBg="bg-gray-100"
                        subtitle={`+${metrics.ai_conversations_today} hoje`}
                    />
                </div>
            )}

            {/* Quick links */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Link
                    href="/admin/users"
                    className="bg-white border border-gray-200 rounded-2xl p-5 hover:shadow-md hover:border-indigo-200 transition-all group"
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-indigo-50 rounded-xl group-hover:bg-indigo-100 transition-colors">
                            <Users size={20} className="text-indigo-600" />
                        </div>
                        <div>
                            <p className="font-bold text-gray-900">Gerenciar Usuários</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Visualizar, banir e gerenciar contas
                            </p>
                        </div>
                    </div>
                </Link>
                <Link
                    href="/admin/feedbacks"
                    className="bg-white border border-gray-200 rounded-2xl p-5 hover:shadow-md hover:border-indigo-200 transition-all group"
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-gray-100 rounded-xl group-hover:bg-gray-200 transition-colors">
                            <MessageSquare size={20} className="text-gray-700" />
                        </div>
                        <div>
                            <p className="font-bold text-gray-900">Ver Feedbacks</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Avaliações e comentários dos usuários
                            </p>
                        </div>
                    </div>
                </Link>
            </div>

            {/* Users Table Section */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                {/* Filters */}
                <div className="p-6 border-b border-gray-200">
                    <div className="flex flex-wrap gap-4 items-center justify-between">
                        <h2 className="text-lg font-black text-gray-900">Todos os Usuários</h2>
                        <div className="flex flex-wrap gap-3">
                            <div className="relative">
                                <Search
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                    size={16}
                                />
                                <input
                                    type="text"
                                    placeholder="Buscar por email ou nome..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-200 outline-none font-medium text-gray-700 min-w-[240px]"
                                />
                            </div>
                            <select
                                title="Filtrar por Role"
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
                </div>

                <UserTable
                    users={filteredUsers}
                    onView={setSelectedUser}
                    onBan={handleBanUser}
                    onActivate={handleActivateUser}
                    onDeleteRequest={handleDeleteRequest}
                />
            </div>

            {/* User Details Modal */}
            {selectedUser && (
                <UserDetailsModal user={selectedUser} onClose={() => setSelectedUser(null)} />
            )}
        </div>
    );
}

function UserDetailsModal({
    user,
    onClose,
}: {
    user: AdminUser;
    onClose: () => void;
}) {
    return (
        <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={onClose}
        >
            <div
                className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-8 animate-scale-in"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-black text-gray-900">Detalhes do Usuário</h2>
                    <button
                        onClick={onClose}
                        title="Fechar"
                        className="p-2 hover:bg-gray-100 rounded-xl transition-colors text-gray-600 text-lg font-bold"
                    >
                        ✕
                    </button>
                </div>

                <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                        {[
                            { label: 'Nome', value: user.full_name || 'Não informado' },
                            { label: 'Email', value: user.email },
                            { label: 'Plano', value: user.subscription_tier?.toUpperCase() },
                            { label: 'Role', value: user.role?.toUpperCase() },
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
                            <p className="font-mono text-sm text-gray-600 break-all">{user.id}</p>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-gray-200">
                        <h3 className="font-bold text-gray-900 mb-3">Estatísticas</h3>
                        <div className="grid grid-cols-3 gap-3">
                            {[
                                { label: 'Transações', value: user.total_transactions },
                                { label: 'Conversas IA', value: user.total_conversations },
                                { label: 'Mensagens IA', value: user.total_messages },
                            ].map(({ label, value }) => (
                                <div key={label} className="text-center p-4 bg-gray-50 rounded-2xl">
                                    <p className="text-2xl font-black text-gray-900">
                                        {value?.toLocaleString() ?? 0}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-1 font-medium">{label}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
