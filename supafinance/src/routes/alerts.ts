import { FastifyInstance } from 'fastify';
import { supabase } from '../supabase';
import { checkSpendingAlerts } from '../alert-engine';

export async function alertsRoutes(app: FastifyInstance) {

    // Middleware/helper local para auth
    async function getUser(request: any) {
        const authHeader = request.headers.authorization;
        if (!authHeader) throw new Error('Token necessário');

        const token = authHeader.replace('Bearer ', '');
        const { data: { user }, error } = await supabase.auth.getUser(token);

        if (error || !user) throw new Error('Token inválido');
        return user;
    }

    app.get('/api/alerts/current', async (request, reply) => {
        try {
            const user = await getUser(request);

            const alerts = await checkSpendingAlerts(user.id);

            return reply.send({
                alerts,
                count: alerts.length,
                hasUrgent: alerts.some(a => a.alertLevel === 'danger' || a.alertLevel === 'exceeded')
            });

        } catch (error: any) {
            console.error('Error fetching alerts:', error);
            return reply.code(error.message === 'Token inválido' || error.message === 'Token necessário' ? 401 : 500).send({ error: error.message });
        }
    });

    app.get('/api/alerts/history', async (request, reply) => {
        try {
            const user = await getUser(request);

            const { data: history, error } = await supabase
                .from('alert_history')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(50);

            if (error) throw error;

            return reply.send({ history });

        } catch (error: any) {
            return reply.code(error.message === 'Token inválido' || error.message === 'Token necessário' ? 401 : 500).send({ error: error.message });
        }
    });

    app.post<{ Params: { id: string } }>('/api/alerts/dismiss/:id', async (request, reply) => {
        try {
            const { id } = request.params;
            const user = await getUser(request);

            const { error } = await supabase
                .from('alert_history')
                .update({
                    dismissed: true,
                    dismissed_at: new Date().toISOString()
                })
                .eq('id', id)
                .eq('user_id', user.id);

            if (error) throw error;

            return reply.send({ success: true });

        } catch (error: any) {
            return reply.code(error.message === 'Token inválido' || error.message === 'Token necessário' ? 401 : 500).send({ error: error.message });
        }
    });

    // Regras
    app.get('/api/alerts/rules', async (request, reply) => {
        try {
            const user = await getUser(request);

            const { data: rules, error } = await supabase
                .from('spending_alerts')
                .select('*')
                .eq('user_id', user.id)
                .order('category', { ascending: true });

            if (error) throw error;
            return reply.send({ rules });
        } catch (error: any) {
            return reply.code(401).send({ error: error.message });
        }
    });

    app.post<{ Body: any }>('/api/alerts/rules', async (request, reply) => {
        try {
            const user = await getUser(request);
            const ruleData = request.body as Record<string, any>;
            ruleData.user_id = user.id;

            const { data, error } = await supabase
                .from('spending_alerts')
                .insert(ruleData)
                .select()
                .single();

            if (error) throw error;
            return reply.send({ success: true, rule: data });
        } catch (error: any) {
            return reply.code(400).send({ error: error.message });
        }
    });

    app.delete<{ Params: { id: string } }>('/api/alerts/rules/:id', async (request, reply) => {
        try {
            const user = await getUser(request);
            const { id } = request.params;

            const { error } = await supabase
                .from('spending_alerts')
                .delete()
                .eq('id', id)
                .eq('user_id', user.id); // RLS safety

            if (error) throw error;
            return reply.send({ success: true });
        } catch (error: any) {
            return reply.code(400).send({ error: error.message });
        }
    });
}
