-- ===================================
-- TABELA DE FEEDBACKS - ALPHA CASH 2.0
-- Sistema de feedback real da landing page
-- ===================================

-- Criar tabela
CREATE TABLE IF NOT EXISTS feedbacks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT,
  message TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  approved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX idx_feedbacks_approved ON feedbacks(approved);
CREATE INDEX idx_feedbacks_created_at ON feedbacks(created_at DESC);
CREATE INDEX idx_feedbacks_rating ON feedbacks(rating);

-- Habilitar RLS (Row Level Security)
ALTER TABLE feedbacks ENABLE ROW LEVEL SECURITY;

-- Política: Qualquer um pode inserir feedback
CREATE POLICY "Anyone can insert feedback"
ON feedbacks
FOR INSERT
WITH CHECK (true);

-- Política: Apenas feedbacks aprovados são visíveis publicamente
CREATE POLICY "Only approved feedbacks visible"
ON feedbacks
FOR SELECT
USING (approved = true);

-- Trigger para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_feedbacks_updated_at
    BEFORE UPDATE ON feedbacks
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
