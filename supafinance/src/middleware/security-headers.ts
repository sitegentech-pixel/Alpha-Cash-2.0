import { FastifyRequest, FastifyReply } from 'fastify';

export async function securityHeadersMiddleware(
    request: FastifyRequest,
    reply: FastifyReply
) {
    // Content Security Policy
    reply.header(
        'Content-Security-Policy',
        "default-src 'self'; " +
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net; " +
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
        "font-src 'self' https://fonts.gstatic.com; " +
        "img-src 'self' data: https:; " +
        "connect-src 'self' https://*.supabase.co"
    );

    // XSS Protection
    reply.header('X-XSS-Protection', '1; mode=block');

    // Frame Options
    reply.header('X-Frame-Options', 'DENY');

    // Content Type Options
    reply.header('X-Content-Type-Options', 'nosniff');

    // Referrer Policy
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');

    // Permissions Policy
    reply.header(
        'Permissions-Policy',
        'geolocation=(), microphone=(), camera=()'
    );

    // HSTS (apenas em produção com HTTPS)
    if (process.env.NODE_ENV === 'production') {
        reply.header(
            'Strict-Transport-Security',
            'max-age=31536000; includeSubDomains; preload'
        );
    }
}
