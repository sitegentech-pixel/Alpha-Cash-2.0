-- =============================================
-- TABELA: deep_dive_questions_asked
-- Armazena perguntas já feitas para não repetir
-- =============================================
CREATE TABLE IF NOT EXISTS deep_dive_questions_asked (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_hash VARCHAR(64) NOT NULL, -- Hash da pergunta para identificação
  question_type VARCHAR(50) NOT NULL, -- recurring_charge, incomplete_pix, etc
  question_text TEXT NOT NULL,
  transaction_ids UUID[] NOT NULL, -- IDs das transações analisadas
  asked_at TIMESTAMPTZ DEFAULT NOW(),
  answered BOOLEAN DEFAULT FALSE,
  answer_text TEXT,
  
  -- Índices para performance
  CONSTRAINT unique_question_per_user UNIQUE(user_id, question_hash)
);

CREATE INDEX IF NOT EXISTS idx_deep_dive_asked_user ON deep_dive_questions_asked(user_id, asked_at DESC);
CREATE INDEX IF NOT EXISTS idx_deep_dive_asked_type ON deep_dive_questions_asked(question_type);

-- =============================================
-- TABELA: deep_dive_quota
-- Controla cota diária de perguntas
-- =============================================
CREATE TABLE IF NOT EXISTS deep_dive_quota (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  questions_today INTEGER DEFAULT 0,
  last_reset_date DATE DEFAULT CURRENT_DATE,
  total_questions_asked INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- RLS Policies
-- =============================================
ALTER TABLE deep_dive_questions_asked ENABLE ROW LEVEL SECURITY;
ALTER TABLE deep_dive_quota ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own questions" 
  ON deep_dive_questions_asked FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users view own quota" 
  ON deep_dive_quota FOR SELECT 
  USING (auth.uid() = user_id);

-- =============================================
-- Função para resetar cota diariamente
-- =============================================
CREATE OR REPLACE FUNCTION reset_daily_quota()
RETURNS void AS $$
BEGIN
  UPDATE deep_dive_quota
  SET questions_today = 0,
      last_reset_date = CURRENT_DATE
  WHERE last_reset_date < CURRENT_DATE;
END;
$$ LANGUAGE plpgsql;

-- Função para incrementar cota de forma atômica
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
