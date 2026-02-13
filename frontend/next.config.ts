import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Configurações topo-nível corretas
  typescript: {
    ignoreBuildErrors: true,
  },
  // eslint no topo foi depreciado em algumas versões do Next 15/16 em favor do CLI, 
  // mas vamos manter o básico que funciona sem gerar warnings de chave inválida.
};

export default nextConfig;
