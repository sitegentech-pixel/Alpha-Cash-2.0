
import { parsePicPayPDF } from '../parse-picpay';

console.log('Testing PicPay PDF Parser Import...');

try {
    // Generate a dummy PDF buffer (header only)
    const dummyPdf = Buffer.from('%PDF-1.4\n%EOF');

    const pdfParseLib = require('pdf-parse');
    console.log('Type of pdf-parse:', typeof pdfParseLib);
    console.log('Is function?', typeof pdfParseLib === 'function');
    console.log('Keys:', Object.keys(pdfParseLib));
    console.log('typeof .default:', typeof pdfParseLib.default);
    console.log('typeof .PDFParse:', typeof pdfParseLib.PDFParse);

    // Try to find the correct entry point
    let pdfParseFunc = pdfParseLib;
    if (typeof pdfParseFunc !== 'function' && typeof pdfParseLib.PDFParse === 'function') {
        console.log('Using .PDFParse function');
        pdfParseFunc = pdfParseLib.PDFParse;
    }

    console.log('Attempting to parse dummy PDF to check import logic...');
    // We call the library function directly here to test it, 
    // BUT parsePicPayPDF calls it internally.
    // So we need to mock or just see if we can patch parse-picpay.ts
    // For this test, let's just see if pdfParseFunc WORKS.

    try {
        await pdfParseFunc(dummyPdf);
    } catch (e: any) {
        console.log('Result of calling pdfParseFunc:', e.message);
    }

    parsePicPayPDF(dummyPdf).then((result) => {
        console.log('Result:', result);
    }).catch((err) => {
        // We expect a parsing error (invalid PDF structure), but NOT a module missing error
        console.log('Caught expected error from dummy PDF:', err.message);
        if (err.message.includes('pdf-parse is required') || err.message.includes('Cannot find module')) {
            console.error('FAIL: Import logic is broken.');
            process.exit(1);
        } else {
            console.log('PASS: Import logic seems correct (parsing failed as expected).');
        }
    });

} catch (error: any) {
    console.error('Unexpected error:', error);
    process.exit(1);
}
