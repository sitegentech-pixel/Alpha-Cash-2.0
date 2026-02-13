-- FIX: Corrigir políticas RLS para permitir INSERT

-- 1. Remover políticas antigas
DROP POLICY IF EXISTS "Users manage own accounts" ON accounts;
DROP POLICY IF EXISTS "Users manage own transactions" ON transactions;

-- 2. Criar políticas corretas com WITH CHECK para permitir INSERT
-- Accounts: usuários podem ver e criar suas próprias contas
CREATE POLICY "Users manage own accounts"
  ON accounts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Transactions: usuários podem ver e criar suas próprias transações  
CREATE POLICY "Users manage own transactions"
  ON transactions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
