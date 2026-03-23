import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse kept external (não usado mais para extração, mas mantido por segurança)
  // pdfjs-dist NÃO pode ser external: é ESM e serverExternalPackages usa require()
  serverExternalPackages: ['pdf-parse'],
  // O worker do pdfjs-dist é carregado dinamicamente (worker_threads) em runtime.
  // O tracer estático (NFT) não detecta isso — força a inclusão no bundle do Vercel.
  outputFileTracingIncludes: {
    '/api/import': [
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/build/pdf.worker.mjs',
    ],
    '/api/import/preview': [
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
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
