-- SCRIPT COMPLETO: Diagnóstico e Correção Automática
-- Execute ESTE script no SQL Editor do Supabase
-- Ele vai detectar o problema e corrigir automaticamente

DO $$
DECLARE
    constraint_name TEXT;
    constraint_def TEXT;
BEGIN
    -- 1. Verificar se existe constraint CHECK no campo 'type'
    SELECT conname, pg_get_constraintdef(oid)
    INTO constraint_name, constraint_def
    FROM pg_constraint
    WHERE conrelid = 'transactions'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%type%';

    -- 2. Se encontrou uma constraint, remover e recriar com INTERNAL_TRANSFER
    IF constraint_name IS NOT NULL THEN
        RAISE NOTICE 'Constraint encontrada: % - %', constraint_name, constraint_def;
        
        -- Remover constraint antiga
        EXECUTE format('ALTER TABLE transactions DROP CONSTRAINT %I', constraint_name);
        RAISE NOTICE 'Constraint removida com sucesso.';
        
        -- Criar nova constraint incluindo INTERNAL_TRANSFER
        EXECUTE 'ALTER TABLE transactions ADD CONSTRAINT transactions_type_check ' ||
                'CHECK (type = ANY (ARRAY[''CREDIT''::text, ''DEBIT''::text, ''INTERNAL_TRANSFER''::text]))';
        
        RAISE NOTICE 'Nova constraint criada com INTERNAL_TRANSFER incluído.';
    ELSE
        RAISE NOTICE 'Nenhuma constraint CHECK encontrada no campo type. O banco já aceita qualquer valor!';
    END IF;

    -- 3. Teste final
    BEGIN
        INSERT INTO transactions (
            user_id,
            account_id,
            date,
            description,
            amount,
            type,
            external_id
        ) VALUES (
            '00000000-0000-0000-0000-000000000001',
            (SELECT id FROM accounts LIMIT 1),
            CURRENT_DATE,
            'TESTE_INTERNAL_TRANSFER_AUTO_DELETE',
            0.01,
            'INTERNAL_TRANSFER',
            'test_' || NOW()::TEXT
        );
        
        DELETE FROM transactions WHERE description = 'TESTE_INTERNAL_TRANSFER_AUTO_DELETE';
        
        RAISE NOTICE '✅ SUCESSO! INTERNAL_TRANSFER está funcionando perfeitamente.';
    EXCEPTION
        WHEN OTHERS THEN
            RAISE NOTICE '❌ Erro no teste: %. Entre em contato se o problema persistir.', SQLERRM;
    END;

END $$;

-- Verificar os tipos aceitos agora
SELECT DISTINCT type FROM transactions;
