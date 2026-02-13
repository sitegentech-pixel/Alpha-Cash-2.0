// import-picpay-completo.js - Importa PDF do PicPay em 2 passos
import { readFileSync, writeFileSync } from 'fs';
import { execSync } from 'child_process';

console.log('🚀 Importação de PDF do PicPay\n');

// ==================================================
// PASSO 1: Upload e Preview
// ==================================================
console.log('📤 PASSO 1: Fazendo upload do PDF...\n');

const uploadCmd = 'curl.exe -s -F "file=@../PDF/report_96785921_05022026203221.pdf" http://localhost:3000/import';
const uploadResult = execSync(uploadCmd, { encoding: 'utf8' });
const preview = JSON.parse(uploadResult);

if (!preview.success) {
    console.error('❌ Erro no upload:', preview);
    process.exit(1);
}

console.log(`✅ Upload bem-sucedido!`);
console.log(`📊 ${preview.total} transações encontradas\n`);

// Mostrar preview
console.log('📋 Preview das Transações:\n');
preview.preview.slice(0, 3).forEach((t, i) => {
    console.log(`${i + 1}. ${t.date} | ${t.description}`);
    console.log(`   R$ ${t.amount.toFixed(2)} | ${t.type}`);
    console.log('');
});

console.log('━'.repeat(60));

// ==================================================
// PASSO 2: Salvar no Supabase
// ==================================================
console.log('\n💾 PASSO 2: Salvando no Supabase...\n');

const token = readFileSync('.token', 'utf8').trim();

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

if (!result.success) {
    console.error('❌ Erro ao salvar:', result);
    process.exit(1);
}

// ==================================================
// RESULTADO
// ==================================================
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
console.log(`  📈 Saldo: R$ ${(totalCredits - totalDebits).toFixed(2)}`);

console.log('\n✨ Transações do PicPay importadas com sucesso!\n');
