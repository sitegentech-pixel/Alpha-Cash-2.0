
const fs = require('fs');
const pdf = require('pdf-parse');

async function run() {
    try {
        const filePath = process.argv[2] || 'PDF/sample.pdf';
        if (!fs.existsSync(filePath)) {
            console.log(`Uso: node analyze_pdf.cjs <caminho_do_pdf>`);
            console.log(`Arquivo não encontrado: ${filePath}`);
            return;
        }
        const dataBuffer = fs.readFileSync(filePath);
        const data = await pdf(dataBuffer);
        console.log('Total de páginas:', data.numpages);
        console.log('--- INICIO DO TEXTO ---');
        console.log(data.text.substring(0, 5000));
        console.log('--- FIM DO TEXTO ---');
    } catch (error) {
        console.error('Erro:', error);
    }
}

run();
