import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse v2 uses worker_threads dynamically — keep it as native require
  serverExternalPackages: ['pdf-parse', 'pdfjs-dist'],
  // pdfjs-dist spawns a worker_threads worker from its build directory.
  // The static tracer (NFT) misses it because it's loaded dynamically.
  // Force-include the worker so Vercel deploys it alongside the Lambda.
  outputFileTracingIncludes: {
    '/api/import': [
      './node_modules/pdfjs-dist/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
    ],
    '/api/import/preview': [
      './node_modules/pdfjs-dist/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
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
