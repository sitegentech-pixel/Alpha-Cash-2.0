# Documentação da Inteligência Artificial - Alpha Cash 2.0

Esta documentação detalha o funcionamento, as capacidades e a arquitetura do sistema de Inteligência Artificial integrado ao Alpha Cash 2.0.

---

## 🚀 Modelo de IA e Infraestrutura

A Alpha IA utiliza os modelos da família **Gemini**, do Google, através de um sistema robusto de redundância e otimização:

- **Modelo Primário:** `gemini-1.5-flash-latest` (Otimizado para velocidade e eficiência).
- **Fallbacks (Resiliência):** Caso o modelo primário falhe ou atinja limites de quota, o sistema alterna automaticamente para `gemini-2.5-flash` ou `gemini-2.0-flash`.
- **Backend:** Fastify (Node.js) lidando com o processamento pesado e segurança.
- **Frontend:** Next.js (Proxy API) para comunicação segura entre o cliente e o backend.

### 🛠️ Otimização de Contexto (Preprocessing)
Para garantir respostas rápidas e economizar custos/tokens, a IA não recebe milhares de transações brutas. O sistema utiliza um **Pré-processador de Transações** que:
1. Agrupa gastos por categoria.
2. Identifica os 10 maiores gastos do período.
3. Detecta anomalias estatísticas (gastos fora do padrão).
4. Gera tendências mensais antes de enviar o prompt à IA.

---

## 🎭 Personalidades (Alpha Advisors)

O usuário pode escolher entre 5 perfis distintos, cada um com um tom de voz e foco de análise específico:

1. **Professor 🎓:** Focado em educação financeira, explica termos técnicos e ensina conceitos de economia.
2. **Especialista em Investimentos 📊:** Focado em rentabilidade, diversificação e análise de ativos.
3. **Amigo 😊:** Tom de voz informal, acolhedor e motivador para o dia a dia.
4. **Conselheiro Financeiro 🧭:** Visão estratégica de longo prazo e planejamento de metas.
5. **Analista de Dados 📈:** Focado em números puros, estatísticas, anomalias e gráficos.

---

## ✨ Funcionalidades Atuais

### 1. Mensagens e Contexto
- **Análise por Escopo:** É possível perguntar sobre "Este Mês", "Este Ano" ou "Histórico Total". A IA recebe os dados financeiros correspondentes ao filtro selecionado.
- **Saudação Dinâmica:** Cada personalidade inicia a conversa com uma saudação única.

### 2. Gestão de Conversas (Smart Logic)
- **Troca Inteligente de Persona:** 
    - Se você trocar de personalidade em um chat **sem mensagens do usuário**, o sistema apenas atualiza a persona e a saudação daquela conversa (evita poluir a sidebar).
    - Se você já trocou mensagens, o sistema **cria uma nova conversa** automaticamente ao mudar de persona, preservando seu histórico.
- **Fixação de Chats:** Possibilidade de fixar conversas importantes no topo da barra lateral.

### 3. Organização e Limpeza
- **Exclusão Unitária:** Exclui uma conversa individualmente.
- **Excluir em Lote (Batch Delete):** Interface de seleção múltipla para apagar várias conversas de uma vez de forma rápida.

### 4. Refinamento de Perfil (Deep Dive)
- A IA gera perguntas dinâmicas baseadas nos seus gastos reais para "conhecer" seu perfil de investidor e seus objetivos, salvando essas informações no seu perfil de usuário no Supabase.

---

## 🔒 Segurança e Privacidade
- **Isolamento por Usuário:** Cada conversa é estritamente vinculada ao `user_id` do Supabase.
- **Filtros de Segurança:** Configurações de `HARM_BLOCK_THRESHOLD` ajustadas para garantir respostas seguras e profissionais.
- **Internal Transfers:** A IA é instruída a ignorar transferências internas entre suas próprias contas (ex: Nubank -> PicPay) para não inflar artificialmente as receitas e despesas.
