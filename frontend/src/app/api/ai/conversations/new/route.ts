import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { AI_PERSONALITIES } from '@/lib/ai-personalities';
import fs from 'fs';
import path from 'path';

function writeLog(msg: string) {
    try {
        fs.appendFileSync(path.join(process.cwd(), 'ai_debug.txt'), new Date().toISOString() + ' - ' + msg + '\n');
    } catch (e) { }
}

function getGreeting(personality: string): string {
    const greetings: Record<string, string> = {
        professor: 'Olá! 🎓 Sou seu Professor de Finanças. Como posso ajudar?',
        specialist: 'Olá! 📊 Sou Especialista em Investimentos. Qual análise você precisa?',
        friend: 'E aí! 😊 Tudo bem? O que tá rolando?',
        advisor: 'Olá! 🧭 Sou seu Conselheiro Financeiro. Vamos conversar?',
        analyst: 'Olá! 📈 Sou o Analista de Dados. Pronto para análise?'
    };
    return greetings[personality] || greetings.professor;
}

export async function POST(request: Request) {
    try {
        const { personality = 'professor' } = await request.json();
        const supabase = await createClient();

        writeLog('User hit new conversation route: ' + personality);

        // Buscar usuário autenticado
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            writeLog('Unauthorized: ' + JSON.stringify(authError));
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        let newConvId;
        try {
            newConvId = crypto.randomUUID();
        } catch (e: any) {
            writeLog('crypto.randomUUID failed: ' + e.message);
            throw e;
        }

        const greeting = getGreeting(personality);

        console.log(`[Conversations/New] Criando manualmente: ${newConvId}`);

        // Finalizar conversas ativas
        const { error: updateError } = await supabase
            .from('ai_conversations')
            .update({
                is_active: false,
                ended_at: new Date().toISOString()
            })
            .eq('user_id', user.id)
            .eq('is_active', true);

        if (updateError) {
            console.error('Error ending active conversations:', updateError);
        }

        // Criar nova conversa com mensagem de boas-vindas
        const { error: insertError } = await supabase
            .from('ai_conversations')
            .insert({
                conversation_id: newConvId,
                user_id: user.id,
                user_message: '',
                ai_response: greeting,
                personality: personality,
                is_active: true,
                created_at: new Date().toISOString()
            });

        if (insertError) {
            console.error('Error inserting new conversation:', insertError);
            throw insertError;
        }

        return NextResponse.json({
            conversationId: newConvId,
            personality,
            greeting
        });

    } catch (error: any) {
        writeLog('CATCH BLOCK ERROR: ' + (error?.stack || error?.message || JSON.stringify(error)));
        console.error('Error creating conversation:', error);
        return NextResponse.json(
            { error: 'Failed to create conversation', details: error.message },
            { status: 500 }
        );
    }
}
