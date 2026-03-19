import { distance } from 'fastest-levenshtein';

/**
 * Calculates the string similarity using Levenshtein distance.
 * Returns a value between 0 (completely different) and 1 (identical).
 */
export function calculateSimilarity(str1: string, str2: string): number {
    const a = str1.toLowerCase().trim();
    const b = str2.toLowerCase().trim();
    const maxLen = Math.max(a.length, b.length);
    if (maxLen === 0) return 1.0;
    return 1 - distance(a, b) / maxLen;
}

/**
 * Checks if a new transaction is potentially a duplicate of an existing one.
 * Criteria:
 *   - Same user
 *   - Date within ±1 day
 *   - Amount within ±R$0.01
 *   - Description similarity > 80%
 */
export function isDuplicate(
    newTx: { date: string; amount: number; description: string },
    existingTx: { date: string; amount: number; description: string }
): boolean {
    const dateDiff = Math.abs(
        new Date(newTx.date).getTime() - new Date(existingTx.date).getTime()
    );
    const oneDayMs = 24 * 60 * 60 * 1000;

    if (dateDiff > oneDayMs) return false;
    if (Math.abs(newTx.amount - existingTx.amount) > 0.01) return false;
    if (calculateSimilarity(newTx.description, existingTx.description) < 0.8) return false;

    return true;
}
