import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdfjs-dist DEVE ser external para que o worker interno (pdf.worker.mjs)
  // seja encontrado pelo caminho relativo correto em node_modules.
  // Se o bundler empacotar pdf.mjs em .next/server/chunks/, o import relativo
  // de ./pdf.worker.mjs quebra (o arquivo não existe no diretório de chunks).
  // Em Next.js 16+, serverExternalPackages funciona com ESM via dynamic import().
  serverExternalPackages: ['pdf-parse', 'pdfjs-dist'],
  // O worker do pdfjs é carregado dinamicamente (import relativo dentro de pdf.mjs).
  // O file tracer do Vercel (NFT) pode não detectar esse acesso — força inclusão.
  outputFileTracingIncludes: {
    '/api/import': [
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/legacy/build/pdf.mjs',
      './node_modules/pdfjs-dist/build/pdf.worker.mjs',
    ],
    '/api/import/preview': [
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/legacy/build/pdf.mjs',
      './node_modules/pdfjs-dist/build/pdf.worker.mjs',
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
