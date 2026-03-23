import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
    let supabaseResponse = NextResponse.next({ request });

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
                    supabaseResponse = NextResponse.next({ request })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    )
                },
            },
        }
    );

    const {
        data: { user },
    } = await supabase.auth.getUser();

    const pathname = request.nextUrl.pathname;

    // ROTA PÚBLICA DE API: Feedback da Landing Page
    if (pathname === '/api/feedback' && request.method === 'POST') {
        return supabaseResponse;
    }

    // Nunca interceptar rotas de API com redirect (quebraria chamadas fetch)
    const isApiRoute = pathname.startsWith('/api/');

    // Páginas de autenticação — usuários logados são redirecionados ao dashboard
    const authRoutes = ['/login', '/signup', '/forgot-password', '/reset-password'];
    const isAuthPage = authRoutes.some(route => pathname.startsWith(route));

    // Páginas informacionais — acessíveis por QUALQUER pessoa, logada ou não
    const infoRoutes = ['/privacy', '/terms', '/auth/callback'];
    const isInfoPage = infoRoutes.some(route => pathname.startsWith(route));

    const isPublicPage = isAuthPage || isInfoPage || pathname === '/';

    // Se não está autenticado e tenta acessar rota protegida (exceto APIs)
    if (!user && !isPublicPage && !isApiRoute) {
        return NextResponse.redirect(new URL('/login?error=inactivity', request.url));
    }

    // Se está autenticado e tenta acessar página de auth (login/signup/etc) — redireciona ao dashboard
    // Páginas informacionais (/privacy, /terms) NUNCA redirecionam usuários autenticados
    if (user && isAuthPage && !isApiRoute) {
        return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    // Verificar se usuário está banido ou resolver roles
    if (user) {
        // Obter perfil do usuário bypassing the cache/delay issue - using token or making a DB call
        const { data: profile } = await supabase
            .from('user_profiles')
            .select('role, is_active')
            .eq('user_id', user.id)
            .single();

        if (profile?.role === 'banned' || profile?.is_active === false) {
            await supabase.auth.signOut();
            return NextResponse.redirect(new URL('/login?error=account_banned', request.url));
        }

        // Verificar se possui acesso à rota admin
        const isAdminRoute = request.nextUrl.pathname.startsWith('/admin');
        if (isAdminRoute && profile?.role !== 'admin') {
            return NextResponse.redirect(new URL('/dashboard', request.url));
        }
    }

    return supabaseResponse;
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
};
