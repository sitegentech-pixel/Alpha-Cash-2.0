-- 003_goals_table.sql
-- Create table for financial goals and spending limits

CREATE TABLE goals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  category TEXT NOT NULL,
  target_amount DECIMAL(12,2) NOT NULL,
  period TEXT CHECK (period IN ('monthly', 'yearly')) NOT NULL,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only manage their own goals
CREATE POLICY "Users manage own goals"
  ON goals FOR ALL
  USING (auth.uid() = user_id);

-- Indexes for performance
CREATE INDEX idx_goals_user_active ON goals(user_id, is_active);
CREATE INDEX idx_goals_category ON goals(category, is_active);

-- Comments
COMMENT ON TABLE goals IS 'Financial goals and spending limits per category';
COMMENT ON COLUMN goals.category IS 'Category name (e.g., delivery, transport, etc.)';
COMMENT ON COLUMN goals.target_amount IS 'Maximum amount to spend in the period';
COMMENT ON COLUMN goals.period IS 'Goal period: monthly or yearly';
