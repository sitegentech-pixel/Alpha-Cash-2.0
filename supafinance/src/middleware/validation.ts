import { FastifyRequest, FastifyReply } from 'fastify';
import DOMPurify from 'isomorphic-dompurify';

// Schemas de validação
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateEmail(email: string): boolean {
    return emailRegex.test(email) && email.length <= 255;
}

export function validateUUID(uuid: string): boolean {
    return uuidRegex.test(uuid);
}

export function sanitizeHTML(input: string): string {
    return DOMPurify.sanitize(input, {
        ALLOWED_TAGS: [],
        ALLOWED_ATTR: []
    });
}

export function sanitizeInput(input: any): any {
    if (typeof input === 'string') {
        return sanitizeHTML(input.trim());
    }

    if (Array.isArray(input)) {
        return input.map(sanitizeInput);
    }

    if (typeof input === 'object' && input !== null) {
        const sanitized: any = {};
        for (const [key, value] of Object.entries(input)) {
            sanitized[key] = sanitizeInput(value);
        }
        return sanitized;
    }

    return input;
}

export async function validationMiddleware(
    request: FastifyRequest,
    reply: FastifyReply
) {
    // Sanitizar body
    if (request.body) {
        (request as any).body = sanitizeInput(request.body);
    }

    // Sanitizar query params
    if (request.query) {
        (request as any).query = sanitizeInput(request.query);
    }
}
