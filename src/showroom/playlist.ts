import type { Accessory, Phone, Variant } from "@/lib/catalog";
import { parts } from "@/lib/inside";

/** Uma parada da apresentação. `key` é a tecla (posição em `worlds`) a que ela pertence. */
export type Step = { id: string; key: number; secs: number } & (
  | { kind: "mundo" | "avaliar" | "acessorios" | "estudio" | "loja" }
  | { kind: "aparelho"; slug: string }
  | { kind: "parte"; i: number }
);

const PHONES = 6;
const GOODS = 4;

/** a cada volta, a lista anda: em algumas voltas, todo o estoque passa pela tela */
const turn = <T>(list: T[], from: number, n: number) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(from + i) % list.length]);

/** Aparelhos da volta: até três ofertas e, no resto, as marcas se revezando. Só o que está na loja. */
export function choosePhones(phones: Phone[], round: number) {
  const ready = phones.filter((p) => p.variants.some((v) => v.stock > 0));
  // loja que ainda não identificou os aparelhos: mostra os que tem a confirmar, com esse aviso
  const here = ready.length ? ready : phones.filter((p) => p.variants.some((v) => v.pending));
  const deal = (p: Phone) => p.variants.some((v) => v.was && (v.stock > 0 || !ready.length));
  const deals = turn(here.filter(deal), round * 3, 3);
  const lines = [...new Set(here.map((p) => p.brand))].map((b) => here.filter((p) => p.brand === b && !deal(p))).filter((l) => l.length);
  const rest: Phone[] = [];
  const each = lines.length ? Math.ceil((PHONES - deals.length) / lines.length) : 0;
  for (let k = 0; k < each; k++) for (const l of lines) if (k < l.length) rest.push(l[(round * each + k) % l.length]);
  return [...deals, ...rest].slice(0, PHONES).map((p) => p.slug);
}

export function chooseGoods(accessories: Accessory[], round: number) {
  const here = accessories.filter((a) => a.stock > 0);
  // ofertas primeiro; depois, um de cada tipo antes de repetir
  const deals = turn(
    here.filter((a) => a.was),
    round * 2,
    2,
  );
  const lines = [...new Set(here.map((a) => a.kind))].map((k) => here.filter((a) => a.kind === k && !a.was)).filter((l) => l.length);
  const rest: Accessory[] = [];
  for (let k = 0; rest.length < GOODS && k < GOODS; k++) for (const l of lines) if (k < l.length) rest.push(l[(round + k) % l.length]);
  return [...deals, ...rest].slice(0, GOODS).map((a) => a.slug);
}

/** versão que vai para a tela: a oferta, ou a mais barata que está na loja */
export function best(p: Phone): Variant {
  const here = p.variants.filter((v) => v.stock > 0);
  const some = here.length ? here : p.variants.filter((v) => v.pending);
  const list = some.length ? some : p.variants;
  const deals = list.filter((v) => v.was);
  return (deals.length ? deals : list).reduce((a, b) => (b.from < a.from ? b : a));
}

export function playlist(phones: string[], goods: string[]): Step[] {
  return [
    { id: "novo", key: 0, kind: "mundo", secs: 7 },
    ...phones.map((slug) => ({ id: `aparelho:${slug}`, key: 0, kind: "aparelho" as const, slug, secs: 9 })),
    { id: "usado", key: 1, kind: "mundo", secs: 8 },
    { id: "avaliar", key: 1, kind: "avaliar", secs: 12 },
    ...parts.map((p, i) => ({ id: `parte:${p.name}`, key: 1, kind: "parte" as const, i, secs: i ? 8 : 9 })),
    { id: "perto", key: 2, kind: "mundo", secs: 8 },
    ...(goods.length ? [{ id: "acessorios", key: 2, kind: "acessorios" as const, secs: 11 }] : []),
    { id: "estudio", key: 2, kind: "estudio", secs: 24 },
    { id: "loja", key: 2, kind: "loja", secs: 13 },
  ];
}
