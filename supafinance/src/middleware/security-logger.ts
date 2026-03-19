import { FastifyRequest } from 'fastify';
import { supabaseAdmin as supabase } from '../supabase';

interface SecurityEvent {
    event_type: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    user_id?: string;
    ip_address: string;
    user_agent: string;
    details: any;
}

export async function logSecurityEvent(event: SecurityEvent) {
    try {
        await supabase
            .from('security_logs')
            .insert({
                event_type: event.event_type,
                severity: event.severity,
                user_id: event.user_id,
                ip_address: event.ip_address,
                user_agent: event.user_agent,
                details: event.details,
                created_at: new Date().toISOString()
            });
    } catch (error) {
        console.error('Failed to log security event:', error);
    }
}

// Exemplos de uso:
export function logFailedLogin(request: FastifyRequest, email: string) {
    logSecurityEvent({
        event_type: 'failed_login',
        severity: 'medium',
        ip_address: request.ip,
        user_agent: request.headers['user-agent'] || '',
        details: { email, timestamp: new Date().toISOString() }
    });
}

export function logSuspiciousActivity(
    request: FastifyRequest,
    userId: string,
    description: string
) {
    logSecurityEvent({
        event_type: 'suspicious_activity',
        severity: 'high',
        user_id: userId,
        ip_address: request.ip,
        user_agent: request.headers['user-agent'] || '',
        details: { description, timestamp: new Date().toISOString() }
    });
}
