import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const config: NextConfig = {
  // Site estático: o painel e o catálogo falam com o Supabase direto do navegador.
  output: "export",
  images: { unoptimized: true },
  // Arquivos *.dev.tsx só existem em desenvolvimento (estúdio que gera as imagens estáticas).
  pageExtensions: isDev ? ["dev.tsx", "tsx", "ts"] : ["tsx", "ts"],
  devIndicators: false,
};

export default config;
