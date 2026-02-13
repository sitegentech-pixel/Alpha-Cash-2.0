-- Tabela de contas bancárias
CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL, -- Ex: "Nubank", "PicPay", "Inter"
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabela de transações
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID REFERENCES accounts(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  
  -- Dados da transação
  date DATE NOT NULL,
  description TEXT NOT NULL, -- Descrição original do banco
  amount DECIMAL(12,2) NOT NULL, -- Valor com 2 casas decimais
  type TEXT CHECK (type IN ('CREDIT', 'DEBIT')) NOT NULL,
  
  -- Dados extraídos/processados
  counterparty_name TEXT, -- Nome de quem recebeu/enviou
  counterparty_document TEXT, -- CPF/CNPJ
  counterparty_bank TEXT, -- Banco do destinatário
  
  -- Categorização
  category TEXT,
  is_ignored BOOLEAN DEFAULT FALSE, -- Para filtrar transações irrelevantes
  
  -- Identificador único do banco (evita duplicatas)
  external_id TEXT UNIQUE,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX idx_transactions_user_date ON transactions(user_id, date DESC);
CREATE INDEX idx_transactions_counterparty ON transactions(counterparty_name);
CREATE INDEX idx_transactions_category ON transactions(category);

-- Row Level Security
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- Políticas RLS: usuários só veem seus próprios dados
CREATE POLICY "Users manage own accounts"
  ON accounts FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Users manage own transactions"
  ON transactions FOR ALL
  USING (auth.uid() = user_id);
