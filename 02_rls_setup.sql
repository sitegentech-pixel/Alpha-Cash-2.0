-- =============================================
-- FASE 2: ISOLAMENTO DE DADOS MULTI-TENANT
-- Row Level Security em TODAS as tabelas
-- =============================================

-- =============================================
-- 1. ACCOUNTS (Contas Bancárias)
-- =============================================
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

-- Deletar políticas antigas se existirem
DROP POLICY IF EXISTS "Users view own accounts" ON public.accounts;
DROP POLICY IF EXISTS "Users manage own accounts" ON public.accounts;
DROP POLICY IF EXISTS "Admins view all accounts" ON public.accounts;

-- Usuários veem/gerenciam apenas suas contas
CREATE POLICY "Users manage own accounts"
  ON public.accounts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Admins veem todas as contas
CREATE POLICY "Admins view all accounts"
  ON public.accounts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 2. TRANSACTIONS (Transações)
-- =============================================
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users manage own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Admins view all transactions" ON public.transactions;

-- Usuários veem/gerenciam apenas suas transações
CREATE POLICY "Users manage own transactions"
  ON public.transactions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Admins veem todas as transações
CREATE POLICY "Admins view all transactions"
  ON public.transactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 3. BANK_WALLETS (Carteiras)
-- =============================================
ALTER TABLE public.bank_wallets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own wallets" ON public.bank_wallets;
DROP POLICY IF EXISTS "Users manage own wallets" ON public.bank_wallets;
DROP POLICY IF EXISTS "Admins view all wallets" ON public.bank_wallets;

CREATE POLICY "Users manage own wallets"
  ON public.bank_wallets FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins view all wallets"
  ON public.bank_wallets FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 4. RECURRING_TRANSACTIONS (Recorrentes)
-- =============================================
ALTER TABLE public.recurring_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own recurring" ON public.recurring_transactions;
DROP POLICY IF EXISTS "Users manage own recurring" ON public.recurring_transactions;
DROP POLICY IF EXISTS "Admins view all recurring" ON public.recurring_transactions;

CREATE POLICY "Users manage own recurring"
  ON public.recurring_transactions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins view all recurring"
  ON public.recurring_transactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 5. INSTALLMENTS (Parcelamentos)
-- =============================================
ALTER TABLE public.installments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own installments" ON public.installments;
DROP POLICY IF EXISTS "Users manage own installments" ON public.installments;
DROP POLICY IF EXISTS "Admins view all installments" ON public.installments;

CREATE POLICY "Users manage own installments"
  ON public.installments FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins view all installments"
  ON public.installments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 6. INSTALLMENT_TRANSACTIONS (Parcelas)
-- =============================================
ALTER TABLE public.installment_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own installment_transactions" ON public.installment_transactions;
DROP POLICY IF EXISTS "Users manage own installment_transactions" ON public.installment_transactions;
DROP POLICY IF EXISTS "Admins view all installment_transactions" ON public.installment_transactions;

-- Acesso baseado no installment_id (que pertence ao user)
CREATE POLICY "Users manage own installment_transactions"
  ON public.installment_transactions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.installments
      WHERE public.installments.id = public.installment_transactions.installment_id
      AND public.installments.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.installments
      WHERE public.installments.id = public.installment_transactions.installment_id
      AND public.installments.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins view all installment_transactions"
  ON public.installment_transactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 7. AI_CONVERSATIONS (Conversas IA)
-- =============================================
-- Criar tabela se não existir
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT,
  context TEXT, -- 'dashboard', 'chat', 'deep_dive', etc
  started_at TIMESTAMPTZ DEFAULT NOW(),
  last_message_at TIMESTAMPTZ DEFAULT NOW(),
  message_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true
);

-- Garantir que a coluna is_active exista se a tabela já estava lá
ALTER TABLE public.ai_conversations ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
-- Garantir last_message_at também
ALTER TABLE public.ai_conversations ADD COLUMN IF NOT EXISTS last_message_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own conversations" ON public.ai_conversations;
DROP POLICY IF EXISTS "Admins view all conversations" ON public.ai_conversations;

CREATE POLICY "Users manage own conversations"
  ON public.ai_conversations FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins view all conversations"
  ON public.ai_conversations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 8. AI_MESSAGES (Mensagens IA)
-- =============================================
-- Criar tabela se não existir
CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  tokens_used INTEGER,
  model TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own messages" ON public.ai_messages;
DROP POLICY IF EXISTS "Admins view all messages" ON public.ai_messages;

-- Acesso baseado na conversation (que pertence ao user)
CREATE POLICY "Users manage own messages"
  ON public.ai_messages FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.ai_conversations
      WHERE public.ai_conversations.id = public.ai_messages.conversation_id
      AND public.ai_conversations.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.ai_conversations
      WHERE public.ai_conversations.id = public.ai_messages.conversation_id
      AND public.ai_conversations.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins view all messages"
  ON public.ai_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 9. AI_LEARNINGS (Aprendizados IA)
-- =============================================
-- Verificar se existe, se não, criar
CREATE TABLE IF NOT EXISTS public.ai_learnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  learning_type TEXT NOT NULL,
  learning_key TEXT NOT NULL,
  learning_value JSONB NOT NULL,
  confidence_score DECIMAL(3,2) DEFAULT 0.5,
  times_observed INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.ai_learnings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own learnings" ON public.ai_learnings;
DROP POLICY IF EXISTS "Admins view all learnings" ON public.ai_learnings;

CREATE POLICY "Users manage own learnings"
  ON public.ai_learnings FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins view all learnings"
  ON public.ai_learnings FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 10. DEEP_DIVE_QUESTIONS_ASKED (já criado na Fase 1)
-- =============================================
-- Apenas garantir que está correto
ALTER TABLE public.deep_dive_questions_asked ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own questions" ON public.deep_dive_questions_asked;
DROP POLICY IF EXISTS "Admins view all questions" ON public.deep_dive_questions_asked;

CREATE POLICY "Users manage own questions"
  ON public.deep_dive_questions_asked FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins view all questions"
  ON public.deep_dive_questions_asked FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 11. DEEP_DIVE_QUOTA (já criado na Fase 1)
-- =============================================
ALTER TABLE public.deep_dive_quota ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own quota" ON public.deep_dive_quota;
DROP POLICY IF EXISTS "Admins view all quota" ON public.deep_dive_quota;

CREATE POLICY "Users manage own quota"
  ON public.deep_dive_quota FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins view all quota"
  ON public.deep_dive_quota FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 12. SPENDING_ALERTS (se existir)
-- =============================================
-- Criar tabela se não existir
CREATE TABLE IF NOT EXISTS public.spending_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  monthly_limit DECIMAL(15,2) NOT NULL,
  warning_threshold DECIMAL(3,2) DEFAULT 0.80, -- 80%
  alert_threshold DECIMAL(3,2) DEFAULT 0.95, -- 95%
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Garantir que a coluna is_active exista se a tabela já estava lá
ALTER TABLE IF EXISTS public.spending_alerts ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

ALTER TABLE public.spending_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own alerts" ON public.spending_alerts;
DROP POLICY IF EXISTS "Admins view all alerts" ON public.spending_alerts;

CREATE POLICY "Users manage own alerts"
  ON public.spending_alerts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins view all alerts"
  ON public.spending_alerts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 13. CRIAR ÍNDICES PARA PERFORMANCE
-- =============================================
-- Accounts
CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON public.accounts(user_id);

-- Transactions
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, date DESC);

-- Bank Wallets
CREATE INDEX IF NOT EXISTS idx_bank_wallets_user_id ON public.bank_wallets(user_id);

-- Recurring Transactions
CREATE INDEX IF NOT EXISTS idx_recurring_user_id ON public.recurring_transactions(user_id);

-- Installments
CREATE INDEX IF NOT EXISTS idx_installments_user_id ON public.installments(user_id);

-- AI Conversations
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_id ON public.ai_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_active ON public.ai_conversations(user_id, is_active);

-- AI Messages
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation_id ON public.ai_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_created_at ON public.ai_messages(created_at DESC);

-- AI Learnings
CREATE INDEX IF NOT EXISTS idx_ai_learnings_user_id ON public.ai_learnings(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_learnings_user_type ON public.ai_learnings(user_id, learning_type);

-- Spending Alerts
CREATE INDEX IF NOT EXISTS idx_spending_alerts_user_id ON public.spending_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_spending_alerts_user_active ON public.spending_alerts(user_id, is_active);

-- =============================================
-- 14. FUNÇÃO HELPER: Verificar se usuário é admin
-- =============================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.user_profiles AS admin_profile
    WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- 15. GRANTS PARA SERVICE ROLE
-- =============================================
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- =============================================
-- FIM DA FASE 2
-- =============================================
