import type { Accessory, Phone } from "./catalog";

/**
 * O que vem depois do # no catálogo. Os endereços antigos (só o produto) continuam valendo;
 * os novos acrescentam a variação ou o aparelho: iphone-15/iphone-15-128-preto, iphone-15/ap-00012.
 * `want` é o que o link pedia além do produto; quem abre a ficha avisa se não existe mais.
 */
export function locate(hash: string, phones: Phone[], accessories: Accessory[]): { phone?: Phone; accessory?: Accessory; want: string } {
  const [id, want = ""] = hash.toLowerCase().split("/");
  const phone = phones.find((p) => p.slug === id) ?? phones.find((p) => p.variants.some((v) => v.sku.toLowerCase() === id || v.units.some((u) => u.code.toLowerCase() === id)));
  if (phone) return { phone, want: want || (phone.slug === id ? "" : id) };
  const same = accessories.filter((a) => a.product === id);
  const accessory = accessories.find((a) => a.slug === hash.toLowerCase()) ?? accessories.find((a) => a.sku.toLowerCase() === id) ?? same.find((a) => a.stock > 0) ?? same[0];
  return { accessory, want: accessory && want && accessory.sku.toLowerCase() !== want ? want : "" };
}
