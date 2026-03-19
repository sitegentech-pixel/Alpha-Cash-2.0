import AdminSidebar from '@/components/admin/AdminSidebar';

export const metadata = {
    title: 'Admin Panel — Alpha Cash 2.0',
    description: 'Painel administrativo do Alpha Cash',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen bg-gray-50">
            <AdminSidebar />
            <main className="flex-1 overflow-auto">
                <div className="p-8 max-w-7xl mx-auto">
                    {children}
                </div>
            </main>
        </div>
    );
}
