// save-simple.js - Salvar transações de forma simples
import { readFileSync, writeFileSync } from 'fs';

// 1. Ler token
const token = readFileSync('.token', 'utf8').trim();
console.log('✅ Token carregado');

// 2. Ler preview (curl já salvou em raw-preview.txt)
const rawText = readFileSync('raw-preview.txt', 'utf8');
const preview = JSON.parse(rawText);
console.log(`✅ ${preview.total} transações encontradas`);

// 3. Preparar payload
const payload = {
    account_name: 'Nubank',
    transactions: preview.preview
};

console.log('💾 Salvando no Supabase...');

// 4. Fazer POST
const response = await fetch('http://localhost:3000/transactions/confirm', {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
});

const result = await response.json();

if (result.success) {
    console.log('\n✅ SUCESSO!');
    console.log(`Conta: ${result.account}`);
    console.log(`Inseridas: ${result.inserted} de ${result.total}`);
} else {
    console.error('\n❌ ERRO:', result);
}
