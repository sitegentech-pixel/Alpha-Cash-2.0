import { createClient } from './server';

/**
 * Reliably retrieves the current authenticated user's access token and ID
 * from the server-side Supabase SSR client using getUser() (not getSession()).
 * getUser() is required in Next.js API routes to correctly read session cookies.
 */
export async function getSessionToken(): Promise<{ token: string; userId: string } | null> {
    try {
        const supabase = await createClient();
        // getUser() validates the JWT from the cookie — required for API routes
        const { data: { user }, error } = await supabase.auth.getUser();

        if (error || !user) {
            console.warn('[getSessionToken] No valid session:', error?.message);
            return null;
        }

        // Get the session to retrieve the access token
        const { data: { session } } = await supabase.auth.getSession();

        if (!session?.access_token) {
            console.warn('[getSessionToken] No access token in session');
            return null;
        }

        return { token: session.access_token, userId: user.id };
    } catch (err) {
        console.error('[getSessionToken] Failed to get session:', err);
        return null;
    }
}
