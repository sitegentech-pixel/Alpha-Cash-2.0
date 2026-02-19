
import { parsePicPayPDF, generateExternalId, inferCategory, parseAmount } from '../parse-picpay';
import fs from 'fs';
import path from 'path';

async function runTests() {
    console.log('Running PicPay Parser Tests...\n');
    let passed = 0;
    let failed = 0;

    function assert(condition: boolean, msg: string) {
        if (condition) {
            console.log(`✅ PASS: ${msg}`);
            passed++;
        } else {
            console.error(`❌ FAIL: ${msg}`);
            failed++;
        }
    }

    // --- Test 1: Deduplication (External ID) ---
    const tx1 = { date: '2025-01-01', time: '10:00:00', amount: -20, description: 'Pix Enviado' };
    const id1 = generateExternalId(tx1);
    assert(id1.startsWith('picpay_'), 'External ID format check');
    assert(id1 === generateExternalId({ ...tx1 }), 'External ID should be deterministic');

    const tx2 = { ...tx1, description: 'Other Desc' };
    assert(id1 !== generateExternalId(tx2), 'External ID should change with description');

    // --- Test 2: Categorization ---
    assert(inferCategory('Pix Enviado para Joao') === 'Transferência', 'Category: Pix Enviado');
    assert(inferCategory('Pagamento de boleto') === 'Pagamento', 'Category: Boleto');
    assert(inferCategory('Rendimento de saldo de carteira') === 'Investimento', 'Category: Investimento');
    assert(inferCategory('Compra padaria') === 'Outros', 'Category: Outros');

    // --- Test 3: Amount Parsing ---
    const moneyTests = [
        { input: '- R$ 10,00', expected: -10 },
        { input: 'R$ 1.234,56', expected: 1234.56 },
        { input: '- R$ 0,50', expected: -0.50 }
    ];

    moneyTests.forEach(t => {
        const { amount } = parseAmount(t.input);
        assert(Math.abs(amount - t.expected) < 0.001, `Amount Parsing: ${t.input} -> ${amount}`);
    });

    // --- Test 4: Real PDF Parsing ---
    // Using the sample PDF I analyzed earlier
    const pdfPath = path.join(__dirname, '../../../PDF/extrato.pdf');
    if (fs.existsSync(pdfPath)) {
        try {
            const buffer = fs.readFileSync(pdfPath);
            const transactions = await parsePicPayPDF(buffer);
            console.log(`\nParsed ${transactions.length} transactions from PDF.`);

            assert(transactions.length > 0, `Should parse transactions (Found ${transactions.length})`);

            if (transactions.length > 0) {
                const t = transactions[0];
                console.log('Sample Transaction:', t);

                assert(!!t.external_id, 'Has external_id');
                assert(t.bank === 'picpay', 'Bank is picpay');
                assert(!!t.month, 'Has month');

                // Verify specific transaction from known content
                // 31/01/2025 - R$ 10,00 - Pix Enviado
                const knownTx = transactions.find(tx => tx.amount === -10 && tx.date === '2025-01-31');
                assert(!!knownTx, 'Found known transaction: -10.00 on 2025-01-31');
            }
        } catch (e) {
            console.error(e);
            assert(false, `Real PDF parsing failed: ${e}`);
        }
    } else {
        console.warn('⚠️ Real PDF not found, skipping Test 4');
    }

    console.log(`\nTests Completed: ${passed} Passed, ${failed} Failed`);
    if (failed > 0) process.exit(1);
}

runTests().catch(console.error);
