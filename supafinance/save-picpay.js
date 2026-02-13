// save-picpay.js - Salvar preview do PicPay no Supabase
import { readFileSync } from 'fs';

const token = readFileSync('.token', 'utf8').trim();
const preview = JSON.parse(readFileSync('preview-picpay.json', 'utf8'));

console.log('💾 Salvando transações do PicPay no Supabase...\n');
console.log(`📊 Total: ${preview.total} transações\n`);

const response = await fetch('http://localhost:3000/transactions/confirm', {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({
        account_name: 'PicPay',
        transactions: preview.preview
    })
});

const result = await response.json();

if (result.success) {
    console.log('✅ SUCESSO!\n');
    console.log(`Conta: ${result.account}`);
    console.log(`Salvas: ${result.saved}/${result.total}`);
    console.log(`Novas: ${result.new}`);
    console.log(`Duplicadas: ${result.duplicates}\n`);

    // Resumo financeiro
    const credits = preview.preview.filter(t => t.type === 'CREDIT');
    const debits = preview.preview.filter(t => t.type === 'DEBIT');
    const totalCredits = credits.reduce((sum, t) => sum + t.amount, 0);
    const totalDebits = debits.reduce((sum, t) => sum + t.amount, 0);

    console.log('📊 Resumo Financeiro:');
    console.log(`  💰 Entradas: ${credits.length} × R$ ${totalCredits.toFixed(2)}`);
    console.log(`  💸 Saídas: ${debits.length} × R$ ${totalDebits.toFixed(2)}`);
    console.log(`  📈 Saldo: R$ ${(totalCredits - totalDebits).toFixed(2)}\n`);
} else {
    console.error('\n❌ ERRO:', result);
}
