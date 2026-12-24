/** Dados da loja, informados pela LeoCell. */
export const site = {
  name: "LeoCell Telecom",
  /** só dígitos, com DDI e DDD */
  whatsapp: "554936222893",
  phone: "+55 49 3622-2893",
  address: "Rua Almirante Tamandaré, 646-768, São Miguel do Oeste, SC, 89900-000",
  hours: "Todos os dias, das 8h às 17h30",
  instagram: "leocellcelulares",
  /** parcelamento da primeira carga; rate é o juro ao mês em %: 0 = sem juros. Depois, vale o do painel. */
  credit: { max: 21, rate: 0 as number | null },
  /**
   * Endereço público do site: é ele que os QR Codes abrem e que leva a imagem ao link compartilhado.
   * Se mudar (domínio próprio, por exemplo), troque aqui antes de imprimir etiquetas novas.
   */
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://leocell.leocelltelecom.workers.dev",
  /** true quando a loja tiver conferido preços e estoque: libera o site para o Google */
  open: false,
  /**
   * Banco de dados (Supabase). A chave "publishable" é feita para ficar à vista: quem protege
   * os dados são as regras de acesso em supabase/migrations. A chave secreta nunca entra aqui.
   * Com NEXT_PUBLIC_SUPABASE_URL vazia, o site roda em demonstração: catálogo inicial e
   * mudanças só neste navegador.
   */
  db: {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://wjtcndyvpqhzvxsoxkkq.supabase.co",
    key: process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "sb_publishable_DBffqhkxT-c6zJNTp5MFrA_RSUFqvK6",
  },
};

/** foto enviada pelo painel (balde público "fotos") */
export const photoUrl = (path: string) => `${site.db.url}/storage/v1/object/public/fotos/${path}`;

export const links = {
  maps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.address)}`,
  instagram: `https://www.instagram.com/${site.instagram}/`,
  phone: `tel:+${site.whatsapp}`,
};

export const whatsappUrl = (text: string) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
