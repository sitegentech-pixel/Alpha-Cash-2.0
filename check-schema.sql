-- Verificar o schema atual da tabela transactions
-- Execute este script no SQL Editor do Supabase para diagnosticar

-- 1. Ver a estrutura da tabela transactions
SELECT 
    column_name,
    data_type,
    udt_name,
    character_maximum_length,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'transactions'
ORDER BY ordinal_position;

-- 2. Ver constraints e checks
SELECT 
    conname AS constraint_name,
    contype AS constraint_type,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'transactions'::regclass;
