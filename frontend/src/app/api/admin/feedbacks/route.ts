import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

// Admin client bypasses RLS
const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

async function getSessionUser() {
    const cookieStore = await cookies();
    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() { return cookieStore.getAll(); },
                setAll() {},
            },
        }
    );
    const { data: { user } } = await supabase.auth.getUser();
    return { supabase, user };
}

export async function GET() {
    try {
        const { supabase, user } = await getSessionUser();

        if (!user) {
            return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
        }

        // Check if user is admin (with fallback if role column doesn't exist)
        const { data: profile } = await supabase
            .from('user_profiles')
            .select('role')
            .eq('user_id', user.id)
            .single();

        // Allow access if admin OR if it's the hardcoded admin email (fallback)
        const isAdmin = profile?.role === 'admin' || user.email === 'sitegentech@gmail.com';

        if (!isAdmin) {
            return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
        }

        // Fetch all feedbacks bypassing RLS using admin client
        const { data: feedbacks, error } = await supabaseAdmin
            .from('feedbacks')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Supabase error fetching feedbacks:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        return NextResponse.json({ feedbacks: feedbacks || [] });
    } catch (error: any) {
        console.error('Error in admin feedbacks API:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
