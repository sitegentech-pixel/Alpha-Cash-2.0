import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * GET /auth/callback
 *
 * Handles all Supabase auth redirects:
 *  - Email confirmation (signup)
 *  - Password reset magic link
 *  - OAuth (Google, GitHub, etc.)
 *
 * Supabase redirects here with ?code=… after the user clicks the email link.
 * We exchange the code for a session (sets the auth cookie) and then send
 * the user to their destination.
 */
export async function GET(request: NextRequest) {
    const requestUrl = new URL(request.url);
    const code = requestUrl.searchParams.get('code');
    const next = requestUrl.searchParams.get('next') ?? '/dashboard';
    const error = requestUrl.searchParams.get('error');
    const errorDescription = requestUrl.searchParams.get('error_description');

    // OAuth / magic-link error from Supabase
    if (error) {
        console.error('[auth/callback] error from Supabase:', error, errorDescription);
        return NextResponse.redirect(
            new URL(`/login?error=${encodeURIComponent(error)}`, request.url)
        );
    }

    if (code) {
        // We must set the cookie on the response that will be sent back to the browser.
        const redirectResponse = NextResponse.redirect(new URL(next, request.url));

        const supabase = createServerClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            {
                cookies: {
                    getAll() {
                        return request.cookies.getAll();
                    },
                    setAll(cookiesToSet) {
                        cookiesToSet.forEach(({ name, value, options }) => {
                            redirectResponse.cookies.set(name, value, options);
                        });
                    },
                },
            }
        );

        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

        if (exchangeError) {
            console.error('[auth/callback] exchangeCodeForSession failed:', exchangeError.message);
            return NextResponse.redirect(
                new URL('/login?error=callback_error', request.url)
            );
        }

        return redirectResponse;
    }

    // No code and no error — shouldn't happen in normal flow
    return NextResponse.redirect(new URL('/login', request.url));
}
