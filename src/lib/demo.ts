import { starting, startingSettings, today, type Product, type Settings } from "./product";

/** Sem banco, o site inteiro funciona sobre esta cópia guardada no navegador. */
export type Warranty = {
  id: number;
  customer: string;
  phone: string;
  product: string;
  imei: string;
  sold_on: string;
  days: number;
  ends_on: string;
  notes: string;
};
export type Demo = { v: 1; products: Product[]; settings: Settings; warranties: Warranty[]; views: Record<string, Record<string, number>> };

const KEY = "leocell:demo";
const fresh: Demo = { v: 1, products: starting, settings: startingSettings, warranties: [], views: {} };
let now: Demo | null = null;
const heard = new Set<() => void>();

const read = (): Demo => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return saved?.v === 1 ? saved : fresh;
  } catch {
    return fresh;
  }
};
const tell = () => heard.forEach((f) => f());
const other = (e: StorageEvent) => {
  if (e.key !== KEY) return;
  now = null;
  tell();
};

export const demo = {
  get: () => (now ??= read()),
  set(change: (d: Demo) => Partial<Demo>) {
    const d = demo.get();
    now = { ...d, ...change(d) };
    try {
      localStorage.setItem(KEY, JSON.stringify(now));
    } catch {
      // sem armazenamento (navegação privada): vale até fechar a página
    }
    tell();
  },
  reset: () => demo.set(() => fresh),
  view: (id: string) => demo.set((d) => ({ views: { ...d.views, [id]: { ...d.views[id], [today()]: (d.views[id]?.[today()] ?? 0) + 1 } } })),
  subscribe(f: () => void) {
    if (!heard.size) addEventListener("storage", other);
    heard.add(f);
    return () => {
      heard.delete(f);
      if (!heard.size) removeEventListener("storage", other);
    };
  },
};
