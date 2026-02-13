# Documentação: Integração Gemini AI

Este documento descreve como o sistema utiliza a Inteligência Artificial do Google Gemini para fornecer insights financeiros.

## 🤖 Modelo e Configuração Atual

- **Modelo**: `gemini-flash-latest` (Modelo otimizado para velocidade e custo-benefício).
- **Endpoint**: `https://generativelanguage.googleapis.com/v1beta/`
- **Configurações de Segurança**: Todas as categorias de dano (Assédio, Discurso de Ódio, Sexualmente Explícito, Conteúdo Perigoso) estão configuradas com o threshold **`BLOCK_NONE`**.
  - *Motivo*: Prevenir falsos positivos em dados financeiros (ex: nomes de estabelecimentos ou descrições de transferências que o filtro padrão poderia bloquear).
- **Configuração de Geração**:
  - `temperature`: 0.7
  - `maxOutputTokens`: 2048

## 🛠️ Lógica de Implementação

O sistema utiliza uma classe singleton/singleton-like ou funções exportadas que gerenciam a comunicação:

1.  **Retry Mechanism**: Implementado na função `callGeminiWithRetry`.
    - Realiza até **2 tentativas** em caso de falha de parsing ou problemas temporários de conexão.
2.  **Limpeza de JSON**: A IA é instruída a retornar apenas JSON. Caso retorne markdown (blocos ` ```json `), a função `cleanGeminiJSON` extrai apenas o conteúdo entre as chaves `{ ... }`.
3.  **Contexto Reduzido**: Para manter a privacidade e economizar tokens, o sistema envia:
    - Resumo dos totais de entrada e saída.
    - Amostra das últimas 30-100 transações (anonimizadas, sem dados bancários sensíveis).

## 📊 Funcionalidades Suportadas

- **Análise Mensal**: Identifica padrões de gastos, desperdícios e gera uma nota de saúde financeira.
- **Auto-Insights**: Sugestões automáticas baseadas no histórico.
- **Consultoria Direta**: Respostas honestas e diretas sobre o comportamento financeiro do usuário.

## 📁 Arquivos Relacionados
- `src/gemini-advisor.ts`: Lógica principal de consultoria.
- `src/gemini-analyzer.ts`: Lógica de análises estruturadas e insights.
