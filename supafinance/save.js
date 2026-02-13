// Script Node.js para salvar transações
import { readFileSync } from 'fs';
import 'dotenv/config';

const API_URL = 'http://localhost:3000';
const CSV_FILE = 'NU_394878659_01MAR2025_31MAR2025.csv';

console.log('1. Obtendo token...');
const token = readFileSync('.token', 'utf8').trim();

console.log('2. Importando CSV...');
const FormData = (await import('form-data')).default;
const form = new FormData();
form.append('file', readFileSync(CSV_FILE), CSV_FILE);

const importResponse = await fetch(`${API_URL}/import`, {
    method: 'POST',
    body: form,
    headers: form.getHeaders()
});

const preview = await importResponse.json();
console.log(`✅ ${preview.total} transações encontradas`);

console.log('3. Salvando no Supabase...');
const saveResponse = await fetch(`${API_URL}/transactions/confirm`, {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({
        account_name: 'Nubank',
        transactions: preview.preview
    })
});

const result = await saveResponse.json();

if (result.success) {
    console.log('\n✅ SUCESSO!');
    console.log(`Conta: ${result.account}`);
    console.log(`Inseridas: ${result.inserted} de ${result.total}`);
} else {
    console.error('\n❌ ERRO:', result);
}
