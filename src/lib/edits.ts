"use client";
import { useMemo, useSyncExternalStore } from "react";
import { accessories, phones } from "./catalog";
import { site } from "./site";

/**
 * Alterações feitas em /gerenciar. Ficam só neste navegador:
 * o painel com banco de dados (Fase 4) troca esta gravação por uma compartilhada.
 */
export type Edit = { price?: number; stock?: number; hidden?: boolean };
export type Credit = {
  max: number;
  /** juros ao mês em %; null = a loja ainda não informou */
  rate: number | null;
};
/** credit só é gravado quando a loja muda; sem ele, vale o de site.ts */
type Saved = { items: Record<string, Edit>; credit?: Credit; v: 2 };

const KEY = "leocell:ajustes";
const empty: Saved = { items: {}, v: 2 };
let now: Saved = empty;
let loaded = false;
const heard = new Set<() => void>();

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    // a primeira versão gravava o parcelamento provisório junto com qualquer alteração
    now = raw ? { items: raw.items ?? {}, credit: raw.v === 2 ? raw.credit : undefined, v: 2 } : empty;
  } catch {
    now = empty;
  }
}
function subscribe(f: () => void) {
  const other = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    read();
    f();
  };
  heard.add(f);
  addEventListener("storage", other);
  return () => {
    heard.delete(f);
    removeEventListener("storage", other);
  };
}
function snapshot() {
  if (!loaded) {
    loaded = true;
    read();
  }
  return now;
}
function write(next: Saved) {
  now = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // sem armazenamento (navegação privada): vale até fechar a página
  }
  heard.forEach((f) => f());
}

/** `base` é o valor de fábrica: voltar a ele apaga a alteração */
export function setEdit(sku: string, change: Edit, base: { price: number; stock: number }) {
  const e: Edit = { ...now.items[sku], ...change };
  if (e.price === base.price) delete e.price;
  if (e.stock === base.stock) delete e.stock;
  if (!e.hidden) delete e.hidden;
  const items = { ...now.items };
  if (Object.keys(e).length) items[sku] = e;
  else delete items[sku];
  write({ ...now, items });
}
export const setCredit = (credit: Credit) => write({ ...now, credit });
export const resetEdits = () => write(empty);

export function useCatalog() {
  const saved = useSyncExternalStore(subscribe, snapshot, () => empty);
  return useMemo(() => {
    const on = (sku: string) => !saved.items[sku]?.hidden;
    return {
      items: saved.items,
      credit: saved.credit ?? site.credit,
      phones: phones.map((p) => ({ ...p, variants: p.variants.filter((v) => on(v.sku)).map((v) => ({ ...v, ...saved.items[v.sku] })) })).filter((p) => p.variants.length),
      accessories: accessories.filter((a) => on(a.slug)).map((a) => ({ ...a, ...saved.items[a.slug] })),
    };
  }, [saved]);
}

/** Parcela fixa (tabela Price). Sem taxa informada, é a divisão simples. */
export function installment(total: number, n: number, rate: number | null) {
  const i = (rate ?? 0) / 100;
  return i ? (total * i) / (1 - (1 + i) ** -n) : total / n;
}
