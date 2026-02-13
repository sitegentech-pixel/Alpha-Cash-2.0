-- Adicionar tipo INTERNAL_TRANSFER ao enum de transações
-- Execute este script no SQL Editor do Supabase

-- Primeiro, verificar se o tipo já existe
DO $$ 
BEGIN
    -- Adicionar o novo valor ao enum se não existir
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum 
        WHERE enumlabel = 'INTERNAL_TRANSFER' 
        AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'transaction_type')
    ) THEN
        ALTER TYPE transaction_type ADD VALUE 'INTERNAL_TRANSFER';
    END IF;
END $$;

-- Verificar a mudança
SELECT enumlabel FROM pg_enum 
WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'transaction_type')
ORDER BY enumsortorder;
