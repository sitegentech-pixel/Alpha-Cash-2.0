-- =============================================
-- FASE 4: SEGURANÇA AVANÇADA
-- Tabelas e funções para Rate Limiting e Logs de Segurança
-- =============================================

-- =============================================
-- TABELA: rate_limits
-- Controla requisições por IP/usuário
-- =============================================
CREATE TABLE IF NOT EXISTS public.rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier TEXT NOT NULL, -- IP ou user_id
  endpoint TEXT NOT NULL,
  request_count INTEGER DEFAULT 1,
  window_start TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT unique_rate_limit UNIQUE (identifier, endpoint, window_start)
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_rate_limits_identifier ON public.rate_limits(identifier);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON public.rate_limits(window_start);

-- Limpar automaticamente registros antigos (> 1 hora)
CREATE OR REPLACE FUNCTION public.cleanup_old_rate_limits()
RETURNS void AS $$
BEGIN
  DELETE FROM public.rate_limits
  WHERE window_start < NOW() - INTERVAL '1 hour';
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- FUNÇÃO: Verificar rate limit
-- =============================================
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_identifier TEXT,
  p_endpoint TEXT,
  p_max_requests INTEGER DEFAULT 100,
  p_window_minutes INTEGER DEFAULT 60
)
RETURNS BOOLEAN AS $$
DECLARE
  v_window_start TIMESTAMPTZ;
  v_request_count INTEGER;
BEGIN
  -- Calcular início da janela
  v_window_start := DATE_TRUNC('minute', NOW()) - (EXTRACT(MINUTE FROM NOW())::INTEGER % p_window_minutes) * INTERVAL '1 minute';
  
  -- Inserir ou atualizar contador
  INSERT INTO public.rate_limits (identifier, endpoint, window_start, request_count)
  VALUES (p_identifier, p_endpoint, v_window_start, 1)
  ON CONFLICT (identifier, endpoint, window_start)
  DO UPDATE SET request_count = public.rate_limits.request_count + 1
  RETURNING request_count INTO v_request_count;
  
  -- Retornar se está dentro do limite
  RETURN v_request_count <= p_max_requests;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- =============================================
-- TABELA: security_logs
-- Logs de Segurança
-- =============================================
CREATE TABLE IF NOT EXISTS public.security_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ip_address INET,
  user_agent TEXT,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_security_logs_event_type ON public.security_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_security_logs_severity ON public.security_logs(severity);
CREATE INDEX IF NOT EXISTS idx_security_logs_created_at ON public.security_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_logs_user_id ON public.security_logs(user_id);

-- RLS para Security Logs
ALTER TABLE public.security_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only admins view security logs" ON public.security_logs;
CREATE POLICY "Only admins view security logs"
  ON public.security_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- Insert policy for security logs is not strictly needed for the backend service key,
-- but if users insert it directly, it should be restricted. Service key bypasses RLS.
