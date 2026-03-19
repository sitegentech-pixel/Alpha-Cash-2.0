-- ================================================================
-- Migration: add source column to transactions
-- Distinguishes imported (extrato) from manually entered transactions
-- ================================================================

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS source VARCHAR(10) DEFAULT 'import';

-- Backfill: manual transactions already flagged via is_manual
UPDATE transactions SET source = 'manual' WHERE is_manual = true AND source IS DISTINCT FROM 'manual';

-- Index for filtering by source
CREATE INDEX IF NOT EXISTS idx_transactions_user_source ON transactions (user_id, source, date DESC);
