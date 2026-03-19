-- ======================================================
-- ALPHA CASH 2.0: ADMIN SETUP COMPLETO (v2)
-- Execute este script completo no SQL Editor do Supabase
-- ======================================================

-- 1. GARANTIR COLUNA 'role' e 'is_active' EM user_profiles
DO $$ 
BEGIN 
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='user_profiles' AND column_name='role'
    ) THEN
        ALTER TABLE user_profiles ADD COLUMN role TEXT DEFAULT 'user';
        RAISE NOTICE 'Coluna role adicionada em user_profiles';
    ELSE
        RAISE NOTICE 'Coluna role ja existe em user_profiles';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='user_profiles' AND column_name='is_active'
    ) THEN
        ALTER TABLE user_profiles ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
        RAISE NOTICE 'Coluna is_active adicionada em user_profiles';
    ELSE
        RAISE NOTICE 'Coluna is_active ja existe em user_profiles';
    END IF;
END $$;

-- 2. DEFINIR SEU USUARIO COMO ADMIN
UPDATE user_profiles 
SET role = 'admin'
WHERE user_id IN (
    SELECT id FROM auth.users WHERE email = 'sitegentech@gmail.com'
);

DO $$
DECLARE
    updated_count INTEGER;
BEGIN
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    IF updated_count = 0 THEN
        RAISE WARNING 'ATENCAO: Usuario sitegentech@gmail.com nao encontrado em user_profiles. Tente inserir manualmente.';
    ELSE
        RAISE NOTICE 'Usuario admin configurado com sucesso! (% linha(s) atualizadas)', updated_count;
    END IF;
END $$;

-- 3. CRIAR TABELA DE FEEDBACKS (SE NÃO EXISTIR)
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

-- 4. INDICES DE PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_feedbacks_approved ON feedbacks(approved);
CREATE INDEX IF NOT EXISTS idx_feedbacks_created_at ON feedbacks(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedbacks_rating ON feedbacks(rating);

-- 5. HABILITAR RLS
ALTER TABLE feedbacks ENABLE ROW LEVEL SECURITY;

-- 6. LIMPAR POLÍTICAS ANTIGAS E RECRIAR LIMPAS
DROP POLICY IF EXISTS "Anyone can insert feedback" ON feedbacks;
DROP POLICY IF EXISTS "Anyone can insert feedbacks" ON feedbacks;
DROP POLICY IF EXISTS "Only approved feedbacks visible" ON feedbacks;
DROP POLICY IF EXISTS "Admin can view all feedbacks" ON feedbacks;
DROP POLICY IF EXISTS "Admin can update feedbacks" ON feedbacks;
DROP POLICY IF EXISTS "Anyone can view approved feedbacks" ON feedbacks;

-- 6.1. Qualquer um (incluindo não autenticado) pode inserir feedback da landing page
CREATE POLICY "Anyone can insert feedback" ON feedbacks 
FOR INSERT WITH CHECK (true);

-- 6.2. Usuários comuns só veem aprovados
CREATE POLICY "Only approved feedbacks visible" ON feedbacks 
FOR SELECT USING (approved = true);

-- 6.3. Admin vê TODOS os feedbacks
CREATE POLICY "Admin can view all feedbacks" ON feedbacks 
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- 6.4. Admin pode aprovar/rejeitar feedbacks
CREATE POLICY "Admin can update feedbacks" ON feedbacks 
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
) WITH CHECK (true);

-- 7. TRIGGER PARA UPDATED_AT
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_feedbacks_updated_at ON feedbacks;
CREATE TRIGGER update_feedbacks_updated_at
    BEFORE UPDATE ON feedbacks
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 8. VERIFICAÇÃO FINAL: Mostre o status do setup
SELECT 
    'user_profiles' as tabela,
    role,
    COUNT(*) as total
FROM user_profiles
GROUP BY role
UNION ALL
SELECT 
    'feedbacks' as tabela,
    'total_entries' as role,
    COUNT(*)::bigint as total
FROM feedbacks;
