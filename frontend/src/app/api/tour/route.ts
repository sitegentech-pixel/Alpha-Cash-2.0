import { NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';

/**
 * GET /api/tour
 * Returns whether the current user has seen the guided tour.
 */
export async function GET() {
    const auth = await getSessionToken();
    // Not logged in → treat as "seen" so the tour never shows on public pages
    if (!auth) return NextResponse.json({ has_seen_tour: true });

    const { data, error } = await supabaseAdmin
        .from('user_profiles')
        .select('chat_config')
        .eq('user_id', auth.userId)
        .single();

    if (error || !data) return NextResponse.json({ has_seen_tour: false });

    const hasSeen = !!(data.chat_config as any)?.has_seen_tour;
    return NextResponse.json({ has_seen_tour: hasSeen });
}

/**
 * POST /api/tour
 * Marks the guided tour as seen for the current user.
 */
export async function POST() {
    const auth = await getSessionToken();
    if (!auth) return NextResponse.json({ success: false }, { status: 401 });

    // Read current config to merge (preserving existing keys)
    const { data } = await supabaseAdmin
        .from('user_profiles')
        .select('chat_config')
        .eq('user_id', auth.userId)
        .single();

    const currentConfig = (data?.chat_config as Record<string, unknown>) ?? {};
    const updatedConfig = { ...currentConfig, has_seen_tour: true };

    const { error } = await supabaseAdmin
        .from('user_profiles')
        .update({ chat_config: updatedConfig })
        .eq('user_id', auth.userId);

    if (error) {
        console.error('[tour/route] Failed to mark tour as seen:', error.message);
        return NextResponse.json({ success: false }, { status: 500 });
    }

    return NextResponse.json({ success: true });
}
