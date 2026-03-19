-- ============================================================
-- FIX: Permitir INSERT de feedbacks da landing page
-- Execute este script no SQL Editor do Supabase
-- ============================================================

-- Remove políticas antigas de INSERT que possam conflitar
DROP POLICY IF EXISTS "Anyone can insert feedback" ON feedbacks;
DROP POLICY IF EXISTS "Anyone can insert feedbacks" ON feedbacks;

-- Cria política permitindo qualquer pessoa enviar feedback (necessário para landing page)
-- OBS: SELECT ainda exige role='admin' ou approved=true (segurança mantida)
CREATE POLICY "Anyone can insert feedback"
ON feedbacks
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Verifica resultado
SELECT policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE tablename = 'feedbacks'
ORDER BY cmd;
