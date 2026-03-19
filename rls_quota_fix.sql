-- =============================================
-- 1. DELETAR POLÍTICAS ANTIGAS (se existirem)
-- =============================================
DROP POLICY IF EXISTS "Users view own questions" ON deep_dive_questions_asked;
DROP POLICY IF EXISTS "Users view own quota" ON deep_dive_quota;

-- =============================================
-- 2. CRIAR POLÍTICAS COMPLETAS (SELECT + INSERT + UPDATE)
-- =============================================

-- Tabela: deep_dive_questions_asked
-- Permitir SELECT, INSERT, UPDATE para o próprio usuário
CREATE POLICY "Users manage own questions" 
  ON deep_dive_questions_asked
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Tabela: deep_dive_quota
-- Permitir SELECT, INSERT, UPDATE para o próprio usuário
CREATE POLICY "Users manage own quota" 
  ON deep_dive_quota
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- =============================================
-- 3. VERIFICAR SE RLS ESTÁ HABILITADO
-- =============================================
ALTER TABLE deep_dive_questions_asked ENABLE ROW LEVEL SECURITY;
ALTER TABLE deep_dive_quota ENABLE ROW LEVEL SECURITY;

-- =============================================
-- 4. CRIAR FUNÇÃO RPC PARA INCREMENTAR COTA (ATÔMICA)
-- =============================================
CREATE OR REPLACE FUNCTION increment_quota(
  p_user_id UUID,
  p_count INTEGER
)
RETURNS void AS $$
BEGIN
  INSERT INTO deep_dive_quota (user_id, questions_today, total_questions_asked)
  VALUES (p_user_id, p_count, p_count)
  ON CONFLICT (user_id) DO UPDATE
  SET questions_today = deep_dive_quota.questions_today + p_count,
      total_questions_asked = deep_dive_quota.total_questions_asked + p_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 5. MIGRAÇÃO: Adicionar campo para cota SEMANAL
-- =============================================
ALTER TABLE deep_dive_quota 
  ADD COLUMN IF NOT EXISTS questions_this_week INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_week_reset DATE DEFAULT CURRENT_DATE;

-- =============================================
-- 6. FUNÇÃO PARA RESETAR COTA SEMANAL (Cron Job)
-- =============================================
CREATE OR REPLACE FUNCTION reset_weekly_quota()
RETURNS void AS $$
BEGIN
  -- Resetar toda segunda-feira
  UPDATE deep_dive_quota
  SET questions_this_week = 0,
      last_week_reset = CURRENT_DATE
  WHERE last_week_reset < CURRENT_DATE - INTERVAL '7 days'
    AND EXTRACT(DOW FROM CURRENT_DATE) = 1; -- 1 = Segunda-feira
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 7. FUNÇÃO PARA RESETAR COTA DIÁRIA (Cron Job)
-- =============================================
CREATE OR REPLACE FUNCTION reset_daily_quota()
RETURNS void AS $$
BEGIN
  UPDATE deep_dive_quota
  SET questions_today = 0,
      last_reset_date = CURRENT_DATE
  WHERE last_reset_date < CURRENT_DATE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 8. CRIAR ÍNDICES PARA PERFORMANCE
-- =============================================
CREATE INDEX IF NOT EXISTS idx_deep_dive_questions_user_date 
  ON deep_dive_questions_asked(user_id, asked_at DESC);

CREATE INDEX IF NOT EXISTS idx_deep_dive_questions_hash 
  ON deep_dive_questions_asked(question_hash);

CREATE INDEX IF NOT EXISTS idx_deep_dive_quota_user 
  ON deep_dive_quota(user_id);

-- =============================================
-- 9. GRANT PERMISSIONS (para service role)
-- =============================================
GRANT ALL ON deep_dive_questions_asked TO service_role;
GRANT ALL ON deep_dive_quota TO service_role;
GRANT EXECUTE ON FUNCTION increment_quota TO service_role;
GRANT EXECUTE ON FUNCTION reset_weekly_quota TO service_role;
GRANT EXECUTE ON FUNCTION reset_daily_quota TO service_role;
