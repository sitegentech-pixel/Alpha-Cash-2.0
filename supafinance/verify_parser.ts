
import { parseNubankCSV } from './src/parse-nubank';

const testCSV = `Data,Valor,Identificador,Descrição
01/04/2025,100.00,123,Transferência Recebida - Valid User
02/04/2025,-50.00,124,Transferência Enviada
03/04/2025,200.00,125,Valor adicionado na conta por cartão de crédito - Pix no Crédito
04/04/2025,1000.00,126,Transferência recebida pelo Pix - Another User
05/04/2025,50.00,127,Resgate RDB
`;

console.log("📝 Running Parser Verification...");

const results = parseNubankCSV(testCSV);

const passed = results.every(t => {
    if (t.description.includes('Transferência Recebida')) return t.type === 'CREDIT';
    if (t.description.includes('Transferência Enviada')) return t.type === 'DEBIT';
    if (t.description.includes('Valor adicionado')) return t.type === 'ADJUSTMENT'; // Target behavior
    if (t.description.includes('Transferência recebida pelo Pix')) return t.type === 'CREDIT';
    if (t.description.includes('Resgate')) return t.type === 'ADJUSTMENT';
    return false;
});

if (passed) {
    console.log("✅ ALL TESTS PASSED!");
} else {
    console.error("❌ TESTS FAILED");
    console.table(results);
}
