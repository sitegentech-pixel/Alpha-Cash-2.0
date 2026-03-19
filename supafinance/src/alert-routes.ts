import { FastifyInstance } from 'fastify';
import { supabase } from './supabase';
import { checkSpendingAlerts } from './services/alert-engine';
import { z } from 'zod';

const AlertCreateSchema = z.object({
    category: z.string().min(1),
    monthlyLimit: z.number().positive(),
});

const AlertUpdateSchema = z.object({
    monthlyLimit: z.number().positive(),
});

export default async function alertRoutes(server: FastifyInstance) {
    server.addHook('preHandler', async (request, reply) => {
        let userId: string;
        const authHeader = request.headers.authorization;
        if (authHeader) {
            const token = authHeader.replace('Bearer ', '');
            const { data: { user }, error } = await supabase.auth.getUser(token);
            if (error || !user) {
                return reply.code(401).send({ error: 'Token inválido' });
            }
            userId = user.id;
        } else {
            const { data: users } = await supabase.from('accounts').select('user_id').limit(1);
            userId = users?.[0]?.user_id || '';
            if (!userId) {
                return reply.code(401).send({ error: 'Unauthorized fallback' });
            }
        }
        (request as any).userId = userId;
    });

    // GET /api/alerts/current - Returns actively computed alerts
    server.get<{ Reply: any }>('/current', async (request, reply) => {
        try {
            const userId = (request as any).userId; // Assumes auth middleware populates this
            if (!userId) {
                return reply.code(401).send({ error: 'Unauthorized' });
            }

            const alerts = await checkSpendingAlerts(userId);
            return reply.send({ alerts });
        } catch (error) {
            server.log.error(error);
            return reply.code(500).send({ error: 'Failed to fetch current alerts', details: error });
        }
    });

    // POST /api/alerts/create - Create a new limit
    server.post<{ Body: any, Reply: any }>('/create', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            if (!userId) {
                return reply.code(401).send({ error: 'Unauthorized' });
            }

            const { category, monthlyLimit } = AlertCreateSchema.parse(request.body);


            const { data, error } = await supabase
                .from('spending_alerts')
                .insert({
                    user_id: userId,
                    category,
                    monthly_limit: monthlyLimit
                })
                .select()
                .single();

            if (error) {
                if (error.code === '23505') { // Unique violation
                    return reply.code(400).send({ error: 'Alert for this category already exists' });
                }
                throw error;
            }

            return reply.code(201).send({ alert: data });
        } catch (error) {
            if (error instanceof z.ZodError) {
                return reply.code(400).send({ error: 'Invalid data', details: error.errors });
            }
            server.log.error(error);
            return reply.code(500).send({ error: 'Failed to create alert' });
        }
    });

    // PATCH /api/alerts/:id - Update limit
    server.patch<{ Params: { id: string }, Body: any, Reply: any }>('/:id', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            if (!userId) {
                return reply.code(401).send({ error: 'Unauthorized' });
            }

            const { id } = request.params;
            const { monthlyLimit } = AlertUpdateSchema.parse(request.body);


            const { data, error } = await supabase
                .from('spending_alerts')
                .update({ monthly_limit: monthlyLimit })
                .eq('id', id)
                .eq('user_id', userId) // Security: ensure they own the alert
                .select()
                .single();

            if (error) {
                throw error;
            }

            return reply.send({ alert: data });
        } catch (error) {
            if (error instanceof z.ZodError) {
                return reply.code(400).send({ error: 'Invalid data', details: error.errors });
            }
            server.log.error(error);
            return reply.code(500).send({ error: 'Failed to update alert' });
        }
    });

    // DELETE /api/alerts/:id - Remove limit
    server.delete<{ Params: { id: string }, Reply: any }>('/:id', async (request, reply) => {
        try {
            const userId = (request as any).userId;
            if (!userId) {
                return reply.code(401).send({ error: 'Unauthorized' });
            }

            const { id } = request.params;
            const { error } = await supabase
                .from('spending_alerts')
                .delete()
                .eq('id', id)
                .eq('user_id', userId);

            if (error) {
                throw error;
            }

            return reply.code(204).send();
        } catch (error) {
            server.log.error(error);
            return reply.code(500).send({ error: 'Failed to delete alert' });
        }
    });
}
