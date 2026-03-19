-- ================================================================
-- Tabela: gemini_usage
-- Registra cada chamada bem-sucedida ao Gemini por tenant.
-- Usada para auditoria, analytics de custo e controle de cota.
-- ================================================================

CREATE TABLE IF NOT EXISTS gemini_usage (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    endpoint    TEXT NOT NULL,           -- 'chat' | 'analyze_monthly' | 'analyze_yearly' | 'analyze_insights' | 'analyze'
    tokens_used INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índice para consultas por tenant + período (relatórios de uso)
CREATE INDEX IF NOT EXISTS idx_gemini_usage_tenant_created
    ON gemini_usage (tenant_id, created_at DESC);

-- RLS
ALTER TABLE gemini_usage ENABLE ROW LEVEL SECURITY;

-- Usuário só vê o próprio uso
CREATE POLICY "Users can view own gemini usage"
    ON gemini_usage FOR SELECT
    USING (tenant_id = auth.uid());

-- Apenas o backend (service_role) pode inserir
-- (INSERT não é exposto via RLS de usuário)
