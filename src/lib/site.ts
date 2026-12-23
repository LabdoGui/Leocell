/** Dados da loja, informados pela LeoCell. */
export const site = {
  name: "LeoCell Telecom",
  /** só dígitos, com DDI e DDD */
  whatsapp: "554936222893",
  phone: "+55 49 3622-2893",
  address: "Rua Almirante Tamandaré, 646-768, São Miguel do Oeste, SC, 89900-000",
  hours: "Todos os dias, das 8h às 17h30",
  instagram: "leocellcelulares",
  /** parcelamento da loja; rate é o juro ao mês em %: 0 = sem juros, null = não informado */
  credit: { max: 21, rate: 0 as number | null },
  /** endereço público do site, ex.: "https://leocell.com.br". Os QR Codes passam a abrir a ficha do produto. */
  url: null as string | null,
  /** true enquanto preço é referência de mercado e estoque é fictício: o site avisa quem compra */
  demo: true,
};

export const links = {
  maps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.address)}`,
  instagram: `https://www.instagram.com/${site.instagram}/`,
  phone: `tel:+${site.whatsapp}`,
};

export const whatsappUrl = (text: string) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
