/**
 * Extração de texto de PDFs via pdfjs-dist para ambientes serverless (Vercel).
 *
 * pdfjs-dist está em serverExternalPackages (next.config.ts) — ou seja, NÃO é
 * empacotado pelo webpack/turbopack. Ele roda diretamente de node_modules,
 * o que garante que o worker interno (pdf.worker.mjs) é encontrado pelo caminho
 * relativo correto. Isso resolve o erro "Cannot find module pdf.worker.mjs"
 * que ocorria quando o bundler movia pdf.mjs para .next/server/chunks/.
 *
 * O polyfill de DOMMatrix é necessário porque pdfjs-dist usa essa API de browser
 * internamente e Node.js não a fornece.
 */

// ─── Polyfill DOMMatrix ───────────────────────────────────────────────────────
// Deve ser definido ANTES de importar pdfjs-dist.
if (typeof globalThis.DOMMatrix === 'undefined') {
    (globalThis as any).DOMMatrix = class DOMMatrix {
        a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
        m11 = 1; m12 = 0; m13 = 0; m14 = 0;
        m21 = 0; m22 = 1; m23 = 0; m24 = 0;
        m31 = 0; m32 = 0; m33 = 1; m34 = 0;
        m41 = 0; m42 = 0; m43 = 0; m44 = 1;
        is2D = true; isIdentity = true;
        constructor(_init?: any) {}
        multiply(_m?: any) { return new (globalThis as any).DOMMatrix(); }
        inverse() { return new (globalThis as any).DOMMatrix(); }
        translate(_x = 0, _y = 0, _z = 0) { return new (globalThis as any).DOMMatrix(); }
        scale(_s = 1, _sy = 1, _sz = 1) { return new (globalThis as any).DOMMatrix(); }
        rotate(_rx = 0, _ry = 0, _rz = 0) { return new (globalThis as any).DOMMatrix(); }
        transformPoint(p?: any) { return p ?? { x: 0, y: 0 }; }
        toFloat32Array() { return new Float32Array([1, 0, 0, 1, 0, 0]); }
        toFloat64Array() { return new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
    };
}

// ─── Singleton de pdfjs-dist ──────────────────────────────────────────────────
// pdfjs-dist é external (serverExternalPackages) → roda de node_modules.
// O worker interno é resolvido automaticamente pelo path relativo correto.
let _pdfjs: any = null;

async function getPDFJS() {
    if (_pdfjs) return _pdfjs;
    _pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs' as any);
    return _pdfjs;
}

// ─── Extração de texto ────────────────────────────────────────────────────────

/**
 * Extrai o texto de um PDF em memória (Buffer).
 * Preserva quebras de linha via item.hasEOL (mesmo comportamento do pdf-parse v1).
 */
export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
    const pdfjsLib = await getPDFJS();

    // new Uint8Array(buffer) copia os dados para um ArrayBuffer standalone.
    // buffer.buffer em Node.js pode ser o pool compartilhado — se o pdfjs transferir
    // esse ArrayBuffer para o Worker thread, o pool ficaria detached.
    const uint8Array = new Uint8Array(buffer);

    const loadingTask = pdfjsLib.getDocument({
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
