import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

/**
 * Formata valores monetários para o padrão brasileiro (BRL)
 * @param value Valor numérico (pode ser float ou integer/centavos)
 * @param isCents Se true, divide o valor por 100 antes de formatar
 */
export function formatCurrency(value: number, isCents: boolean = false): string {
    // Garantir que trabalhamos com números
    let numericValue = Number(value) || 0;

    // De acordo com solicitação do usuário: se o valor vier como centavos (integer),
    // ou se o flag isCents for passado, dividimos por 100.
    // Se o valor for muito grande (ex: > 1000) e for um inteiro, 
    // existe alta probabilidade de ser centavos em alguns sistemas.
    // Para Alpha Cash, seguiremos o comando do usuário:
    const amount = isCents ? numericValue / 100 : numericValue;

    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(amount);
}
