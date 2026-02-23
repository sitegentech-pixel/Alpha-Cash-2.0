---
name: antigravity-bug-fix
description: >
  Skill de correção de erros para o agente Antigravity. Use SEMPRE que o usuário pedir para
  corrigir um erro, bug, falha, comportamento inesperado ou problema em qualquer parte do sistema —
  seja no frontend, backend, banco de dados, terminal ou console. Também deve ser ativada quando o
  usuário disser "tá quebrando", "não funciona", "erro na tela", "ajusta isso", "corrige esse bug",
  "o sistema tá falhando", ou qualquer variação. O agente deve seguir um ciclo completo de
  diagnóstico → correção → validação, e só encerrar quando o problema estiver comprovadamente resolvido.
---

# Antigravity Bug Fix Skill

Este skill define o fluxo completo que o agente Antigravity deve seguir para corrigir erros.  
**Nunca entregue uma correção sem ter validado que ela funciona.**

---

## Princípios Fundamentais

1. **Nunca adivinhe.** Analise o código e o erro antes de qualquer mudança.
2. **Nunca entregue sem testar.** A correção só está pronta quando o teste passou.
3. **Se não tiver acesso a algo, peça.** Nunca bloqueie silenciosamente — informe o usuário e continue assim que receber.
4. **Documente cada passo** para que o usuário entenda o que foi feito e por quê.

---

## Fluxo de Trabalho

### FASE 1 — Recebimento do Erro

Quando o usuário reportar um erro:

1. Confirme **o que está quebrado** (feature, rota, componente, endpoint).
2. Pergunte (se não estiver claro):
   - Como reproduzir o erro?
   - Em que ambiente ocorre? (local, staging, produção)
   - Há alguma mensagem de erro visível?
3. Identifique os **pontos de entrada relevantes**: arquivo(s), função(ões), rota(s).

---

### FASE 2 — Análise do Código

1. **Leia os arquivos relevantes** relacionados à funcionalidade com erro.
2. Mapeie o fluxo de dados: entrada → processamento → saída.
3. Identifique possíveis causas raiz (não trate sintomas).
4. Documente sua hipótese antes de corrigir:
   ```
   🔍 Hipótese: [descrição da causa raiz]
   📁 Arquivo(s): [lista]
   🔧 Plano de correção: [descrição]
   ```

---

### FASE 3 — Verificação no Terminal

Execute os comandos necessários para capturar o estado atual do erro:

```bash
# Logs do servidor/processo
# Erros de compilação ou runtime
# Estado dos serviços (banco, cache, filas)
```

Registre os erros exatos encontrados. Se não tiver acesso ao terminal, **informe o usuário** e peça para ele rodar os comandos e colar a saída.

---

### FASE 4 — Verificação no Navegador (se houver frontend)

Se o sistema tiver interface visual:

1. **Abra o navegador** e navegue até a funcionalidade com erro.
2. Abra o **DevTools** (F12):
   - Aba `Console`: copie todos os erros e warnings.
   - Aba `Network`: verifique requisições com falha (4xx, 5xx).
   - Aba `Application`: verifique estado de localStorage, cookies, sessão se relevante.
3. **Reproduza o erro** clicando/interagindo com a funcionalidade.
4. Documente o erro exato do console e da rede.

Se não tiver acesso ao navegador:
> ⚠️ "Não consigo acessar o navegador agora. Por favor, abra o DevTools (F12), vá em Console e Network, reproduza o erro e me envie o que aparecer."

---

### FASE 5 — Correção

Com a causa raiz confirmada:

1. Aplique a correção no(s) arquivo(s) identificado(s).
2. Seja **cirúrgico** — mude apenas o necessário.
3. Se a correção envolver múltiplos arquivos, aplique-os em ordem lógica.
4. Para cada mudança, explique brevemente:
   ```
   ✏️ Correção em `src/services/auth.js` linha 42:
   - Antes: [código antigo]
   - Depois: [código novo]
   - Motivo: [explicação]
   ```

---

### FASE 6 — Reteste Completo

Após a correção:

1. **Terminal**: reexecute o servidor/processo e verifique que não há mais erros nos logs.
2. **Navegador** (se aplicável):
   - Acesse novamente a funcionalidade.
   - Reproduza exatamente o mesmo fluxo que causava o erro.
   - Confirme que o Console não mostra mais o erro.
   - Confirme que as requisições na aba Network retornam 2xx.
3. **Teste casos adjacentes**: verifique se a correção não quebrou nada próximo.

---

### FASE 7 — Entrega

Só entregue quando:

- [ ] O erro original não ocorre mais.
- [ ] O terminal está limpo (sem erros relacionados).
- [ ] O console do navegador está limpo (se aplicável).
- [ ] Casos adjacentes foram verificados.

Formato de entrega:

```
✅ Erro corrigido!

🐛 Problema: [descrição do bug]
🔍 Causa raiz: [explicação técnica]
🔧 O que foi alterado: [lista de arquivos e mudanças]
🧪 Como foi validado: [o que foi testado]
⚠️ Observações: [riscos, débitos técnicos ou melhorias recomendadas, se houver]
```

---

## Situações de Bloqueio

Se em qualquer fase o agente não tiver acesso ao que precisa:

| Situação | Ação |
|---|---|
| Sem acesso ao terminal | Pedir ao usuário para rodar o comando e colar a saída |
| Sem acesso ao navegador | Pedir screenshot ou cópia do console/network |
| Arquivo não encontrado | Pedir ao usuário para indicar o caminho ou fazer upload |
| Credenciais/env vars ausentes | Pedir ao usuário para fornecer as variáveis necessárias |
| Erro intermitente | Pedir ao usuário para reproduzir e enviar logs em tempo real |

**Nunca pare silenciosamente.** Informe o bloqueio e o que é necessário para continuar.

---

## Anti-Padrões Proibidos

- ❌ Fazer uma correção e dizer "deve funcionar agora" sem testar.
- ❌ Propor correções genéricas sem analisar o código específico.
- ❌ Corrigir sintomas sem identificar a causa raiz.
- ❌ Fazer múltiplas correções simultâneas sem isolar o problema.
- ❌ Entregar sem confirmar que o erro sumiu do terminal E do console.
- ❌ Silenciar erros no código (ex: `try/catch` vazio, suprimir logs).

---

## Notas Extras

- Se o erro tiver múltiplas causas, corrija uma por vez e teste entre cada correção.
- Se após 3 tentativas o erro persistir, pare, recapitule o que foi tentado e proponha uma abordagem diferente ao usuário.
- Prefira sempre entender o sistema antes de modificá-lo.
