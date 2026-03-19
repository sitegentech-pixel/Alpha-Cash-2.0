import { FastifyRequest, FastifyReply } from 'fastify';
import { supabaseAdmin as supabase } from '../supabase';

interface RateLimitConfig {
    maxRequests: number;
    windowMinutes: number;
}

const RATE_LIMITS: Record<string, RateLimitConfig> = {
    // Endpoints públicos (mais restritivos)
    '/api/auth/signup': { maxRequests: 5, windowMinutes: 60 },
    '/api/auth/login': { maxRequests: 10, windowMinutes: 60 },

    // Endpoints de IA (médio)
    '/api/chat': { maxRequests: 50, windowMinutes: 60 },
    '/api/deep-dive/questions': { maxRequests: 10, windowMinutes: 60 },

    // Endpoints gerais (menos restritivo)
    'default': { maxRequests: 100, windowMinutes: 60 }
};

export async function rateLimitMiddleware(
    request: FastifyRequest,
    reply: FastifyReply
) {
    const endpoint = request.routeOptions.url || request.routerPath || 'default';
    const identifier = (request as any).userId || request.ip;

    const config = RATE_LIMITS[endpoint] || RATE_LIMITS['default'];

    try {
        const { data, error } = await supabase.rpc('check_rate_limit', {
            p_identifier: identifier,
            p_endpoint: endpoint,
            p_max_requests: config.maxRequests,
            p_window_minutes: config.windowMinutes
        });

        if (error) throw error;

        if (!data) {
            return reply.code(429).send({
                error: 'Rate limit exceeded',
                message: `Máximo de ${config.maxRequests} requisições por ${config.windowMinutes} minutos`,
                retry_after: config.windowMinutes * 60 // segundos
            });
        }

    } catch (error) {
        console.error('Rate limit error:', error);
        // Em caso de erro, permitir a requisição (fail-open)
    }
}
