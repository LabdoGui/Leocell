import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Na Cloudflare Pages, CF_PAGES_URL é o endereço de cada envio (https://<código>.<projeto>.pages.dev).
// O site usa o fixo, sem o código; com domínio próprio, vale o de src/lib/site.ts.
const pages = process.env.CF_PAGES_URL?.replace(/^https:\/\/[^.]+\.(?=[^.]+\.pages\.dev$)/, "https://");

const config: NextConfig = {
  env: { NEXT_PUBLIC_SITE_URL: pages ?? "" },
  // Site estático: o painel e o catálogo falam com o Supabase direto do navegador.
  output: "export",
  images: { unoptimized: true },
  // Arquivos *.dev.tsx só existem em desenvolvimento (estúdio que gera as imagens estáticas).
  pageExtensions: isDev ? ["dev.tsx", "tsx", "ts"] : ["tsx", "ts"],
  devIndicators: false,
};

export default config;
