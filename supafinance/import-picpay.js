// import-picpay.js - Importação completa de PDF do PicPay
import { readFileSync } from 'fs';

const PDF_PATH = '../PDF/report_96785921_05022026203221.pdf';
const SERVER_URL = 'http://localhost:3000';

console.log('🚀 Iniciando importação do PicPay PDF\n');

// ==================================================
// PASSO 1: FAZER UPLOAD E OBTER PREVIEW
// ==================================================
console.log('📤 PASSO 1: Uploading PDF e obtendo preview...\n');

const FormData = (await import('form-data')).default;
const form = new FormData();
form.append('file', readFileSync(PDF_PATH), {
    filename: 'report_96785921_05022026203221.pdf',
    contentType: 'application/pdf'
});

const uploadResponse = await fetch(`${SERVER_URL}/import`, {
    method: 'POST',
    body: form,
    headers: form.getHeaders()
});

const uploadResult = await uploadResponse.json();

if (!uploadResult.success) {
    console.error('❌ Erro no upload:', uploadResult);
    process.exit(1);
}

console.log(`✅ Upload bem-sucedido!`);
console.log(`📊 Total de transações encontradas: ${uploadResult.total}\n`);

// Mostrar preview das primeiras 3 transações
console.log('📋 Preview das Transações:\n');
uploadResult.preview.slice(0, 3).forEach((t, i) => {
    console.log(`${i + 1}. ${t.date} | ${t.description}`);
    console.log(`   Valor: R$ ${t.amount.toFixed(2)} | Tipo: ${t.type}`);
    console.log('');
});

// ==================================================
// PASSO 2: PERGUNTAR CONFIRMAÇÃO
// ==================================================
console.log('━'.repeat(60));
console.log('💾 PASSO 2: Confirmar e salvar no Supabase\n');

// Ler token do arquivo .token
const token = readFileSync('.token', 'utf8').trim();

console.log('🔐 Token carregado');
console.log(`📝 Preparando ${uploadResult.total} transações para salvar...\n`);

// ==================================================
// PASSO 3: SALVAR NO SUPABASE
// ==================================================
const saveResponse = await fetch(`${SERVER_URL}/transactions/confirm`, {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({
        account_name: 'PicPay',
        transactions: uploadResult.preview
    })
});

const saveResult = await saveResponse.json();

if (!saveResult.success) {
    console.error('❌ Erro ao salvar:', saveResult);
    process.exit(1);
}

// ==================================================
// RESULTADO FINAL
// ==================================================
console.log('━'.repeat(60));
console.log('\n🎉 IMPORTAÇÃO CONCLUÍDA COM SUCESSO!\n');
console.log(`✅ Conta: ${saveResult.account}`);
console.log(`✅ Transações salvas: ${saveResult.saved}/${saveResult.total}`);
console.log(`✅ Novas transações: ${saveResult.new}`);
console.log(`✅ Duplicadas (ignoradas): ${saveResult.duplicates}`);

console.log('\n📊 Resumo das Transações:');
const credits = uploadResult.preview.filter(t => t.type === 'CREDIT');
const debits = uploadResult.preview.filter(t => t.type === 'DEBIT');
const totalCredits = credits.reduce((sum, t) => sum + t.amount, 0);
const totalDebits = debits.reduce((sum, t) => sum + t.amount, 0);

console.log(`  💰 Créditos: ${credits.length} transações = R$ ${totalCredits.toFixed(2)}`);
console.log(`  💸 Débitos: ${debits.length} transações = R$ ${totalDebits.toFixed(2)}`);
console.log(`  📈 Saldo: R$ ${(totalCredits - totalDebits).toFixed(2)}`);

console.log('\n✨ Pronto! Suas transações do PicPay estão no Supabase.\n');
