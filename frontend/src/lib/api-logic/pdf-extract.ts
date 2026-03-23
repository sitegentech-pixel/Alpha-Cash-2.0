/**
 * Extração de texto de PDFs via pdfjs-dist para ambientes serverless (Vercel).
 *
 * Problemas resolvidos:
 * 1. pdfjs-dist usa DOMMatrix (API de browser) — polyfill aplicado antes do import.
 * 2. pdfjs-dist é ESM e não pode estar em serverExternalPackages (usa require()).
 *    → Usamos dynamic import para evitar avaliação em build-time.
 * 3. Worker path resolvido via createRequire, que percorre node_modules normalmente.
 */

import { createRequire } from 'module';
import { pathToFileURL } from 'url';

// ─── Polyfill DOMMatrix ───────────────────────────────────────────────────────
// pdfjs-dist usa DOMMatrix internamente. Node.js não tem essa API.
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
// Dynamic import evita avaliação em build-time (Next.js page data collection).
// Isso garante que o polyfill acima já rodou antes do pdfjs ser carregado.
let _pdfjs: any = null;

async function getPDFJS() {
    if (_pdfjs) return _pdfjs;

    // Usa a build legacy — mais compatível com Node.js
    _pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs' as any);

    // Resolve o worker via createRequire, que percorre node_modules corretamente
    // mesmo quando o código está em .next/server/chunks/ (Vercel)
    const _req = createRequire(import.meta.url);
    try {
        const wp = _req.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
        _pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(wp).href;
    } catch {
        try {
            const wp = _req.resolve('pdfjs-dist/build/pdf.worker.mjs');
            _pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(wp).href;
        } catch {
            console.warn('[pdf-extract] Worker do pdfjs-dist não encontrado — extração pode falhar.');
        }
    }

    return _pdfjs;
}

// ─── Extração de texto ────────────────────────────────────────────────────────

/**
 * Extrai o texto de um PDF em memória (Buffer).
 * Preserva quebras de linha via item.hasEOL (mesmo comportamento do pdf-parse v1).
 */
export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
    const pdfjsLib = await getPDFJS();

    const uint8Array = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);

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
