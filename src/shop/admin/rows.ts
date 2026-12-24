import { kinds, type Kind } from "@/lib/catalog";
import { designFits, matches, options, words, type Facets } from "@/lib/find";
import { colors, describe, fields } from "@/lib/goods";
import { conditions, configName } from "@/lib/product";
import type { Data, Item, Movement, Status, StockProduct, Unit } from "./backend";

export type StockData = NonNullable<Data["stock"]>;
export const statusNames: Record<Status, string> = {
  disponivel: "Disponível",
  reservado: "Reservado",
  conferencia: "Em conferência",
  manutencao: "Em manutenção",
  vendido: "Vendido",
  baixado: "Baixado",
};
export const phones = "Celulares";

/** uma linha da lista: uma variação de acessório, um aparelho, ou um saldo que falta identificar */
export type Row = {
  key: string;
  p: StockProduct;
  v: Item;
  u?: Unit;
  /** saldo sem cor, modelo ou aparelho definido */
  loose: boolean;
  name: string;
  note: string;
  photo?: string;
  free: number;
  held: number;
  loosely: number;
  low: boolean;
  places: number[];
  price: number;
  text: string;
};
export type Group = { p: StockProduct; rows: Row[]; free: number; held: number; loosely: number };

export const isCase = (p: { brand: string; kind: string }) => p.kind === "accessory" && p.brand === "Capinhas";
export const fitNames = (v: Item, stock: StockData) => v.variant_fits.map((f) => stock.models.find((m) => m.id === f.model_id)?.name ?? f.model_id);
export const heldOf = (v: Item) => v.reservations.reduce((n, r) => n + r.qty, 0);
/** nome curto e resto, como na etiqueta */
export const titleOf = (p: StockProduct, v: Item, stock: StockData) =>
  p.kind === "phone"
    ? { name: p.name, note: configName(v) }
    : Object.keys(v.attrs ?? {}).length
      ? describe(p.brand as Kind, p.name, v.attrs!, v.color ?? null, fitNames(v, stock))
      : { name: p.name, note: [v.color, p.note].filter(Boolean).join(" · ") };
export const unitNote = (v: Item, u: Unit) => [configName(v), conditions[u.condition], u.battery !== null && `bateria ${u.battery}%`].filter(Boolean).join(" · ");

export function rowsOf(p: StockProduct, stock: StockData): Row[] {
  const place = (id: number) => stock.places.find((l) => l.id === id)?.name ?? "";
  return p.variants.flatMap((v): Row[] => {
    const { name, note } = titleOf(p, v, stock);
    const d = v.variant_details;
    const loosely = v.to_classify?.qty ?? 0;
    const base = { p, v, name, price: v.price, held: 0, loosely: 0, free: 0, low: false, loose: false, places: [] as number[] };
    const codes = [v.sku, d?.barcode, d?.supplier_ref, d?.package_code, p.brand, p.name].filter(Boolean).join(" ");
    const loose: Row[] = loosely
      ? [{ ...base, key: `${v.sku}?`, loose: true, loosely, note: note || "sem cor nem modelo", photo: v.photos?.[0], text: `${codes} ${name} ${note}` }]
      : [];
    if (p.kind === "phone")
      return [
        ...loose,
        ...v.units.map(
          (u): Row => ({
            ...base,
            key: u.code,
            u,
            note: unitNote(v, u),
            photo: u.photos[0] ?? v.photos?.[0],
            free: u.status === "disponivel" ? 1 : 0,
            held: u.status === "reservado" ? 1 : 0,
            places: [u.location_id],
            price: u.price ?? v.price,
            text: `${codes} ${name} ${unitNote(v, u)} ${u.code} ${u.unit_codes.map((c) => c.value).join(" ")} ${statusNames[u.status]} ${place(u.location_id)}`,
          }),
        ),
      ];
    // a linha genérica que já foi toda identificada não ocupa a lista
    if (loose.length && !v.stock_levels.length) return loose;
    if (!loosely && !v.stock_levels.length && !Object.keys(v.attrs ?? {}).length && p.variants.length > 1) return [];
    const places = v.stock_levels.map((l) => l.location_id);
    return [
      ...loose,
      {
        ...base,
        key: v.sku,
        note,
        photo: v.photos?.[0],
        free: v.stock,
        held: heldOf(v),
        low: d?.min_stock != null && v.stock <= d.min_stock,
        places,
        text: `${codes} ${name} ${note} ${v.attrs?.printCode ?? ""} ${v.attrs?.theme ?? ""} ${v.attrs?.origin ?? ""} ${v.attrs?.features?.join(" ") ?? ""} ${places.map(place).join(" ")}`,
      },
    ];
  });
}

export type Flag = "" | "identificar" | "reservados" | "minimo";
export type Filter = { group: string; flag: Flag; place: number; query: string; facets: Facets };

export function groupsOf(stock: StockData, { group, flag, place, query, facets }: Filter): Group[] {
  const plain = words(query);
  const rest = facets.rest.flatMap(words);
  /** tipo e desenho são só de capinha: com um deles ligado, o resto sai da lista; cor vale também para celular */
  const caseOnly = !!(facets.style || facets.color || facets.design);
  return stock.products
    .filter((p) => !group || (group === phones ? p.kind === "phone" : p.kind === "accessory" && p.brand === group))
    .flatMap((p) => {
      const rows = rowsOf(p, stock).filter((r) => {
        if (flag === "identificar" && !r.loose && r.u?.status !== "conferencia") return false;
        if (flag === "reservados" && !r.held) return false;
        if (flag === "minimo" && !r.low) return false;
        if (place && !r.places.includes(place)) return false;
        const fits = r.v.variant_fits.map((f) => f.model_id);
        // o texto sozinho não basta quando a busca diz um modelo: "iPhone 15" também está escrito em "iPhone 15 Pro"
        if (query && matches(r.text, plain) && (!facets.models.length || (p.kind === "accessory" && !fits.length))) return true;
        if (facets.models.length && !facets.models.some((m) => (p.kind === "phone" ? p.model_id === m : fits.includes(m)))) return false;
        if (caseOnly) {
          const a = r.v.attrs ?? {};
          if (p.kind === "phone" ? facets.style || facets.design : !a.style) return false;
          if (facets.style && words(a.style ?? "").join() !== words(facets.style).join()) return false;
          if (facets.color && words(r.v.color ?? "").join() !== words(facets.color).join()) return false;
          if (p.kind === "accessory" && !designFits(facets.design, a)) return false;
        }
        return matches(r.text, rest);
      });
      if (!rows.length && (query || flag || place || facets.models.length || caseOnly)) return [];
      const sum = (k: "free" | "held" | "loosely") => rows.reduce((n, r) => n + r[k], 0);
      return [{ p, rows, free: sum("free"), held: sum("held"), loosely: sum("loosely") }];
    })
    .filter((g) => !g.p.archived || g.rows.length);
}

/** listas dos seletores: o padrão mais o que a loja já usa */
export function lists(stock: StockData) {
  const all = stock.products.filter((p) => p.kind === "accessory").flatMap((p) => p.variants.map((v) => ({ p, v })));
  const used = (kind: Kind, key: string) => all.filter((x) => x.p.brand === kind).flatMap((x) => x.v.attrs?.[key] ?? []);
  const cases = all.filter((x) => isCase(x.p));
  return {
    used: (kind: Kind, key: string) => options(fields[kind].list.find((f) => f.key === key)?.options, used(kind, key)),
    color: options(
      colors,
      all.map((x) => x.v.color),
    ),
    print: options(
      [],
      cases.map((x) => x.v.attrs?.print),
    ).sort(),
    theme: options(
      [],
      cases.map((x) => x.v.attrs?.theme),
    ),
    style: options(fields.Capinhas.list[0].options, used("Capinhas", "style")),
    supplier: options(
      [],
      all.map((x) => x.v.variant_details?.supplier),
    ),
  };
}

export const kindTabs = ["", phones, ...kinds];
export const moveNames: Record<string, string> = {
  entrada: "Entrada",
  classificacao: "Identificação",
  venda: "Venda",
  baixa: "Baixa",
  devolucao: "Devolução",
  reserva: "Reserva",
  cancelamento: "Reserva cancelada",
  transferencia: "Transferência",
  ajuste: "Ajuste",
  situacao: "Situação",
  correcao: "Correção de cadastro",
  demonstracao: "Demonstração retirada",
  migracao: "Saldo inicial",
};
export const signed = (m: Movement) => {
  const n = m.delta || m.pending_delta;
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : String(m.qty);
};
export const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
