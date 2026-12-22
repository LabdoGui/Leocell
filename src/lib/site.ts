/**
 * Dados reais da loja. Enquanto um campo for null, o site mostra "a confirmar"
 * em vez de inventar informação comercial.
 */
export const site = {
  name: "LeoCell Telecom",
  /** Só dígitos, com DDI e DDD. Ex.: "5511999999999" */
  whatsapp: null as string | null,
  address: null as string | null,
  hours: null as string | null,
  instagram: null as string | null,
};

export function whatsappUrl(text: string) {
  return site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}` : null;
}
