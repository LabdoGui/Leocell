"use client";
import { useMemo, useSyncExternalStore } from "react";
import { demo } from "./demo";
import { shown, starting, startingSettings, type Product, type Settings } from "./product";
import { site } from "./site";

/**
 * O que o cliente vê: produtos e ajustes da loja, lidos do banco.
 * loading e offline trazem o catálogo inicial só para nomes e desenhos: preço e estoque
 * não podem aparecer nesses dois estados.
 */
type Shop = { status: "loading" | "live" | "offline"; products: Product[]; settings: Settings };

export const hasDb = !!site.db.url;
const waiting: Shop = { status: hasDb ? "loading" : "live", products: starting, settings: startingSettings };

let now = waiting;
let asked = 0;
const heard = new Set<() => void>();
const put = (next: Shop) => {
  now = next;
  heard.forEach((f) => f());
};

const call = (path: string, init?: RequestInit) =>
  fetch(`${site.db.url}/rest/v1/${path}`, { ...init, headers: { apikey: site.db.key, "content-type": "application/json" }, signal: AbortSignal.timeout(12_000) });
const get = async (path: string) => {
  const r = await call(path);
  if (!r.ok) throw Object.assign(new Error(`${r.status} em ${path}`), { status: r.status });
  return r.json();
};

/** o público recebe só estes campos; IMEI, custo, fornecedor e notas nem têm permissão de leitura no banco */
const wanted = {
  product: "id,kind,brand,name,note,art,glyph,sub,tier,inches,mp,mah,net,used,folds,warranty_days,position,model_id",
  variant: "sku,gb,ram,color,price,stock,offer_price,offer_until,active,attrs,photos,pending",
  unit: "code,condition,price,photos,included,warranty_days,battery,battery_state,battery_on,cycles,marks,checks,parts,repairs,note",
  settings: "installments,interest,warranty_new,warranty_used,warranty_accessory,demo",
};
const full = `products?select=${wanted.product},phone_models(name,region,capacities,specs),variants(${wanted.variant},variant_fits(model_id,phone_models(name)),units(${wanted.unit}))&order=position,id`;
/** banco que ainda não recebeu a migração do estoque: o catálogo abre como antes */
const legacy = "products?select=*,variants(*)&order=position,id";
const getProducts = () => get(full).catch((e) => (e.status === 400 ? get(legacy) : Promise.reject(e)));

export async function reload() {
  asked = Date.now();
  if (now.status === "offline") put(waiting);
  try {
    const [products, settings] = await Promise.all([getProducts(), get(`settings?select=${wanted.settings}`)]);
    put({ status: "live", products, settings: settings[0] });
  } catch {
    // quem já tinha o catálogo na tela continua com ele
    if (now.status !== "live") put({ ...waiting, status: "offline" });
  }
}

/** quem volta para uma aba esquecida recebe os preços de agora */
const back = () => document.visibilityState === "visible" && Date.now() - asked > 60_000 && void reload();

function subscribeDb(f: () => void) {
  if (!heard.size) {
    document.addEventListener("visibilitychange", back);
    if (!asked) void reload();
  }
  heard.add(f);
  return () => {
    heard.delete(f);
    if (!heard.size) document.removeEventListener("visibilitychange", back);
  };
}

const never = () => () => {};

export function useCatalog() {
  const live = useSyncExternalStore(
    hasDb ? subscribeDb : never,
    () => now,
    () => waiting,
  );
  const local = useSyncExternalStore(
    demo.subscribe,
    () => (hasDb ? null : demo.get()),
    () => null,
  );
  return useMemo(() => {
    const { status, products, settings } = local ? { status: "live" as const, ...local } : live;
    return { status, demo: settings.demo, credit: { max: settings.installments, rate: settings.interest } as Credit, ...shown(products, settings) };
  }, [live, local]);
}

/** quem trabalha na loja não conta como visita: o painel deixa esta marca no navegador */
export const TEAM = "leocell:equipe";

/** soma uma visualização por produto e por visita, sem guardar nada sobre quem viu */
export function countView(id: string) {
  try {
    if (localStorage.getItem(TEAM) || sessionStorage.getItem(`visto:${id}`)) return;
    sessionStorage.setItem(`visto:${id}`, "1");
  } catch {
    return;
  }
  if (hasDb) call("rpc/register_view", { method: "POST", body: JSON.stringify({ product: id }), keepalive: true }).catch(() => {});
  else demo.view(id);
}

/** na tela da loja, cada pessoa que chega é uma visita nova */
export function newVisit() {
  try {
    Object.keys(sessionStorage).forEach((k) => k.startsWith("visto:") && sessionStorage.removeItem(k));
  } catch {}
}

export type Credit = {
  max: number;
  /** juros ao mês em %; null = a loja ainda não informou */
  rate: number | null;
};

/** Parcela fixa (tabela Price). Sem taxa informada, é a divisão simples. */
export function installment(total: number, n: number, rate: number | null) {
  const i = (rate ?? 0) / 100;
  return i ? (total * i) / (1 - (1 + i) ** -n) : total / n;
}
