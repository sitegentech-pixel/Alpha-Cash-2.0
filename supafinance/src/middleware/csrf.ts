import crypto from 'crypto';
import { FastifyRequest, FastifyReply } from 'fastify';

const CSRF_SECRET = process.env.CSRF_SECRET || crypto.randomBytes(32).toString('hex');

export function generateCSRFToken(sessionId: string): string {
    const timestamp = Date.now().toString();
    const data = `${sessionId}:${timestamp}`;
    const signature = crypto
        .createHmac('sha256', CSRF_SECRET)
        .update(data)
        .digest('hex');

    return Buffer.from(`${data}:${signature}`).toString('base64');
}

export function validateCSRFToken(token: string, sessionId: string): boolean {
    try {
        const decoded = Buffer.from(token, 'base64').toString('utf-8');
        const [session, timestamp, signature] = decoded.split(':');

        // Verificar sessão
        if (session !== sessionId) return false;

        // Verificar expiração (1 hora)
        const tokenTime = parseInt(timestamp);
        const now = Date.now();
        if (now - tokenTime > 3600000) return false;

        // Verificar assinatura
        const expectedSignature = crypto
            .createHmac('sha256', CSRF_SECRET)
            .update(`${session}:${timestamp}`)
            .digest('hex');

        return signature === expectedSignature;

    } catch (error) {
        return false;
    }
}

// Routes that use Bearer JWT auth — no CSRF needed (token is the proof of intent)
const CSRF_EXEMPT_PREFIXES = ['/ai/', '/api/alerts', '/api/profiles', '/transactions', '/import', '/analyze', '/goals', '/wallets'];

export async function csrfMiddleware(
    request: FastifyRequest,
    reply: FastifyReply
) {
    // Skip CSRF for API routes protected by Bearer JWT auth
    const isExempt = CSRF_EXEMPT_PREFIXES.some(prefix => request.url.startsWith(prefix));
    if (isExempt) return;

    // Apenas para métodos que modificam dados
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
        const token = request.headers['x-csrf-token'] as string;
        const sessionId = (request as any).userId;

        if (!token || !validateCSRFToken(token, sessionId)) {
            return reply.code(403).send({
                error: 'CSRF validation failed',
                message: 'Token CSRF inválido ou expirado'
            });
        }
    }
}
