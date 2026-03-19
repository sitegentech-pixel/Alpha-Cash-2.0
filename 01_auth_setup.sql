-- =============================================
-- 1. VERIFICAR SE AUTH ESTÁ HABILITADO
-- =============================================
-- No Supabase Dashboard:
-- Authentication > Providers > Email
-- ✅ Habilitar "Enable Email Provider"
-- ✅ Habilitar "Confirm Email" (opcional)

-- =============================================
-- 2. ATUALIZAR TABELA DE PERFIS DE USUÁRIO (EXISTENTE)
-- =============================================
-- Como a tabela 'user_profiles' já existe com a chave primária 'user_id', 
-- vamos apenas adicionar as colunas do Alpha Cash Multi-tenant se não existirem
ALTER TABLE public.user_profiles 
  ADD COLUMN IF NOT EXISTS email TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS birth_date DATE,
  ADD COLUMN IF NOT EXISTS occupation TEXT,
  ADD COLUMN IF NOT EXISTS monthly_income DECIMAL(15, 2),
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'BRL',
  ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'pt-BR',
  ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'America/Sao_Paulo',
  ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin', 'banned')),
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS total_transactions INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_ai_conversations INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS subscription_tier TEXT DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro', 'enterprise'));


-- =============================================
-- 3. CRIAR TRIGGER PARA AUTO-CRIAÇÃO DE PERFIL
-- =============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (user_id, email, email_verified)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.email_confirmed_at IS NOT NULL
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: executar após signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================
-- 4. CRIAR TRIGGER PARA ATUALIZAR updated_at
-- =============================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_user_profile_updated ON public.user_profiles;
CREATE TRIGGER on_user_profile_updated
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();


-- =============================================
-- 5. RLS POLICIES PARA user_profiles
-- =============================================
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

-- Usuários veem apenas seu próprio perfil
DROP POLICY IF EXISTS "Users view own profile" ON public.user_profiles;
CREATE POLICY "Users view own profile"
  ON public.user_profiles FOR SELECT
  USING (auth.uid() = user_id);

-- Usuários atualizam apenas seu próprio perfil
DROP POLICY IF EXISTS "Users update own profile" ON public.user_profiles;
CREATE POLICY "Users update own profile"
  ON public.user_profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Admins veem todos os perfis
DROP POLICY IF EXISTS "Admins view all profiles" ON public.user_profiles;
CREATE POLICY "Admins view all profiles"
  ON public.user_profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- Admins atualizam qualquer perfil
DROP POLICY IF EXISTS "Admins update any profile" ON public.user_profiles;
CREATE POLICY "Admins update any profile"
  ON public.user_profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles AS admin_profile
      WHERE admin_profile.user_id = auth.uid() AND admin_profile.role = 'admin'
    )
  );

-- =============================================
-- 6. ÍNDICES PARA PERFORMANCE
-- =============================================
CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON public.user_profiles(email);
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON public.user_profiles(role);
CREATE INDEX IF NOT EXISTS idx_user_profiles_is_active ON public.user_profiles(is_active);
CREATE INDEX IF NOT EXISTS idx_user_profiles_created_at ON public.user_profiles(created_at DESC);
