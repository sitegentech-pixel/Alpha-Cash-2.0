-- ================================================================
-- Migration: Account Balance Snapshots
-- Data: 2026-03-23
-- Descrição: Armazena snapshots do saldo real da conta por dia,
--             extraídos dos extratos bancários (ex: PicPay PDF).
--             Permite calcular o saldo correto sem acumular do zero.
-- ================================================================
-- ATENÇÃO: Execute INTEGRALMENTE no Supabase SQL Editor

-- ================================================================
-- 1. TABELA: account_balance_snapshots
-- ================================================================
CREATE TABLE IF NOT EXISTS account_balance_snapshots (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id    UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  balance       DECIMAL(15, 2) NOT NULL,
  source        TEXT NOT NULL DEFAULT 'import' CHECK (source IN ('import', 'manual')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_account_balance_snapshot UNIQUE (account_id, snapshot_date)
);

ALTER TABLE account_balance_snapshots ENABLE ROW LEVEL SECURITY;

-- Política única que cobre SELECT/INSERT/UPDATE/DELETE
CREATE POLICY "snapshots_all_own"
  ON account_balance_snapshots
  FOR ALL
  USING  (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Índice para busca eficiente: "último snapshot até data X para conta Y"
CREATE INDEX IF NOT EXISTS idx_balance_snapshots_lookup
  ON account_balance_snapshots (account_id, snapshot_date DESC);
