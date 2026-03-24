-- ================================================================
-- Fix: Nubank OFX transactions imported into wrong 'bb' account
-- Data: 2026-03-23
-- Causa: detectBankFromOFX detectava 'bb' antes de 'nubank' porque
--         CNPJs como /0001-87 nos MEMOs faziam includes('0001') retornar true.
-- ================================================================
-- ATENÇÃO: Execute INTEGRALMENTE no Supabase SQL Editor

-- 1. Ver o que existe nas contas 'bb' e 'nubank' antes de agir
SELECT
    a.name AS conta,
    a.id   AS account_id,
    COUNT(t.id) AS total_transacoes
FROM accounts a
LEFT JOIN transactions t ON t.account_id = a.id
WHERE a.name IN ('bb', 'nubank')
GROUP BY a.name, a.id
ORDER BY a.name;

-- 2. Verificar se as transações da conta 'bb' parecem ser do Nubank
--    (FITIDs do Nubank são UUIDs; external_id = {account_id}_{UUID})
SELECT
    t.date, t.description, t.amount, t.type, t.external_id
FROM transactions t
JOIN accounts a ON a.id = t.account_id
WHERE a.name = 'bb'
ORDER BY t.date DESC
LIMIT 20;

-- ================================================================
-- SE as transações acima forem do Nubank, execute os passos 3 e 4:
-- ================================================================

-- 3. Obter IDs das contas
-- (substitua os UUIDs abaixo pelos valores reais da query 1 acima)

-- 4. Deletar transações incorretas da conta 'bb' que são do Nubank
--    (identifica pelo padrão UUID no external_id — Nubank usa UUID como FITID)
DELETE FROM transactions
WHERE account_id = (
    SELECT id FROM accounts WHERE name = 'bb' LIMIT 1
)
AND external_id ~ E'^[0-9a-f-]{36}_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

-- 5. Também deletar snapshots de saldo da conta 'bb' gerados pelo OFX do Nubank
DELETE FROM account_balance_snapshots
WHERE account_id = (
    SELECT id FROM accounts WHERE name = 'bb' LIMIT 1
);

-- 6. Verificar se a conta 'bb' ficou vazia (pode ser deletada se não tiver mais transações)
SELECT COUNT(*) FROM transactions
WHERE account_id = (SELECT id FROM accounts WHERE name = 'bb' LIMIT 1);

-- 7. Se a conta 'bb' ficou vazia, pode deletar (opcional)
-- DELETE FROM accounts WHERE name = 'bb' AND (
--     SELECT COUNT(*) FROM transactions WHERE account_id = accounts.id
-- ) = 0;
