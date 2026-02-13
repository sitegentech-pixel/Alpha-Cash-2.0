// analyze.js - Análise financeira com Gemini
import { readFileSync } from 'fs';

const token = readFileSync('.token', 'utf8').trim();

console.log('🤖 Analisando gastos com Gemini AI...\n');

const response = await fetch('http://localhost:3000/analyze', {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({
        start_date: '2025-03-01',
        end_date: '2025-03-31'
    })
});

const result = await response.json();

if (result.success) {
    console.log('✅ Análise Completa!\n');

    console.log('📊 Gastos por Categoria:');
    Object.entries(result.analysis.gastos_por_categoria || {}).forEach(([cat, val]) => {
        console.log(`  - ${cat}: R$ ${val}`);
    });

    console.log('\n💸 Desperdícios Identificados:');
    (result.analysis.desperdícios || []).forEach(d => console.log(`  - ${d}`));

    console.log('\n💡 Insights:');
    (result.analysis.insights || []).forEach(i => console.log(`  - ${i}`));

    console.log(`\n📈 Nota Geral: ${result.analysis.nota_geral}/10\n`);
} else {
    console.error('\n❌ ERRO:', result);
}
