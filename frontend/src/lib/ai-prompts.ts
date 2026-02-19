export const QUICK_PROMPTS = {
    anomalies: {
        icon: '🔍',
        label: 'Detectar Anomalias',
        prompt: 'Identifique transações anormais ou suspeitas nos meus dados financeiros. Liste valores muito acima ou abaixo da média e explique por que são incomuns.'
    },
    strategies: {
        icon: '💡',
        label: 'Estratégias de Economia',
        prompt: 'Analise meus gastos e sugira 3-5 estratégias concretas e acionáveis para economizar dinheiro. Seja específico nos valores e categorias.'
    },
    summary: {
        icon: '📋',
        label: 'Resumo Completo',
        prompt: 'Faça um resumo completo da minha situação financeira atual. Inclua: saldo, principais categorias de gastos, tendências, e uma avaliação geral da minha saúde financeira.'
    },
    trends: {
        icon: '📈',
        label: 'Análise de Tendências',
        prompt: 'Analise as tendências dos meus gastos ao longo do tempo. Meus gastos estão aumentando ou diminuindo? Em quais categorias? O que isso significa?'
    },
    comparison: {
        icon: '⚖️',
        label: 'Comparar Períodos',
        prompt: 'Compare minha situação financeira atual com o mês/ano anterior. Onde melhorei? Onde piorei? Quais são as mudanças mais significativas?'
    },
    budget: {
        icon: '🎯',
        label: 'Sugerir Orçamento',
        prompt: 'Com base nos meus dados históricos, sugira um orçamento mensal realista e balanceado. Inclua valores para cada categoria principal.'
    },
    goals: {
        icon: '🏆',
        label: 'Metas Financeiras',
        prompt: 'Sugira metas financeiras realistas para os próximos 3, 6 e 12 meses. Considere minha capacidade de poupança atual.'
    },
    categories: {
        icon: '📊',
        label: 'Análise por Categoria',
        prompt: 'Analise detalhadamente meus gastos por categoria. Quais categorias consomem mais recursos? Onde há oportunidades de otimização?'
    }
} as const;

export type QuickPromptKey = keyof typeof QUICK_PROMPTS;
