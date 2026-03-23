/**
 * Utilitário de extração de texto de PDFs usando pdfjs-dist diretamente.
 *
 * Substitui o pdf-parse v2 que usa worker_threads com caminhos dinâmicos —
 * o que faz o tracer estático do Next.js (NFT) não incluir o worker no
 * bundle do Vercel, causando falha silenciosa na extração em produção.
 *
 * Aqui usamos pdfjs-dist (serverExternalPackages) com o caminho do worker
 * resolvido via createRequire, garantindo que funcione local e no Vercel.
 */
import * as pdfjsLib from 'pdfjs-dist';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';

// Resolve e configura o worker UMA vez ao carregar o módulo.
// createRequire(import.meta.url) cria um require relativo a este arquivo,
// que resolve corretamente no node_modules mesmo após o build.
const _req = createRequire(import.meta.url);
try {
    const workerPath = _req.resolve('pdfjs-dist/build/pdf.worker.mjs');
    (pdfjsLib.GlobalWorkerOptions as any).workerSrc = pathToFileURL(workerPath).href;
} catch {
    // fallback: legacy build
    try {
        const workerPath = _req.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
        (pdfjsLib.GlobalWorkerOptions as any).workerSrc = pathToFileURL(workerPath).href;
    } catch {
        /* Worker não encontrado — getDocument lançará erro descritivo */
    }
}

/**
 * Extrai o texto de um PDF em memória (Buffer).
 * Retorna string com quebras de linha preservadas (idêntico ao pdf-parse).
 */
export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
    const uint8Array = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);

    const loadingTask = (pdfjsLib as any).getDocument({
        data: uint8Array,
        useWorkerFetch: false,
        isEvalSupported: false,
        disableFontFace: true,
    });

    const doc = await loadingTask.promise;
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
        const page = await doc.getPage(pageNum);
        const textContent = await page.getTextContent();

        // hasEOL = true indica quebra de linha após o item (mesmo comportamento do pdf-parse)
        const pageText = (textContent.items as any[])
            .filter((item) => 'str' in item)
            .map((item) => item.str + (item.hasEOL ? '\n' : ''))
            .join('');

        pageTexts.push(pageText);
        page.cleanup();
    }

    await doc.destroy();
    return pageTexts.join('\n');
}
