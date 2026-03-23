import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse kept external (não usado mais para extração, mas mantido por segurança)
  // pdfjs-dist NÃO pode ser external: é ESM e serverExternalPackages usa require()
  serverExternalPackages: ['pdf-parse'],
  // O worker do pdfjs-dist é carregado via process.cwd() em runtime (pdf-extract.ts).
  // O tracer estático (NFT) não detecta esse acesso — força inclusão no bundle do Vercel.
  // Incluímos o worker e dependências diretas que ele pode precisar.
  outputFileTracingIncludes: {
    '/api/import': [
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',
      './node_modules/pdfjs-dist/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
    ],
    '/api/import/preview': [
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',
      './node_modules/pdfjs-dist/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
    ],
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
