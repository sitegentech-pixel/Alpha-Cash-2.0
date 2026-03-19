-- Adicionar colunas para contexto
ALTER TABLE ai_conversations
ADD COLUMN IF NOT EXISTS needs_context BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS context_type VARCHAR(50),
ADD COLUMN IF NOT EXISTS context_data JSONB;

-- Índice para buscar conversas com contexto
CREATE INDEX IF NOT EXISTS idx_ai_conv_context ON ai_conversations(needs_context, context_type);
