'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';

const INACTIVITY_TIMEOUT = 30 * 60 * 1000; // 30 minutos

export function useAutoLogout() {
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        // Não ativar em rotas públicas
        const publicRoutes = ['/', '/login', '/signup', '/forgot-password', '/reset-password'];
        if (publicRoutes.includes(pathname)) return;

        let timeoutId: NodeJS.Timeout;

        const resetTimer = () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(async () => {
                await supabase.auth.signOut();
                router.push('/login?error=inactivity');
            }, INACTIVITY_TIMEOUT);
        };

        // Eventos que resetam o timer
        const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];

        events.forEach(event => {
            document.addEventListener(event, resetTimer);
        });

        resetTimer(); // Iniciar timer

        return () => {
            clearTimeout(timeoutId);
            events.forEach(event => {
                document.removeEventListener(event, resetTimer);
            });
        };
    }, [router, pathname]);
}

// Componente Wrapper para usar no Root Layout
export function AutoLogoutProvider({ children }: { children: React.ReactNode }) {
    useAutoLogout();
    return <>{children}</>;
}
