import React from 'react';
import { MessageSquare, GraduationCap, BarChart3, Smile, Compass, LineChart, ShieldCheck, Zap, Brain } from 'lucide-react';

export interface Personality {
   id: string;
   name: string;
   icon: React.ReactNode;
   color: string;
   description: string;
   greeting: string;
}

export const AI_PERSONALITIES: Record<string, Personality> = {
   pure: {
      id: 'pure',
      name: 'Chat Puro',
      icon: <MessageSquare size={20} />,
      color: '#94a3b8',
      description: 'Conversa neutra e adaptativa, respondendo de forma direta',
      greeting: 'Olá! Como posso ajudar?'
   },
   professor: {
      id: 'professor',
      name: 'Professor',
      icon: <GraduationCap size={20} />,
      color: '#3b82f6',
      description: 'Explica conceitos complexos de forma didática e acessível',
      greeting: 'Olá! Sou seu Professor de Finanças. Vou te ajudar a entender melhor seus números e ensinar conceitos importantes de forma clara. O que você gostaria de aprender hoje?'
   },
   specialist: {
      id: 'specialist',
      name: 'Especialista em Investimentos',
      icon: <BarChart3 size={20} />,
      color: '#10b981',
      description: 'Foco em análises técnicas e estratégias de investimento',
      greeting: 'Olá! Sou Especialista em Investimentos. Vou analisar seus dados com profundidade e fornecer estratégias fundamentadas para otimizar suas finanças. Qual análise você precisa?'
   },
   friend: {
      id: 'friend',
      name: 'Amigo',
      icon: <Smile size={20} />,
      color: '#f59e0b',
      description: 'Conversa informal e motivadora sobre finanças',
      greeting: 'E aí! Tudo bem? Sou seu amigo que tá aqui pra te ajudar com as finanças de um jeito leve e sem pressão. Conta aí, o que tá rolando?'
   },
   advisor: {
      id: 'advisor',
      name: 'Conselheiro',
      icon: <Compass size={20} />,
      color: '#8b5cf6',
      description: 'Orientações sábias e holísticas sobre bem-estar financeiro',
      greeting: 'Olá! Sou seu Conselheiro Financeiro. Estou aqui para te ajudar a entender não apenas os números, mas o que eles significam para sua vida. Vamos conversar?'
   },
   analyst: {
      id: 'analyst',
      name: 'Analista de Dados',
      icon: <LineChart size={20} />,
      color: '#ef4444',
      description: 'Análise profunda com gráficos, padrões e tendências',
      greeting: 'Olá! Sou o Analista de Dados. Vou mergulhar fundo nos seus números, identificar padrões e te mostrar insights que você não viu antes. Pronto para análise?'
   },
   auditor: {
      id: 'auditor',
      name: 'Auditor Fiscal',
      icon: <ShieldCheck size={20} />,
      color: '#6366f1',
      description: 'Foco estrito em conformidade, identificação de riscos e otimização tributária detalhada.',
      greeting: 'Olá! Sou o Auditor Fiscal. Estou aqui para garantir que suas finanças estejam em conformidade e otimizadas. Vamos revisar seus registros?'
   },
   coach: {
      id: 'coach',
      name: 'Treinador Financeiro',
      icon: <Zap size={20} />,
      color: '#f97316',
      description: 'Te desafia a bater metas, criar hábitos e economizar mais a cada semana.',
      greeting: 'E aí! Sou seu Treinador Financeiro. Pronto para um desafio que vai mudar seus hábitos? Bora!'
   },
   therapist: {
      id: 'therapist',
      name: 'Psicólogo Financeiro',
      icon: <Brain size={20} />,
      color: '#06b6d4',
      description: 'Entende a relação emocional com o dinheiro e explora os gatilhos por trás dos seus gastos.',
      greeting: 'Olá! Sou o Psicólogo Financeiro. Estou aqui para entender a relação com o seu dinheiro. Como você está se sentindo financeiramente?'
   }
};
