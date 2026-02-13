# 💰 SupaFinance - AI-Powered Financial Analysis System

Sistema completo de análise financeira com IA (Gemini) e gestão de metas, construído com **Fastify**, **TypeScript**, **Supabase** e **Google Gemini AI**.

## ✨ Funcionalidades

### 📊 Análises Financeiras com IA
- **Análise Mensal**: Resumo, categorização, desperdícios e insights
- **Análise Anual**: Tendências, melhor/pior mês, previsões
- **Insights Automáticos**: Padrões de gastos e oportunidades de economia

### 🎯 Gestão de Metas
- Criar limites de gastos por categoria
- Acompanhamento em tempo real
- Alertas automáticos (80% e 100% da meta)

### 📥 Importação Inteligente
- **Nubank CSV**: Extração completa de transações
- **PicPay PDF**: Parser regex com validação de dados
- Categorização automática baseada em keywords

### 🔒 Segurança
- Row Level Security (RLS) no Supabase
- Autenticação JWT em todos os endpoints
- API keys protegidas por variáveis de ambiente

---

## 🚀 Quick Start

### 1️⃣ Pré-requisitos

- Node.js 18+
- Conta Supabase (gratuita)
- API Key do Google Gemini

### 2️⃣ Instalação

```bash
# Clone o repositório
git clone https://github.com/seu-usuario/supafinance.git
cd supafinance

# Instale as dependências
npm install

# Configure as variáveis de ambiente
cp .env.example .env
# Edite o .env com suas credenciais
```

### 3️⃣ Configuração do Supabase

```bash
# Execute as migrations
supabase db push

# Ou manualmente no dashboard:
# 1. accounts table (001_schema.sql)
# 2. RLS policies (002_fix_rls.sql)
# 3. goals table (003_goals_table.sql)
```

### 4️⃣ Configure o Gemini

1. Acesse: https://makersuite.google.com/app/apikey
2. Crie uma API key
3. **IMPORTANTE**: Ative a Generative Language API em:
   https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com
4. Cole a key no `.env`

### 5️⃣ Execute

```bash
# Desenvolvimento
npm run dev

# Build
npm run build

# Produção
npm start
```

---

## 📡 API Endpoints

### Autenticação
Todos os endpoints requerem header: `Authorization: Bearer <jwt_token>`

### Análises IA

**POST /analyze/monthly**
```json
{
  "year": 2025,
  "month": 1
}
```

**POST /analyze/yearly**
```json
{
  "year": 2025
}
```

**POST /analyze/insights**
```json
{}
```

### Metas

**POST /goals**
```json
{
  "category": "delivery",
  "target_amount": 200,
  "period": "monthly"
}
```

**GET /goals/status**

### Importação

**POST /import** (multipart/form-data)
```
file: <nubank.csv ou picpay.pdf>
```

**POST /save**
```json
{
  "transactions": [...]
}
```

---

## 🗂️ Estrutura do Projeto

```
supafinance/
├── src/
│   ├── server.ts              # Fastify server + endpoints
│   ├── supabase.ts            # Supabase client
│   ├── parse-nubank.ts        # Parser CSV Nubank
│   ├── parse-picpay.ts        # Parser PDF PicPay
│   ├── gemini-advisor.ts      # Análise existente (legacy)
│   ├── gemini-analyzer.ts     # ⭐ Motor de análise IA
│   └── goals-service.ts       # ⭐ CRUD de metas
├── supabase/
│   └── migrations/
│       ├── 001_schema.sql
│       ├── 002_fix_rls.sql
│       └── 003_goals_table.sql ⭐
├── .env.example
├── package.json
└── tsconfig.json
```

---

## 🔧 Configuração Avançada

### Categorias Automáticas

O sistema categoriza transações automaticamente baseado em keywords:

| Categoria | Keywords |
|-----------|----------|
| transporte | uber, 99, taxi |
| delivery | ifood, rappi, delivery |
| assinaturas | netflix, spotify, prime |
| combustível | posto, gasolina |
| mercado | mercado, supermercado |
| saúde | farmacia, droga |

Veja `src/gemini-analyzer.ts` função `estimateCategory()`.

### Safety Settings do Gemini

O sistema **desabilita todos os filtros de segurança** do Gemini para evitar falsos positivos com dados financeiros:

```typescript
safetySettings: [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
]
```

---

## 🐛 Troubleshooting

### Erro 404 no Gemini

**Problema:** `models/gemini-1.5-flash is not found for API version v1beta`

**Solução:**
1. Ative a API: https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com
2. Aguarde 1-2 minutos
3. Teste: `node test-models.js`

### Erro de RLS no Supabase

**Problema:** `new row violates row-level security policy`

**Solução:**
1. Execute a migration `002_fix_rls.sql`
2. Verifique se o JWT está sendo passado corretamente
3. O server cria um client autenticado por request

### Transações não aparecem

**Problema:** Importação funciona mas dados não aparecem

**Solução:**
1. Verifique se o `user_id` está correto
2. Confirme que o token JWT é válido
3. Use client autenticado: `createClient(..., { headers: { Authorization } })`

---

## 📊 Database Schema

### `accounts`
```sql
id, user_id, name, institution, type, balance, created_at
```

### `transactions`
```sql
id, user_id, account_id, type (DEBIT/CREDIT), amount, description, 
date, category, counterparty_name, counterparty_document, created_at
```

### `goals` ⭐
```sql
id, user_id, category, target_amount, period (monthly/yearly),
start_date, end_date, is_active, created_at, updated_at
```

---

## 🤝 Contribuindo

1. Fork o projeto
2. Crie uma branch: `git checkout -b feature/nova-funcionalidade`
3. Commit: `git commit -m 'feat: adiciona nova funcionalidade'`
4. Push: `git push origin feature/nova-funcionalidade`
5. Abra um Pull Request

---

## 📝 Licença

MIT License - veja LICENSE para detalhes

---

## 🙏 Créditos

- **Fastify** - Framework web
- **Supabase** - Backend as a Service
- **Google Gemini** - Análise com IA
- **TypeScript** - Type safety

---

## 📧 Contato

Issues: https://github.com/seu-usuario/supafinance/issues

---

**Feito com ❤️ e ☕**
