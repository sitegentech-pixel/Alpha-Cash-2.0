import { Redis } from '@upstash/redis';

if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    throw new Error('UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN são obrigatórios');
}

export const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

export const DEEPDIVE_DAILY_LIMIT = 10;

/**
 * Verifica e incrementa o contador diário de análises Deep Dive por tenant.
 * Retorna { allowed, used, remaining } — usa REST HTTP, compatível com serverless.
 */
export async function checkDeepDiveDailyLimit(tenantId: string): Promise<{
    allowed: boolean;
    used: number;
    remaining: number;
    limit: number;
}> {
    const key = `deepdive:daily:${tenantId}`;
    const used = await redis.incr(key);

    if (used === 1) {
        // Primeiro acesso do dia — expira em 24h
        await redis.expire(key, 86400);
    }

    const allowed = used <= DEEPDIVE_DAILY_LIMIT;
    return {
        allowed,
        used,
        remaining: Math.max(0, DEEPDIVE_DAILY_LIMIT - used),
        limit: DEEPDIVE_DAILY_LIMIT,
    };
}
