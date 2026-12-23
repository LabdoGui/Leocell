import { accessories, phones, type Accessory, type Art, type Kind, type Phone, type Tier } from "./catalog";
import { site } from "./site";

/** Linhas como estão no banco (supabase/migrations). */
export type VariantRow = {
  sku: string;
  gb: number | null;
  price: number;
  stock: number;
  offer_price: number | null;
  offer_until: string | null;
  active: boolean;
};
export type Product = {
  id: string;
  kind: "phone" | "accessory";
  brand: string;
  name: string;
  note: string;
  art: string | null;
  glyph: string | null;
  sub: string;
  tier: Tier | null;
  inches: number | null;
  mp: number | null;
  mah: number | null;
  net: "4G" | "5G" | null;
  used: boolean;
  folds: boolean;
  warranty_days: number | null;
  position: number;
  variants: VariantRow[];
};
export type Settings = {
  installments: number;
  /** juros ao mês em %: 0 = sem juros, null = não informado */
  interest: number | null;
  warranty_new: number | null;
  warranty_used: number | null;
  warranty_accessory: number | null;
  demo: boolean;
};

const row = (sku: string, gb: number | null, price: number, stock: number): VariantRow => ({ sku, gb, price, stock, offer_price: null, offer_until: null, active: true });

/** o catálogo inicial de catalog.ts no formato do banco */
export const starting: Product[] = [
  ...phones.map((p) => ({
    id: p.slug,
    kind: "phone" as const,
    brand: p.brand,
    name: p.name,
    note: "",
    art: null,
    glyph: p.glyph,
    sub: p.sub,
    tier: p.tier,
    inches: p.inches,
    mp: p.mp,
    mah: p.mah,
    net: p.net,
    used: p.used,
    folds: p.folds,
    variants: p.variants.map((v) => row(v.sku, v.gb, v.price, v.stock)),
  })),
  ...accessories.map((a) => ({
    id: a.slug,
    kind: "accessory" as const,
    brand: a.kind,
    name: a.name,
    note: a.note,
    art: a.art,
    glyph: null,
    sub: "",
    tier: null,
    inches: null,
    mp: null,
    mah: null,
    net: null,
    used: false,
    folds: false,
    variants: [row(a.slug, null, a.price, a.stock)],
  })),
].map((p, i) => ({ ...p, warranty_days: null, position: (i + 1) * 10 }));

export const startingSettings: Settings = {
  installments: site.credit.max,
  interest: site.credit.rate,
  warranty_new: null,
  warranty_used: null,
  warranty_accessory: null,
  demo: true,
};

/** data de hoje na loja, AAAA-MM-DD */
export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
export const dateBr = (iso: string) => iso.split("-").reverse().join("/");
export const onOffer = (v: VariantRow) => v.offer_price !== null && (!v.offer_until || v.offer_until >= today());

/** preço que vale hoje; `was` só existe durante a oferta */
const priced = (v: VariantRow) => (onOffer(v) ? { price: v.offer_price!, was: v.price, until: v.offer_until } : { price: v.price });

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** 90 dias, 6 meses, 1 ano */
export const span = (days: number) =>
  days % 365 === 0 ? plural(days / 365, "ano", "anos") : days % 30 === 0 && days >= 180 ? plural(days / 30, "mês", "meses") : plural(days, "dia", "dias");

/** garantia do produto em dias: a dele ou o prazo padrão da loja */
export const covered = (p: Pick<Product, "warranty_days" | "kind" | "used">, s: Settings) =>
  p.warranty_days ?? (p.kind === "accessory" ? s.warranty_accessory : p.used ? s.warranty_used : s.warranty_new) ?? 0;

/** separa as linhas do banco no que o catálogo mostra, só com o que está à venda */
export function shown(products: Product[], settings: Settings) {
  const on = products.map((p) => ({ ...p, variants: p.variants.filter((v) => v.active).sort((a, b) => (a.gb ?? 0) - (b.gb ?? 0)) }));
  const list = on.filter((p) => p.variants.length).sort((a, b) => a.position - b.position);
  return {
    phones: list
      .filter((p) => p.kind === "phone")
      .map(
        (p): Phone => ({
          slug: p.id,
          brand: p.brand,
          name: p.name,
          glyph: p.glyph!,
          sub: p.sub,
          tier: p.tier!,
          inches: p.inches!,
          mp: p.mp!,
          mah: p.mah,
          net: p.net!,
          used: p.used,
          folds: p.folds,
          warranty: covered(p, settings),
          variants: p.variants.map((v) => ({ sku: v.sku, gb: v.gb!, stock: v.stock, ...priced(v) })),
        }),
      ),
    accessories: list
      .filter((p) => p.kind === "accessory")
      .map((p): Accessory => {
        const v = p.variants[0];
        return { slug: p.id, kind: p.brand as Kind, name: p.name, note: p.note, art: p.art as Art, warranty: covered(p, settings), stock: v.stock, ...priced(v) };
      }),
  };
}
