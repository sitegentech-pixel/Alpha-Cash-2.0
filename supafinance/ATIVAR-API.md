# 🚨 AÇÃO NECESSÁRIA - API do Gemini

## Problema

Todos os modelos Gemini retornam **404 Not Found**. Isso acontece porque:

**A Generative Language API NÃO está ativada no seu projeto do Google Cloud.**

## ✅ Solução (Passo a Passo)

### 1️⃣ Ativar a API

Acesse este link e clique em **"ATIVAR"**:

👉 https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com

**OU**

1. Vá para: https://console.cloud.google.com/
2. Selecione seu projeto
3. No menu, clique em **"APIs e Serviços"** → **"Biblioteca"**
4. Pesquise por **"Generative Language API"**
5. Clique em **"ATIVAR"**

### 2️⃣ Aguarde 1-2 minutos

A API leva alguns segundos para propagar.

### 3️⃣ Teste Novamente

```bash
node test-models.js
```

---

## 📋 Verificação

Você pode verificar se a API está ativa aqui:
https://console.cloud.google.com/apis/dashboard

Procure por **"Generative Language API"** na lista de APIs ativadas.

---

## ⚠️ Alternativa: Usar Google AI Studio

Se você criou a API key no **Google AI Studio** (makersuite.google.com):

1. A API key do AI Studio já vem com a Generative Language API ativada
2. Mas pode estar usando um projeto diferente do Google Cloud
3. Verifique qual projeto está associado à sua API key

---

## 🔍 Debug

Sua API key atual: `AIzaSyA6I2tF86l...`

Tente acessar:
https://generativelanguage.googleapis.com/v1beta/models?key=SUA_API_KEY_AQUI

Se retornar uma lista de modelos → API está ativa ✅  
Se retornar 403/404 → API NÃO está ativa ❌

---

**Depois de ativar, rode:** `node test-models.js`
