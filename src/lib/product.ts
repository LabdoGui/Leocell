import { accessories, phones, storage, type Accessory, type Art, type Kind, type Phone, type Tier, type Variant } from "./catalog";
import { artOf, describe, type Attrs } from "./goods";
import { site } from "./site";
import type { Specs } from "./specs";

/** Linhas como estão no banco (supabase/migrations). */
export type VariantRow = {
  sku: string;
  gb: number | null;
  price: number;
  stock: number;
  offer_price: number | null;
  offer_until: string | null;
  active: boolean;
  /** os campos abaixo não existem na demonstração sem banco */
  ram?: number | null;
  color?: string | null;
  attrs?: Attrs;
  photos?: string[];
  /** há peças desta linha ainda sem cor, modelo ou aparelho identificado */
  pending?: boolean;
  ready?: boolean;
  variant_fits?: { model_id: string; phone_models?: { name: string } | null }[];
  units?: UnitRow[];
};
export const conditions = { "novo-lacrado": "Novo lacrado", "novo-aberto": "Novo aberto", vitrine: "Vitrine", seminovo: "Seminovo", recondicionado: "Recondicionado" } as const;
export type Condition = keyof typeof conditions;
/** um aparelho físico, como o cliente vê: sem IMEI, custo, fornecedor nem nota interna */
export type UnitRow = {
  code: string;
  condition: Condition;
  price: number | null;
  photos: string[];
  included: string;
  warranty_days: number | null;
  battery: number | null;
  battery_state: "nao-informado" | "nao-testado" | "medido" | "nao-se-aplica";
  battery_on: string | null;
  cycles: number | null;
  marks: Record<string, string>;
  checks: Record<string, string>;
  parts: string;
  repairs: string;
  note: string;
};
export type ModelRow = { id: string; brand: string; name: string; region: string; note: string; codes: string[]; capacities: number[]; colors: string[]; specs: Specs };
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
  model_id?: string | null;
  archived?: boolean;
  phone_models?: Omit<ModelRow, "id" | "brand"> | null;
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

export const configName = (v: Pick<VariantRow, "gb" | "ram" | "color">) => [v.gb && storage(v.gb), v.ram && `${v.ram} GB de RAM`, v.color].filter(Boolean).join(" · ");

/** linhas de um aparelho que o cliente escolhe: a linha só com a capacidade sai quando já há cor cadastrada e nada a identificar */
function configs(p: Product): Variant[] {
  return p.variants
    .filter((v) => v.color || v.pending || !p.variants.some((x) => x.color && x.gb === v.gb))
    .map((v) => {
      const base = priced(v);
      const units = [...(v.units ?? [])].sort((a, b) => (a.price ?? base.price) - (b.price ?? base.price) || a.code.localeCompare(b.code));
      return {
        sku: v.sku,
        gb: v.gb!,
        ram: v.ram ?? null,
        color: v.color ?? null,
        stock: v.stock,
        pending: !!v.pending,
        photos: v.photos ?? [],
        units,
        ...base,
        from: units.length ? (units[0].price ?? base.price) : base.price,
      };
    });
}

/** separa as linhas do banco no que o catálogo mostra, só com o que está à venda */
export function shown(products: Product[], settings: Settings) {
  const on = products.map((p) => ({
    ...p,
    variants: p.variants.filter((v) => v.active && v.ready !== false).sort((a, b) => (a.gb ?? 0) - (b.gb ?? 0) || (a.sku < b.sku ? -1 : 1)),
  }));
  const list = on.filter((p) => p.variants.length && !p.archived).sort((a, b) => a.position - b.position);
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
          variants: configs(p),
          model: p.model_id ?? null,
          region: p.phone_models?.region ?? "",
          capacities: p.phone_models?.capacities ?? [],
          specs: p.phone_models?.specs ?? {},
        }),
      ),
    // cada variação de capinha é uma mercadoria: aparece sozinha, com foto, encaixe e saldo próprios
    accessories: list
      .filter((p) => p.kind === "accessory")
      .flatMap((p) => {
        // a linha genérica some quando tudo já foi identificado
        const rows = p.variants.length > 1 ? p.variants.filter((v) => v.pending || v.stock > 0 || Object.keys(v.attrs ?? {}).length) : p.variants;
        return rows.map((v): Accessory => {
          const a = v.attrs ?? {};
          const plain = !Object.keys(a).length;
          const fits = (v.variant_fits ?? []).map((f) => ({ id: f.model_id, name: f.phone_models?.name ?? f.model_id }));
          const kind = p.brand as Kind;
          return {
            slug: plain ? p.id : `${p.id}/${v.sku.toLowerCase()}`,
            product: p.id,
            sku: v.sku,
            kind,
            ...(plain
              ? { name: p.name, note: p.note }
              : describe(
                  kind,
                  p.name,
                  a,
                  v.color ?? null,
                  fits.map((f) => f.name),
                )),
            art: plain ? (p.art as Art) : artOf(kind, a),
            attrs: a,
            color: v.color ?? null,
            photos: v.photos ?? [],
            fits,
            pending: !!v.pending,
            warranty: covered(p, settings),
            stock: v.stock,
            ...priced(v),
          };
        });
      }),
  };
}
