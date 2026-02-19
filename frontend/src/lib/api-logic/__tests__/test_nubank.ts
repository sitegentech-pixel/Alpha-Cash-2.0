
import { parseNubankCSV } from '../parse-nubank';

const sampleCSV = `Data,Valor,Identificador,Descrição
01/02/2026,-10.00,123456,Uber *Uber *Trip
02/02/2026,50.00,654321,Transferência Recebida
`;

console.log('Testing Nubank CSV Parser...');
try {
    const transactions = parseNubankCSV(sampleCSV);
    console.log('Parsed Transactions:', JSON.stringify(transactions, null, 2));

    const t1 = transactions[0];
    if (t1.date !== '2026-02-01') console.error('FAIL: Date format incorrect', t1.date);
    if (t1.amount !== 10.00) console.error('FAIL: Amount incorrect', t1.amount);
    if (t1.type !== 'DEBIT') console.error('FAIL: Type incorrect', t1.type);
    if (!t1.external_id) console.error('FAIL: Missing external_id');

} catch (error) {
    console.error('Error parsing:', error);
}
