-- Solução Simplificada: Aceitar INTERNAL_TRANSFER sem criar ENUM
-- Execute este script no SQL Editor do Supabase

-- OPÇÃO 1: Se o campo 'type' for TEXT/VARCHAR (mais provável)
-- Não precisa fazer nada! O banco já aceita qualquer valor.
-- Apenas confirme que funciona executando:

SELECT DISTINCT type FROM transactions;

-- OPÇÃO 2: Se houver uma constraint CHECK limitando os valores
-- Primeiro, vamos ver se existe alguma constraint:

SELECT conname, pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conrelid = 'transactions'::regclass 
  AND contype = 'c'; -- 'c' = CHECK constraint

-- OPÇÃO 3: Se aparecer uma constraint do tipo:
-- CHECK (type = ANY (ARRAY['CREDIT'::text, 'DEBIT'::text]))
-- Você precisa DROPAR a constraint antiga e criar uma nova:

-- Exemplo (substitua 'nome_da_constraint' pelo nome real):
-- ALTER TABLE transactions 
-- DROP CONSTRAINT nome_da_constraint;
--
-- ALTER TABLE transactions
-- ADD CONSTRAINT transactions_type_check 
-- CHECK (type = ANY (ARRAY['CREDIT'::text, 'DEBIT'::text, 'INTERNAL_TRANSFER'::text]));

-- TESTE FINAL: Tente inserir um registro de teste
-- (Isso vai falhar se houver restrição, mas não afeta seus dados)
DO $$
BEGIN
    -- Tentar inserir e depois deletar
    INSERT INTO transactions (
        user_id, 
        account_id, 
        date, 
        description, 
        amount, 
        type
    ) VALUES (
        '00000000-0000-0000-0000-000000000001',
        (SELECT id FROM accounts LIMIT 1),
        CURRENT_DATE,
        'TESTE INTERNAL_TRANSFER - DELETAR',
        0,
        'INTERNAL_TRANSFER'
    );
    
    -- Deletar imediatamente
    DELETE FROM transactions 
    WHERE description = 'TESTE INTERNAL_TRANSFER - DELETAR';
    
    RAISE NOTICE 'Sucesso! INTERNAL_TRANSFER é aceito.';
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Erro: %. Você precisa remover a constraint CHECK.', SQLERRM;
END $$;
