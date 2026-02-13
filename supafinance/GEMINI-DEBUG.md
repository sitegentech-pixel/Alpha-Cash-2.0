# 🔍 Diagnóstico da API do Gemini

## ❌ Problema Identificado

Todos os modelos Gemini estão retornando erro **404 Not Found**, indicando que:

1. A API key pode não estar ativada para a **Generative Language API**
2. A API key pode ter restrições de acesso
3. A API key pode estar expirada ou inválida

## 🔧 Como Resolver

### Passo 1: Verificar se a API está habilitada

1. Acesse: https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com
2. Certifique-se de que a **Generative Language API** está **HABILITADA**
3. Se não estiver, clique em "ATIVAR"

### Passo 2: Verificar a API Key

1. Acesse: https://makersuite.google.com/app/apikey
2. Verifique se a chave existe e está ativa
3. Se necessário, crie uma nova chave

### Passo 3: Verificar Restrições

1. Acesse: https://console.cloud.google.com/apis/credentials
2. Clique na sua API Key
3. Verifique se há **Application Restrictions** ou **API Restrictions**
4. Se houver restrições, adicione a **Generative Language API** às permitidas

### Passo 4: Testar com Nova Chave

Depois de verificar/criar uma nova chave:

\`\`\`bash
# Atualizar .env
GEMINI_API_KEY=sua_nova_chave_aqui

# Reiniciar servidor
npm run dev

# Testar
node test-gemini-simple.js
\`\`\`

## 🎯 Alternativa: Usar Gemini 2.0

Se você tem acesso ao Gemini 2.0, tente esta configuração:

\`\`\`env
GEMINI_API_KEY=sua_chave_aqui
GEMINI_MODEL=gemini-2.0-flash-exp
\`\`\`

## 📋 Status Atual

- ✅ Código implementado corretamente
- ✅ Servidor funcionando
- ✅ Endpoints criados
- ✅ Metas funcionando
- ❌ **Gemini API retornando 404**

**Erro específico:**
```
[404 Not Found] models/gemini-1.5-flash is not found for API version v1beta,
or is not supported for generateContent. Call ListModels to see the list of
available models and their supported methods.
```

## 💡 O que funciona agora

Enquanto o Gemini não estiver funcionando, o sistema usa **fallback**:

- ✅ Análises básicas sem IA
- ✅ Cálculos de categorias
- ✅ Totais e porcentagens
- ❌ Insights da IA (retorna "Análise da IA indisponível no momento")

## 🚀 Próximos Passos

1. **Criar nova API Key** no Google AI Studio
2. **Habilitar Generative Language API** no GCP Console
3. **Atualizar .env** com a nova chave
4. **Testar novamente** com `node test-gemini-simple.js`

---

**Links Úteis:**
- Google AI Studio: https://makersuite.google.com/
- GCP Console: https://console.cloud.google.com/
- Documentação: https://ai.google.dev/tutorials/setup
