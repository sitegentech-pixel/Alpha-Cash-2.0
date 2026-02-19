-- Migration: Add Internal Transfer Support
-- Author: Alpha Cash Team
-- Date: 2026-02-13
-- Description: Adiciona colunas para detecção e tracking de transferências internas

-- ==================== ADICIONAR COLUNAS ====================

-- Flag indicando se é transferência interna
ALTER TABLE transactions
ADD COLUMN IF NOT EXISTS is_internal_transfer BOOLEAN DEFAULT FALSE;

-- ID da transação correspondente (par)
ALTER TABLE transactions
ADD COLUMN IF NOT EXISTS paired_with VARCHAR(100);

-- Confiança do matching (0-100)
ALTER TABLE transactions
ADD COLUMN IF NOT EXISTS match_confidence INTEGER;

-- ==================== CRIAR ÍNDICES ====================

-- Índice para buscar transferências internas rapidamente
CREATE INDEX IF NOT EXISTS idx_transactions_internal_transfer 
ON transactions(is_internal_transfer)
WHERE is_internal_transfer = TRUE;

-- Índice para buscar pares
CREATE INDEX IF NOT EXISTS idx_transactions_paired_with 
ON transactions(paired_with)
WHERE paired_with IS NOT NULL;

-- Índice composto para queries de relatório
CREATE INDEX IF NOT EXISTS idx_transactions_month_bank_internal
ON transactions(month, bank, is_internal_transfer);

-- ==================== COMENTÁRIOS ====================

COMMENT ON COLUMN transactions.is_internal_transfer IS 
'Indica se a transação é uma transferência entre contas do mesmo titular (PicPay <-> Nubank)';

COMMENT ON COLUMN transactions.paired_with IS 
'external_id da transação correspondente que forma o par de transferência';

COMMENT ON COLUMN transactions.match_confidence IS 
'Nível de confiança do matching automático (0-100%). Valores >= 70% são considerados matches válidos';

-- ==================== CONSTRAINT ====================

-- Garantir que match_confidence está entre 0 e 100
ALTER TABLE transactions
ADD CONSTRAINT check_match_confidence
CHECK (match_confidence IS NULL OR (match_confidence >= 0 AND match_confidence <= 100));

-- ==================== VIEW AUXILIAR ====================

-- View para facilitar consultas de transferências internas
CREATE OR REPLACE VIEW v_internal_transfers AS
SELECT 
  t1.external_id as source_id,
  t1.date as source_date,
  t1.bank as source_bank,
  t1.amount as source_amount,
  t1.description as source_description,
  t2.external_id as target_id,
  t2.date as target_date,
  t2.bank as target_bank,
  t2.amount as target_amount,
  t2.description as target_description,
  t1.match_confidence,
  t1.month
FROM transactions t1
INNER JOIN transactions t2 ON t1.paired_with = t2.external_id
WHERE t1.is_internal_transfer = TRUE
  AND t1.type = 'DEBIT'  -- Pegar só uma direção para evitar duplicatas
ORDER BY t1.date DESC;

COMMENT ON VIEW v_internal_transfers IS 
'View que mostra pares de transferências internas detectadas';

-- ==================== FUNÇÃO DE RESET ====================

-- Função para resetar flags de transferências (útil para re-detecção)
CREATE OR REPLACE FUNCTION reset_internal_transfers()
RETURNS INTEGER AS $$
DECLARE
  affected_rows INTEGER;
BEGIN
  UPDATE transactions
  SET 
    is_internal_transfer = FALSE,
    paired_with = NULL,
    match_confidence = NULL
  WHERE is_internal_transfer = TRUE;
  
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  
  RETURN affected_rows;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION reset_internal_transfers() IS 
'Reseta todas as flags de transferências internas. Útil antes de executar re-detecção automática';
