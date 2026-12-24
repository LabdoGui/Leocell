import { slugify } from "./catalog";

/** "256gb" vira 256 e gb, como no nome da mercadoria */
const split = (s: string) =>
  slugify(s)
    .replace(/\b(\d+)(gb|tb|hz|w|mah)\b/g, "$1-$2")
    .split("-")
    .filter(Boolean);
/** preta e preto, lisa e liso, capa e capinhas: a mesma palavra para quem procura */
const root = (w: string) => (/^cap(a|inha)s?$/.test(w) ? "capa" : /\d/.test(w) || w.length < 4 ? w : w.replace(/(?:[ao]s?|s)$/, ""));
export const words = (s: string) => split(s).map(root);

/** número só vale inteiro: 15 não acha 150, e 02 não acha 2; letra vale pelo começo */
const hit = (have: string[], w: string) => have.some((h) => (/^\d+$/.test(w) ? h === w : h.startsWith(w)));
export const matches = (text: string, wanted: string[]) => {
  const have = words(text);
  return wanted.every((w) => hit(have, w));
};

const at = (list: string[], part: string[]) => list.findIndex((_, i) => part.length > 0 && part.every((w, j) => list[i + j] === w));

export type Model = { id: string; name: string };
/**
 * Separa da busca o aparelho exato, sempre o nome mais comprido: "iphone 15 pro preta" é o 15 Pro,
 * nunca o 15; e "iphone 15 preta" não inclui o Pro.
 */
export function pickModel(query: string, models: Model[]) {
  const said = split(query);
  let best: { ids: string[]; from: number; size: number } | null = null;
  for (const m of models) {
    const name = split(m.name);
    const from = at(said, name);
    if (from < 0) continue;
    if (!best || name.length > best.size) best = { ids: [m.id], from, size: name.length };
    else if (name.length === best.size && from === best.from) best.ids.push(m.id);
  }
  return best ? { ids: best.ids, rest: said.filter((_, i) => i < best.from || i >= best.from + best.size) } : { ids: [], rest: said };
}

/** tira da busca a primeira opção que aparece inteira nela; devolve a opção e o que sobrou */
export function pickOption(said: string[], options: string[]) {
  const roots = said.map(root);
  const found = [...options]
    .map((o) => ({ o, w: words(o) }))
    .sort((a, b) => b.w.length - a.w.length)
    .find(({ w }) => at(roots, w) >= 0);
  if (!found) return { option: "", rest: said };
  const from = at(roots, found.w);
  return { option: found.o, rest: said.filter((_, i) => i < from || i >= from + found.w.length) };
}

/** junta a lista padrão com o que já está em uso, sem repetir por acento, maiúscula ou espaço */
export function options(base: string[] = [], used: (string | null | undefined)[] = []) {
  const seen = new Map<string, string>();
  for (const o of [...base, ...used]) if (o?.trim() && !seen.has(slugify(o))) seen.set(slugify(o), o.trim());
  return [...seen.values()];
}
/** escreve como a lista já escreve: "clássica " vira "Clássica" */
export const tidy = (text: string, list: string[]) =>
  list.find((o) => slugify(o) === slugify(text)) ??
  text
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

/** filtros de capinha escritos na busca: cada um vira um seletor, que dá para trocar sem apagar o resto */
export type Facets = { models: string[]; style: string; color: string; design: string; rest: string[] };
export function readQuery(query: string, models: Model[], lists: { style: string[]; color: string[]; print: string[] }): Facets {
  const m = pickModel(query, models);
  const style = pickOption(m.rest, lists.style);
  const color = pickOption(style.rest, lists.color);
  const print = pickOption(color.rest, [...lists.print, "Lisa", "Estampada"]);
  let { option: design, rest } = print;
  if (!design) {
    // "floral" sozinho: vale para Floral 02 e Floral 03
    const w = rest.find((x) => x.length > 2 && !/^\d+$/.test(x) && lists.print.some((p) => hit(words(p), root(x))));
    if (w) [design, rest] = [`~${w}`, rest.filter((x) => x !== w)];
  }
  return { models: m.ids, style: style.option, color: color.option, design, rest };
}
export const designFits = (wanted: string, a: { design?: string; print?: string }) =>
  !wanted ||
  (wanted === "Lisa"
    ? a.design === "lisa"
    : wanted === "Estampada"
      ? a.design === "estampada"
      : a.design === "estampada" && (wanted[0] === "~" ? hit(words(a.print ?? ""), root(wanted.slice(1))) : slugify(a.print ?? "") === slugify(wanted)));
