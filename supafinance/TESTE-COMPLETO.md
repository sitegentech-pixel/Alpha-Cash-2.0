# Teste Completo - Salvar Transações no Supabase

## 📝 Passo a Passo

### 1️⃣ Obter Token JWT

**Edite `get-token.js` com suas credenciais:**
```javascript
const EMAIL = 'teste@123.com';     // Email do usuário Supabase
const PASSWORD = '@Thiagocraft1';               // Senha do usuário
```

**Execute:**
```bash
node get-token.js
```

**Resultado esperado:**
```
✅ Login realizado com sucesso!
👤 Usuário: seu-email@exemplo.com
🆔 User ID: abc123...
com
📋 Token JWT (copie para usar nos comandos):
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

### 2️⃣ Importar CSV e Obter Preview

```bash
curl.exe -F "file=@NU_394878659_01MAR2025_31MAR2025.csv" http://localhost:3000/import > preview.json
```

Isso salva o preview em `preview.json` com todas as 70 transações.

---

### 3️⃣ Salvar Transações no Supabase

**Opção A: PowerShell (mais fácil)**

Crie arquivo `save-transactions.ps1`:

```powershell
# Ler token
$token = Get-Content .token

# Ler preview
$preview = Get-Content preview.json | ConvertFrom-Json

# Preparar payload
$body = @{
    account_name = "Nubank"
    transactions = $preview.preview
} | ConvertTo-Json -Depth 10

# Fazer POST
$response = Invoke-RestMethod `
    -Uri "http://localhost:3000/transactions/confirm" `
    -Method Post `
    -Headers @{ Authorization = "Bearer $token" } `
    -ContentType "application/json" `
    -Body $body

Write-Host "✅ Resultado:" -ForegroundColor Green
$response | ConvertTo-Json
```

**Execute:**
```powershell
.\save-transactions.ps1
```

---

**Opção B: curl (Linux-style)**

```bash
# Ler token do arquivo
$TOKEN = Get-Content .token

# Fazer POST com as transações do preview.json
curl.exe -X POST http://localhost:3000/transactions/confirm `
  -H "Authorization: Bearer $TOKEN" `
  -H "Content-Type: application/json" `
  -d "@save-payload.json"
```

Onde `save-payload.json` contém:
```json
{
  "account_name": "Nubank",
  "transactions": [ /* copiar do preview.json */ ]
}
```

---

### 4️⃣ Verificar no Supabase

1. Vá para o dashboard do Supabase
2. **Table Editor** → tabela `transactions`
3. Você deve ver as 70 transações importadas!

---

### 5️⃣ Testar Análise com Gemini

```bash
$TOKEN = Get-Content .token

curl.exe -X POST http://localhost:3000/analyze `
  -H "Authorization: Bearer $TOKEN" `
  -H "Content-Type: application/json" `
  -d '{"start_date":"2025-03-01","end_date":"2025-03-31"}'
```

**Resultado esperado:**
```json
{
  "success": true,
  "analysis": {
    "gastos_por_categoria": { "transporte": 157.71, "alimentação": 53.47 },
    "desperdícios": ["Uber 5x no mês - R$ 150.92 total"],
    "insights": ["Você gastou muito com transporte"],
    "nota_geral": 6.5
  }
}
```

---

## 🎯 Resumo

1. **Obter token:** `node get-token.js`
2. **Importar CSV:** `curl.exe -F "file=@arquivo.csv" http://localhost:3000/import`
3. **Salvar transações:** PowerShell script ou curl com token
4. **Analisar com IA:** `POST /analyze` com token

**Tudo funcionando! 🚀**
