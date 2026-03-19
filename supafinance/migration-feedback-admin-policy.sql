-- ===================================
-- POLÍTICA RLS: ADMIN PODE VER TODOS OS FEEDBACKS
-- Execute no Supabase SQL Editor
-- ===================================

-- Política: Admin autenticado pode ver TODOS os feedbacks (incluindo não aprovados)
CREATE POLICY "Admin can view all feedbacks"
ON feedbacks
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_profiles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
);

-- Opcional: Admin pode atualizar feedbacks (aprovar/rejeitar)
CREATE POLICY "Admin can update feedbacks"
ON feedbacks
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_profiles
    WHERE user_id = auth.uid()
    AND role = 'admin'
  )
)
WITH CHECK (true);
