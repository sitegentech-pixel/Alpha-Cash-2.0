import fp from 'fastify-plugin';
import type { FastifyPluginAsync, FastifyInstance } from 'fastify';

// ─── Limites por tenant ────────────────────────────────────────────────────
const TENANT_LIMITS = {
  RPM: 3,    // req/min por usuário
  RPD: 50,   // req/dia por usuário
};

// ─── Limites globais Gemini free tier ─────────────────────────────────────
const GLOBAL_LIMITS = {
  RPM: 15,    // req/min globais
  RPD: 1500,  // req/dia globais
};

const GLOBAL_KEY = 'gemini:global';

// ─── TTLs ─────────────────────────────────────────────────────────────────
const TTL_MINUTE = 60;
const TTL_DAY    = 86400;

// ─── Tipos ────────────────────────────────────────────────────────────────
export interface QuotaResult {
  allowed: boolean;
  retryAfter: number;
  remaining: {
    minute: number;
    day: number;
  };
}

// Augment Fastify instance with decorator type
declare module 'fastify' {
  interface FastifyInstance {
    checkGeminiQuota(tenantId: string): Promise<QuotaResult>;
  }
}

// ─── Lua script: INCR atômico + EXPIRE só na primeira chamada ─────────────
const INCR_WITH_TTL_SCRIPT = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
  end
  return count
`;

// ─── Plugin ───────────────────────────────────────────────────────────────
const geminiRateLimitPlugin: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const redis = fastify.redis;

  /**
   * Incrementa o contador da chave com TTL atômico via Lua.
   * O EXPIRE é aplicado apenas na primeira req da janela (count == 1).
   */
  async function incrWithTTL(key: string, ttl: number): Promise<number> {
    return redis.eval(INCR_WITH_TTL_SCRIPT, 1, key, String(ttl)) as Promise<number>;
  }

  /**
   * Verifica e contabiliza cota do Gemini para um tenant.
   *
   * Fluxo:
   *  1. Incrementa todos os 4 contadores em paralelo (pipeline implícito via Promise.all)
   *  2. Verifica se algum ultrapassou o limite
   *  3. Se negado, calcula retryAfter via TTL da chave violada
   */
  async function checkGeminiQuota(tenantId: string): Promise<QuotaResult> {
    const tenantRpmKey = `gemini:${tenantId}:rpm`;
    const tenantRpdKey = `gemini:${tenantId}:rpd`;
    const globalRpmKey = `${GLOBAL_KEY}:rpm`;
    const globalRpdKey = `${GLOBAL_KEY}:rpd`;

    // Incrementa todos em paralelo — cada eval é atômico individualmente
    const [tenantRpm, tenantRpd, globalRpm, globalRpd] = await Promise.all([
      incrWithTTL(tenantRpmKey, TTL_MINUTE),
      incrWithTTL(tenantRpdKey, TTL_DAY),
      incrWithTTL(globalRpmKey,  TTL_MINUTE),
      incrWithTTL(globalRpdKey,  TTL_DAY),
    ]);

    // ── Verificar limites (ordem: mais restritivo primeiro) ────────────────

    if (tenantRpm > TENANT_LIMITS.RPM) {
      const ttl = await redis.ttl(tenantRpmKey);
      return {
        allowed: false,
        retryAfter: ttl > 0 ? ttl : TTL_MINUTE,
        remaining: { minute: 0, day: Math.max(0, TENANT_LIMITS.RPD - tenantRpd) },
      };
    }

    if (tenantRpd > TENANT_LIMITS.RPD) {
      const ttl = await redis.ttl(tenantRpdKey);
      return {
        allowed: false,
        retryAfter: ttl > 0 ? ttl : TTL_DAY,
        remaining: { minute: Math.max(0, TENANT_LIMITS.RPM - tenantRpm), day: 0 },
      };
    }

    if (globalRpm > GLOBAL_LIMITS.RPM) {
      const ttl = await redis.ttl(globalRpmKey);
      return {
        allowed: false,
        retryAfter: ttl > 0 ? ttl : TTL_MINUTE,
        remaining: { minute: 0, day: Math.max(0, TENANT_LIMITS.RPD - tenantRpd) },
      };
    }

    if (globalRpd > GLOBAL_LIMITS.RPD) {
      const ttl = await redis.ttl(globalRpdKey);
      return {
        allowed: false,
        retryAfter: ttl > 0 ? ttl : TTL_DAY,
        remaining: { minute: Math.max(0, TENANT_LIMITS.RPM - tenantRpm), day: 0 },
      };
    }

    // ── Permitido ──────────────────────────────────────────────────────────
    return {
      allowed: true,
      retryAfter: 0,
      remaining: {
        minute: Math.max(0, TENANT_LIMITS.RPM - tenantRpm),
        day:    Math.max(0, TENANT_LIMITS.RPD  - tenantRpd),
      },
    };
  }

  fastify.decorate('checkGeminiQuota', checkGeminiQuota);
};

export default fp(geminiRateLimitPlugin, {
  name: 'gemini-rate-limit',
  dependencies: ['@fastify/redis'],
});
