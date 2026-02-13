-- SQL para criar usuário padrão de desenvolvimento no Supabase
-- Execute este script no SQL Editor do Supabase (Dashboard > SQL Editor > New query)

-- Criar usuário padrão na tabela auth.users
INSERT INTO auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
) VALUES (
    '00000000-0000-0000-0000-000000000001'::uuid,
    '00000000-0000-0000-0000-000000000000'::uuid,
    'authenticated',
    'authenticated',
    'dev@alphacash.local',
    '$2a$10$placeholder', -- senha não importa para dev
    NOW(),
    NOW(),
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"name":"Usuário de Desenvolvimento"}'::jsonb,
    false,
    '',
    '',
    '',
    ''
)
ON CONFLICT (id) DO NOTHING;

-- Confirmar criação
SELECT id, email, created_at FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000001';
