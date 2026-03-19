import cron from 'node-cron';
import { supabase } from '../supabase';
import { checkSpendingAlerts } from '../alert-engine';

export function startDailyAlertsCron() {
    // Executar todo dia às 9h da manhã (fuso horário do servidor)
    cron.schedule('0 9 * * *', async () => {
        console.log('🔔 [CRON] Executando verificação diária de alertas...');

        try {
            // Buscar todos os usuários ativos com regras ativas
            const { data: users } = await supabase
                .from('spending_alerts')
                .select('user_id')
                .eq('is_active', true);

            const uniqueUsers = [...new Set(users?.map(u => u.user_id))];

            for (const userId of uniqueUsers) {
                if (!userId) continue;

                // Verifica as regras e salva no histórico para este usuário caso alertas sejam engatilhados.
                const alerts = await checkSpendingAlerts(userId);

                if (alerts.length > 0) {
                    console.log(`✅ [CRON] ${alerts.length} alertas gerados para user ${userId}`);

                    // Opcional: Enviar email/push notification aqui no futuro.
                    // await sendAlertNotifications(userId, alerts);
                }
            }

            console.log('✅ [CRON] Verificação de alertas concluída');

        } catch (error) {
            console.error('❌ [CRON] Erro na verificação de alertas:', error);
        }
    });

    console.log('⏰ [CRON] Job daily_alerts schedule (0 9 * * *) registrado.');
}
