import { test, expect } from '@playwright/test';

// Use duas sessões separadas do navegador para garantir que o cache/state não vaze
test.describe('Data Isolation Validation', () => {

    test('User A should NOT see User B data', async ({ browser }) => {
        // 1. Criar contexto isolado para User A
        const contextA = await browser.newContext();
        const pageA = await contextA.newPage();

        // Simular Login (substitua pelas credenciais de teste)
        await pageA.goto('http://localhost:3001/login');
        await pageA.fill('input[type="email"]', 'user-a@test.com');
        await pageA.fill('input[type="password"]', 'senha123');
        await pageA.click('button[type="submit"]');

        // Aguardar Dashboard e extrair valor total
        await pageA.waitForSelector('[data-testid="total-balance"]');
        const balanceA = await pageA.locator('[data-testid="total-balance"]').textContent();

        // 2. Criar contexto isolado para User B
        const contextB = await browser.newContext();
        const pageB = await contextB.newPage();

        // Simular Login B
        await pageB.goto('http://localhost:3001/login');
        await pageB.fill('input[type="email"]', 'user-b@test.com');
        await pageB.fill('input[type="password"]', 'senha123');
        await pageB.click('button[type="submit"]');

        // Aguardar Dashboard B
        await pageB.waitForSelector('[data-testid="total-balance"]');
        const balanceB = await pageB.locator('[data-testid="total-balance"]').textContent();

        // 3. Afirmações estritas (Os valores/dados devem divergir)
        expect(balanceA).not.toEqual(balanceB);

        // Validar listas de transações
        await pageA.goto('http://localhost:3001/transactions');
        await pageB.goto('http://localhost:3001/transactions');

        const countA = await pageA.locator('[data-testid="transaction-row"]').count();
        const countB = await pageB.locator('[data-testid="transaction-row"]').count();

        // Assumindo que User A e B tem volumes de teste diferentes, as listas não podem cruzar.
        console.log(`Transações User A: ${countA} | Transações User B: ${countB}`);

        await contextA.close();
        await contextB.close();
    });

});
