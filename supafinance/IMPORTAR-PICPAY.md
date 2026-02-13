# 📋 PASSO A PASSO: Importar PDF do PicPay

## Pré-requisitos
- ✅ Servidor rodando (`npm run dev`)
- ✅ Token de autenticação salvo em `.token`

---

## PASSO 1: Upload do PDF e Ver Preview

```powershell
# Fazer upload do PDF
curl.exe -s -F "file=@../PDF/report_96785921_05022026203221.pdf" http://localhost:3000/import | ConvertFrom-Json | ConvertTo-Json -Depth 10 > preview-picpay.json

# Ver o preview
cat preview-picpay.json
```

**O que você verá:**
- Total de transações encontradas
- Preview de cada transação com data, descrição, valor e tipo

---

## PASSO 2: Salvar no Supabase

```powershell
# Criar o script de salvamento
node save-picpay.js
```

**Script `save-picpay.js`:**
```javascript
import { readFileSync } from 'fs';

const token = readFileSync('.token', 'utf8').trim();
const preview = JSON.parse(readFileSync('preview-picpay.json', 'utf8'));

console.log('💾 Salvando transações no Supabase...\n');

const response = await fetch('http://localhost:3000/transactions/confirm', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    account_name: 'PicPay',
    transactions: preview.preview
  })
});

const result = await response.json();

if (result.success) {
  console.log('✅ SUCESSO!');
  console.log(`Conta: ${result.account}`);
  console.log(`Salvas: ${result.saved}/${result.total}`);
  console.log(`Novas: ${result.new}`);
  console.log(`Duplicadas: ${result.duplicates}`);
} else {
  console.error('❌ ERRO:', result);
}
```

---

## MODO SIMPLIFICADO (Um Comando Só)

Execute este script único:

```powershell
node import-picpay-simple.js
```

Ele faz tudo automaticamente:
1. Faz upload via curl
2. Salva o preview
3. Confirma e salva no Supabase
4. Mostra o resumo
