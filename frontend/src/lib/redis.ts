import Redis from 'ioredis';

const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.REDIS_URL || 'redis://localhost:6379';

// Criamos a conexão do Redis
const redis = new Redis(redisUrl, {
  // Evitar que trave o App se o Redis não estiver rodando (fallback rápido)
  maxRetriesPerRequest: 1, 
  retryStrategy(times) {
    if (times > 3) {
      return null; // Pare de tentar
    }
    return Math.min(times * 50, 2000);
  }
});

// Polyfill para suportar opções de Upstash ou Node-Redis: redis.set(key, val, { ex: 600 })
const originalSet = redis.set.bind(redis);
redis.set = async function(...args: any[]) {
    if (args.length === 3 && typeof args[2] === 'object' && args[2] !== null) {
        let opts = args[2];
        if (opts.ex || opts.EX) {
             return originalSet(args[0], args[1], 'EX', opts.ex || opts.EX);
        }
    }
    return originalSet(...args as [any, any]);
} as any;

export default redis;
