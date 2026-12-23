import type { Warranty } from "@/lib/demo";
import type { Product, Settings, VariantRow } from "@/lib/product";

export type { Warranty };
export type Member = { user_id: string; email: string; owner: boolean };
export type Me = { id: string; email: string; owner: boolean };
export type Data = { products: Product[]; settings: Settings; warranties: Warranty[] };
export type Ranked = { product_id: string; total: number };

/** erro com texto pronto para a tela */
export class Failure extends Error {
  constructor(
    message: string,
    /** a pessoa precisa entrar de novo */
    readonly out = false,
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
  saveProduct(p: Product, isNew: boolean): Promise<void>;
  deleteProduct(id: string): Promise<void>;
  setVariant(sku: string, change: Partial<Pick<VariantRow, "price" | "stock" | "active" | "offer_price" | "offer_until">>): Promise<void>;
  /** devolve o estoque que ficou */
  moveStock(sku: string, delta: number): Promise<number>;
  setSettings(change: Partial<Settings>): Promise<void>;
  saveWarranty(w: Omit<Warranty, "ends_on" | "id"> & { id?: number }): Promise<void>;
  deleteWarranty(id: number): Promise<void>;
  views(days: number): Promise<Ranked[]>;
  team(): Promise<Member[]>;
  invite(email: string): Promise<string>;
  remove(id: string): Promise<void>;
};
