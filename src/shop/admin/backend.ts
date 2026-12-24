import type { Warranty } from "@/lib/demo";
import type { ModelRow, Product, Settings, UnitRow, VariantRow } from "@/lib/product";

export type { Warranty };
export type Member = { user_id: string; email: string; owner: boolean; costs: boolean };
export type Me = { id: string; email: string; owner: boolean; costs: boolean };

export type Place = { id: number; name: string; demo: boolean; archived: boolean };
export type Level = { location_id: number; qty: number };
export type Reservation = { id: number; unit_id: number | null; qty: number; customer: string; until: string | null; by_email: string; at: string };
export type Fit = { model_id: string; proof: "embalagem" | "fabricante" | "conferencia"; detail: string };
export type Details = { barcode: string | null; supplier: string | null; supplier_ref: string | null; package_code: string | null; min_stock: number | null; notes: string };
export type Status = "disponivel" | "reservado" | "conferencia" | "manutencao" | "vendido" | "baixado";
export type Unit = UnitRow & {
  id: number;
  sku: string;
  status: Status;
  location_id: number;
  unit_codes: { kind: "imei1" | "imei2" | "serie"; value: string }[];
  unit_details: { supplier: string | null; customer_says: string; notes: string } | null;
  unit_costs: { cost: number } | null;
};
/** variação com tudo o que a equipe vê */
export type Item = Omit<VariantRow, "units" | "variant_fits"> & {
  variant_fits: Fit[];
  variant_details: Details | null;
  variant_costs: { cost: number } | null;
  stock_levels: Level[];
  to_classify: { qty: number; demo: boolean } | null;
  reservations: Reservation[];
  units: Unit[];
};
export type StockProduct = Omit<Product, "variants"> & { variants: Item[] };
export type Config = { model_id: string; gb: number; ram: number | null; color: string | null; code: string | null; ean: string | null; source: "fabricante" | "loja" };
export type Evidence = {
  model_id: string;
  sources: { name: string; url: string; on: string }[];
  pending: Record<string, string>;
  fields: Record<string, { source: string; by: string; on: string }>;
};
export type Model = ModelRow & { model_configs: Config[]; model_evidence: Evidence | null };
export type Movement = {
  id: number;
  at: string;
  by_email: string;
  kind: string;
  sku: string;
  unit_id: number | null;
  qty: number;
  delta: number;
  pending_delta: number;
  from_location: number | null;
  to_location: number | null;
  sale_id: number | null;
  reason: string;
};
export type Inspection = { id: number; at: string; by_email: string; battery: number | null; checks: Record<string, string>; notes: string };
export type Found = { id: number; code: string; status: Status; product_id: string };

export type Data = {
  products: Product[];
  settings: Settings;
  warranties: Warranty[];
  /** null sem banco: o estoque por variação precisa dele */
  stock: { products: StockProduct[]; places: Place[]; models: Model[] } | null;
};
export type Ranked = { product_id: string; total: number };

/** erro com texto pronto para a tela */
export class Failure extends Error {
  constructor(
    message: string,
    /** a pessoa precisa entrar de novo */
    readonly out = false,
    /** código do banco e o que ele apontou (o SKU repetido, o aparelho já cadastrado) */
    readonly code = "",
    readonly about = "",
  ) {
    super(message);
  }
}

/** O painel fala só com isto. Dois lados: o banco (remote.ts) e a demonstração no navegador (local.ts). */
export type Backend = {
  demo: boolean;
  /** null = ninguém entrou, ou a conta não é da equipe */
  me(): Promise<Me | null>;
  signIn(email: string, password: string): Promise<Me>;
  signOut(): Promise<void>;
  /** primeiro acesso ou senha nova, com o código que o dono passou */
  redeem(code: string, email: string, password: string): Promise<Me>;
  load(): Promise<Data>;
  /** removed: versões que a pessoa tirou */
  saveProduct(p: Product, isNew: boolean, removed?: string[]): Promise<void>;
  /** com histórico, o produto é arquivado em vez de apagado */
  deleteProduct(id: string): Promise<"arquivado" | "excluido">;
  setVariant(skus: string[], change: Partial<Pick<VariantRow, "price" | "stock" | "active" | "offer_price" | "offer_until">>): Promise<void>;
  /** devolve o estoque que ficou */
  moveStock(sku: string, delta: number): Promise<number>;
  /** envia uma operação do estoque; `op` se repete quando a mesma tela tenta de novo, e o banco não faz duas vezes */
  run<T = { [k: string]: unknown }>(fn: "stock_move" | "save_batch" | "save_unit" | "unit_move", op: string, p: object): Promise<T>;
  saveVariant(p: object): Promise<void>;
  saveModel(p: object): Promise<void>;
  loadModels(list: object[]): Promise<{ added: number; filled: number; diffs: { model: string; field: string; now: unknown; next: unknown }[] }>;
  savePlace(id: number | null, name: string, archive?: boolean): Promise<number>;
  clearDemo(): Promise<number>;
  history(of: { sku: string } | { unit: number }): Promise<Movement[]>;
  inspections(unit: number): Promise<Inspection[]>;
  findUnit(code: string): Promise<Found[]>;
  unit(id: number): Promise<Unit>;
  upload(photo: Blob): Promise<string>;
  setCosts(user: string, on: boolean): Promise<void>;
  setSettings(change: Partial<Settings>): Promise<void>;
  saveWarranty(w: Omit<Warranty, "ends_on" | "id"> & { id?: number }): Promise<void>;
  deleteWarranty(id: number): Promise<void>;
  views(days: number): Promise<Ranked[]>;
  team(): Promise<Member[]>;
  invite(email: string): Promise<string>;
  remove(id: string): Promise<void>;
};
