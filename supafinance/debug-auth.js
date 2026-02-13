// debug-auth.js - Verificar autenticação
import { readFileSync } from 'fs';

const token = readFileSync('.token', 'utf8').trim();

const response = await fetch('http://localhost:3000/transactions/confirm', {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({
        account_name: 'Nubank',
        transactions: []  // Vazio para testar apenas autenticação
    })
});

const result = await response.json();
console.log('Status:', response.status);
console.log('Resultado:', JSON.stringify(result, null, 2));
