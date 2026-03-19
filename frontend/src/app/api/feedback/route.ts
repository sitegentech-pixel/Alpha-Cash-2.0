import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET() {
  try {
    const { data: feedbacks, error } = await supabase
      .from('feedbacks')
      .select('*')
      .eq('approved', true)
      .order('created_at', { ascending: false })
      .limit(3);

    if (error) throw error;

    return NextResponse.json({ feedbacks: feedbacks || [] });
  } catch (error: any) {
    console.error('Erro ao buscar feedbacks:', error);
    return NextResponse.json({ feedbacks: [], error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, message, rating } = body;

    // Validações
    if (!name || !message || !rating) {
      return NextResponse.json(
        { error: 'Nome, mensagem e avaliação são obrigatórios' },
        { status: 400 }
      );
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: 'Avaliação deve ser entre 1 e 5' },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from('feedbacks')
      .insert({
        name: (name || 'Anônimo').trim(),
        email: email?.trim() || null,
        message: (message || '').trim(),
        rating: Number(rating || 5),
        approved: false,
      });

    if (error) {
      // Log completo para debugging
      console.error('[Feedback API] Erro Supabase:', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json(
        { error: error.message, code: error.code, hint: error.hint },
        { status: 500 }
      );
    }

    console.log('[Feedback API] Feedback salvo com sucesso');
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[Feedback API] Erro inesperado:', error);
    return NextResponse.json({ error: error.message || 'Erro interno' }, { status: 500 });
  }
}
