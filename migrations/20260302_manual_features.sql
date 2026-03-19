-- ================================================================
-- Migration: Manual Financial Features
-- Data: 2026-03-02
-- Descrição: Suporte a wallets customizadas, transações manuais,
--             recorrências, parcelamentos e auditoria completa
-- ================================================================
-- ATENÇÃO: Execute INTEGRALMENTE no Supabase SQL Editor

-- ================================================================
-- 1. TABELA: bank_wallets (bancos cadastrados manualmente)
-- ================================================================
CREATE TABLE IF NOT EXISTS bank_wallets (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  color      TEXT NOT NULL DEFAULT '#6366f1',
  icon       TEXT NOT NULL DEFAULT 'wallet',
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, name)
);

ALTER TABLE bank_wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wallets_select"
  ON bank_wallets FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "wallets_insert"
  ON bank_wallets FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "wallets_update"
  ON bank_wallets FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "wallets_delete"
  ON bank_wallets FOR DELETE
  USING (auth.uid() = user_id);

-- ================================================================
-- 2. TABELA: recurring_transactions (regras de recorrência)
-- ================================================================
CREATE TABLE IF NOT EXISTS recurring_transactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_id       UUID REFERENCES bank_wallets(id) ON DELETE SET NULL,
  description     TEXT NOT NULL,
  amount          NUMERIC(12,2) NOT NULL,
  type            TEXT NOT NULL CHECK (type IN ('CREDIT', 'DEBIT')),
  category        TEXT,
  frequency       TEXT NOT NULL CHECK (frequency IN ('monthly', 'weekly', 'yearly', 'once')),
  start_date      DATE NOT NULL,
  end_date        DATE,
  next_occurrence DATE,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE recurring_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "recurring_select"
  ON recurring_transactions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "recurring_insert"
  ON recurring_transactions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "recurring_update"
  ON recurring_transactions FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "recurring_delete"
  ON recurring_transactions FOR DELETE
  USING (auth.uid() = user_id);

-- ================================================================
-- 3. TABELAS: installments + installment_transactions (parcelamentos)
-- ================================================================
CREATE TABLE IF NOT EXISTS installments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_id        UUID REFERENCES bank_wallets(id) ON DELETE SET NULL,
  description      TEXT NOT NULL,
  total_amount     NUMERIC(12,2) NOT NULL,
  num_installments INTEGER NOT NULL CHECK (num_installments > 0 AND num_installments <= 60),
  first_due_date   DATE NOT NULL,
  category         TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS installment_transactions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  installment_id     UUID NOT NULL REFERENCES installments(id) ON DELETE CASCADE,
  transaction_id     UUID REFERENCES transactions(id) ON DELETE SET NULL,
  installment_number INTEGER NOT NULL,
  amount             NUMERIC(12,2) NOT NULL,
  due_date           DATE NOT NULL,
  status             TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'cancelled'))
);

-- ================================================================
-- 4. COLUNAS EXTRAS em transactions (auditoria + vínculos manuais)
-- ================================================================
ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS is_manual      BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS recurring_id   UUID REFERENCES recurring_transactions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS wallet_id      UUID REFERENCES bank_wallets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by     UUID,
  ADD COLUMN IF NOT EXISTS updated_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_by     UUID,
  ADD COLUMN IF NOT EXISTS deleted_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reconciled     BOOLEAN NOT NULL DEFAULT FALSE;

-- ================================================================
-- 5. ÍNDICES de performance e auditoria
-- ================================================================
CREATE INDEX IF NOT EXISTS idx_transactions_deleted
  ON transactions(deleted_at)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_manual
  ON transactions(is_manual)
  WHERE is_manual = TRUE;

CREATE INDEX IF NOT EXISTS idx_transactions_wallet
  ON transactions(wallet_id)
  WHERE wallet_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_recurring_next_occurrence
  ON recurring_transactions(next_occurrence, is_active)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_bank_wallets_user
  ON bank_wallets(user_id)
  WHERE is_active = TRUE;
