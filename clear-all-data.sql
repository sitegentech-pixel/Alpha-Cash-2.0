-- DELETAR TODAS AS TRANSAÇÕES E CONTAS (Para Teste Limpo)
-- ⚠️ ATENÇÃO: Isso vai apagar TODOS os dados de transações e contas!
-- Execute no SQL Editor do Supabase

-- Passo 1: Deletar todas as transações
DELETE FROM transactions;

-- Passo 2: Deletar todas as contas
DELETE FROM accounts;

-- Passo 3: Resetar sequências (se existirem)
-- (Opcional, mas deixa o banco completamente limpo)

-- Verificar se deletou tudo
SELECT 
    (SELECT COUNT(*) FROM transactions) as total_transactions,
    (SELECT COUNT(*) FROM accounts) as total_accounts;

-- Deve retornar: 0 transações, 0 contas
