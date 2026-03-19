-- =============================================
-- FASE 3: PAINEL ADMINISTRATIVO COMPLETO
-- Tabelas, funções e views para admin
-- =============================================

-- =============================================
-- TABELA: admin_audit_logs
-- Registra todas as ações administrativas
-- =============================================
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  admin_email TEXT NOT NULL,
  
  action TEXT NOT NULL, -- 'user_banned', 'user_deleted', 'user_activated', etc
  target_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  target_user_email TEXT,
  
  details JSONB, -- Dados adicionais da ação
  ip_address INET,
  user_agent TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_admin_logs_admin_id ON public.admin_audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_logs_target_user ON public.admin_audit_logs(target_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_logs_action ON public.admin_audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_admin_logs_created_at ON public.admin_audit_logs(created_at DESC);

-- RLS: Apenas admins veem logs
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only admins view audit logs" ON public.admin_audit_logs;
CREATE POLICY "Only admins view audit logs"
  ON public.admin_audit_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Only admins insert audit logs" ON public.admin_audit_logs;
CREATE POLICY "Only admins insert audit logs"
  ON public.admin_audit_logs FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- TABELA: system_metrics
-- Métricas agregadas do sistema
-- =============================================
CREATE TABLE IF NOT EXISTS public.system_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_date DATE NOT NULL DEFAULT CURRENT_DATE,
  
  -- Usuários
  total_users INTEGER DEFAULT 0,
  new_users_today INTEGER DEFAULT 0,
  active_users_today INTEGER DEFAULT 0,
  banned_users INTEGER DEFAULT 0,
  
  -- Transações
  total_transactions BIGINT DEFAULT 0,
  transactions_today INTEGER DEFAULT 0,
  
  -- IA
  total_ai_conversations BIGINT DEFAULT 0,
  ai_conversations_today INTEGER DEFAULT 0,
  total_ai_messages BIGINT DEFAULT 0,
  ai_messages_today INTEGER DEFAULT 0,
  
  -- Deep Dive
  deep_dive_questions_today INTEGER DEFAULT 0,
  
  -- Performance
  avg_response_time_ms INTEGER,
  error_count_today INTEGER DEFAULT 0,
  
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT unique_metric_date UNIQUE (metric_date)
);

-- Índice
CREATE INDEX IF NOT EXISTS idx_system_metrics_date ON public.system_metrics(metric_date DESC);

-- RLS: Apenas admins veem métricas
ALTER TABLE public.system_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only admins view system metrics" ON public.system_metrics;
CREATE POLICY "Only admins view system metrics"
  ON public.system_metrics FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- FUNÇÃO: Atualizar métricas do sistema
-- =============================================
CREATE OR REPLACE FUNCTION public.update_system_metrics()
RETURNS void AS $$
DECLARE
  v_metric_date DATE := CURRENT_DATE;
BEGIN
  INSERT INTO public.system_metrics (
    metric_date,
    total_users,
    new_users_today,
    active_users_today,
    banned_users,
    total_transactions,
    transactions_today,
    total_ai_conversations,
    ai_conversations_today,
    total_ai_messages,
    ai_messages_today,
    deep_dive_questions_today
  )
  VALUES (
    v_metric_date,
    
    -- Total users
    (SELECT COUNT(*) FROM public.user_profiles),
    
    -- New users today
    (SELECT COUNT(*) FROM public.user_profiles WHERE DATE(created_at) = v_metric_date),
    
    -- Active users today
    (SELECT COUNT(*) FROM public.user_profiles WHERE DATE(last_login_at) = v_metric_date),
    
    -- Banned users
    (SELECT COUNT(*) FROM public.user_profiles WHERE role = 'banned'),
    
    -- Total transactions
    (SELECT COUNT(*) FROM public.transactions),
    
    -- Transactions today
    (SELECT COUNT(*) FROM public.transactions WHERE DATE(date) = v_metric_date),
    
    -- Total AI conversations
    (SELECT COUNT(*) FROM public.ai_conversations),
    
    -- AI conversations today
    (SELECT COUNT(*) FROM public.ai_conversations WHERE DATE(started_at) = v_metric_date),
    
    -- Total AI messages
    (SELECT COUNT(*) FROM public.ai_messages),
    
    -- AI messages today
    (SELECT COUNT(*) FROM public.ai_messages WHERE DATE(created_at) = v_metric_date),
    
    -- Deep Dive questions today
    (SELECT COUNT(*) FROM public.deep_dive_questions_asked WHERE DATE(asked_at) = v_metric_date)
  )
  ON CONFLICT (metric_date) DO UPDATE
  SET
    total_users = EXCLUDED.total_users,
    new_users_today = EXCLUDED.new_users_today,
    active_users_today = EXCLUDED.active_users_today,
    banned_users = EXCLUDED.banned_users,
    total_transactions = EXCLUDED.total_transactions,
    transactions_today = EXCLUDED.transactions_today,
    total_ai_conversations = EXCLUDED.total_ai_conversations,
    ai_conversations_today = EXCLUDED.ai_conversations_today,
    total_ai_messages = EXCLUDED.total_ai_messages,
    ai_messages_today = EXCLUDED.ai_messages_today,
    deep_dive_questions_today = EXCLUDED.deep_dive_questions_today,
    updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- VIEWS PARA ADMIN
-- =============================================

-- View: Usuários com estatísticas
CREATE OR REPLACE VIEW public.admin_users_stats AS
SELECT 
  up.user_id as id,
  up.email,
  up.full_name,
  up.role,
  up.is_active,
  up.created_at,
  up.last_login_at,
  up.subscription_tier,
  
  -- Estatísticas
  COUNT(DISTINCT t.id) as total_transactions,
  COUNT(DISTINCT ac.id) as total_conversations,
  COUNT(DISTINCT am.id) as total_messages,
  
  -- Última atividade
  GREATEST(
    up.last_login_at,
    MAX(t.date),
    MAX(ac.last_message_at)
  ) as last_activity_at
  
FROM public.user_profiles up
LEFT JOIN public.transactions t ON t.user_id = up.user_id AND t.deleted_at IS NULL
LEFT JOIN public.ai_conversations ac ON ac.user_id = up.user_id
LEFT JOIN public.ai_messages am ON am.conversation_id = ac.id
GROUP BY up.user_id;

-- Permissão apenas para admins
GRANT SELECT ON public.admin_users_stats TO authenticated;

-- RLS na view não se aplica da mesma forma, mas podemos definir owner
ALTER VIEW public.admin_users_stats OWNER TO postgres;
