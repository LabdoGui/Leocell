import { demo } from "@/lib/demo";
import type { Product, VariantRow } from "@/lib/product";
import { Failure, type Backend } from "./backend";
import { texts } from "./texts";

const me = { id: "demo", email: "demonstração", owner: true, costs: true };
const none = async (): Promise<never> => {
  throw new Failure(texts.demo);
};
const eachVariant = (list: Product[], f: (v: VariantRow) => VariantRow) => list.map((p) => ({ ...p, variants: p.variants.map(f) }));
const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);

/** O mesmo painel sem banco: tudo fica neste navegador e nada pede senha. */
export const local: Backend = {
  demo: true,
  me: async () => me,
  signIn: async () => me,
  signOut: async () => {},
  redeem: async () => me,
  load: async () => ({ ...demo.get(), stock: null }),
  async saveProduct(p, isNew) {
    const old = demo.get().products.find((x) => x.id === p.id);
    if (isNew && old) throw new Failure(texts.exists);
    const variants = p.variants.map((v) => {
      const was = old?.variants.find((x) => x.sku === v.sku);
      if (was?.offer_price && was.offer_price >= v.price) throw new Failure(texts.offer);
      return was ? { ...was, price: v.price, active: v.active } : v;
    });
    demo.set((d) => ({ products: old ? d.products.map((x) => (x.id === p.id ? { ...p, variants } : x)) : [...d.products, p] }));
  },
  async deleteProduct(id) {
    demo.set((d) => ({ products: d.products.filter((p) => p.id !== id) }));
    return "excluido";
  },
  async setVariant(skus, change) {
    demo.set((d) => ({
      products: eachVariant(d.products, (v) => {
        if (!skus.includes(v.sku)) return v;
        const next = { ...v, ...change };
        if (next.offer_price !== null && next.offer_price >= next.price) throw new Failure(texts.offer);
        return next;
      }),
    }));
  },
  async moveStock(sku, delta) {
    let left = 0;
    demo.set((d) => ({ products: eachVariant(d.products, (v) => (v.sku === sku ? { ...v, stock: (left = Math.min(9999, Math.max(0, v.stock + delta))) } : v)) }));
    return left;
  },
  run: none,
  saveVariant: none,
  saveModel: none,
  loadModels: none,
  savePlace: none,
  clearDemo: none,
  history: none,
  inspections: none,
  findUnit: none,
  unit: none,
  upload: none,
  setCosts: none,
  setSettings: async (change) => demo.set((d) => ({ settings: { ...d.settings, ...change } })),
  async saveWarranty(w) {
    const row = { ...w, id: w.id ?? Date.now(), ends_on: addDays(w.sold_on, w.days) };
    demo.set((d) => ({ warranties: [...d.warranties.filter((x) => x.id !== row.id), row] }));
  },
  deleteWarranty: async (id) => demo.set((d) => ({ warranties: d.warranties.filter((w) => w.id !== id) })),
  async views(days) {
    const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
    return Object.entries(demo.get().views)
      .map(([product_id, byDay]) => ({ product_id, total: Object.entries(byDay).reduce((n, [day, t]) => n + (day > since ? t : 0), 0) }))
      .filter((v) => v.total)
      .sort((a, b) => b.total - a.total);
  },
  team: async () => [],
  invite: async () => "",
  remove: async () => {},
};
