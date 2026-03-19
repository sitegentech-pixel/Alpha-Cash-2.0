import { NextRequest, NextResponse } from 'next/server';
import { getSessionToken } from '@/lib/supabase/get-session-token';
import { supabaseAdmin } from '@/lib/api-logic/supabase-service';
import crypto from 'crypto';

const GREETINGS: Record<string, string> = {
    pure: 'Olá! Como posso ajudar?',
    professor: 'Olá! 🎓 Sou seu Professor de Finanças. Como posso ajudar?',
    specialist: 'Olá! 📊 Sou Especialista em Investimentos. Qual análise você precisa?',
    friend: 'E aí! 😊 Tudo bem? O que tá rolando?',
    advisor: 'Olá! 🧭 Sou seu Conselheiro Financeiro. Vamos conversar?',
    analyst: 'Olá! 📈 Sou o Analista de Dados. Pronto para análise?',
    auditor: 'Olá! 🛡️ Sou o Auditor Fiscal. Vamos revisar seus registros?',
    coach: 'E aí! 💪 Sou seu Treinador Financeiro. Pronto para um desafio que vai mudar seus hábitos? Bora!',
    therapist: 'Olá! 🧠 Sou o Psicólogo Financeiro. Estou aqui para entender a relação com o seu dinheiro. Como você está se sentindo financeiramente?'
};

export async function POST(req: NextRequest) {
    try {
        const auth = await getSessionToken();
        if (!auth) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

        const { personality = 'pure' } = await req.json();
        const userId = auth.userId;

        // Finalizar conversas ativas
        await supabaseAdmin
            .from('ai_conversations')
            .update({ is_active: false, ended_at: new Date().toISOString() })
            .eq('user_id', userId)
            .eq('is_active', true);

        const newConvId = crypto.randomUUID();
        const greeting = GREETINGS[personality] || GREETINGS.pure;

        const { error } = await supabaseAdmin
            .from('ai_conversations')
            .insert({
                conversation_id: newConvId,
                user_id: userId,
                user_message: '',
                ai_response: greeting,
                personality,
                is_active: true,
                created_at: new Date().toISOString()
            });

        if (error) throw error;

        return NextResponse.json({ conversationId: newConvId, personality, greeting });
    } catch (error: any) {
        console.error('Error creating conversation:', error);
        return NextResponse.json({ error: 'Failed to create conversation', details: error.message }, { status: 500 });
    }
}
