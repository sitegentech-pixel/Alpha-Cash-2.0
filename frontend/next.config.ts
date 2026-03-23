import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse v2 uses worker_threads dynamically — keep it as native require
  serverExternalPackages: ['pdf-parse', 'pdfjs-dist'],
  // Force-include pdf-parse worker files that the static tracer misses.
  // pdf-parse v2 spawns worker_threads dynamically; without this the
  // Vercel Lambda deploys without the worker file and PDF extraction fails.
  outputFileTracingIncludes: {
    '/api/import': ['./node_modules/pdf-parse/dist/worker/**/*'],
    '/api/import/preview': ['./node_modules/pdf-parse/dist/worker/**/*'],
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
