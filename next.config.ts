import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const config: NextConfig = {
  // O site é estático até a Fase 3. O banco de dados e o painel (Fase 4) trocam este modo.
  output: "export",
  images: { unoptimized: true },
  // Arquivos *.dev.tsx só existem em desenvolvimento (estúdio que gera as imagens estáticas).
  pageExtensions: isDev ? ["dev.tsx", "tsx", "ts"] : ["tsx", "ts"],
  devIndicators: false,
};

export default config;
