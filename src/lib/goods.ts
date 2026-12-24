import { slugify, type Art, type Kind } from "./catalog";

/** O que descreve a mercadoria. Fornecedor, custo e notas ficam em outra tabela, só da equipe. */
export type Attrs = {
  maker?: string;
  line?: string;
  style?: string;
  material?: string;
  color2?: string;
  clarity?: string;
  finish?: string;
  design?: "lisa" | "estampada" | "conferir";
  print?: string;
  printCode?: string;
  theme?: string;
  features?: string[];
} & { [k: string]: string | string[] | undefined };

export type Field = { key: string; label: string; options?: string[]; hint?: string; required?: boolean; many?: boolean; advanced?: boolean };

/** Listas de partida. O que a loja digitar de novo entra na lista sozinho, sem repetir por acento ou maiúscula. */
export const colors = [
  "Preta",
  "Branca",
  "Incolor",
  "Azul",
  "Azul-marinho",
  "Vermelha",
  "Rosa",
  "Lilás",
  "Roxa",
  "Verde",
  "Amarela",
  "Laranja",
  "Cinza",
  "Grafite",
  "Bege",
  "Marrom",
  "Dourada",
  "Prateada",
  "Colorida",
];

/** Campos de cada categoria. Uma categoria nova só precisa de uma lista aqui. */
export const fields: Record<Kind, { fits: boolean; sku: string; list: Field[] }> = {
  Capinhas: {
    fits: true,
    sku: "CAP-",
    list: [
      { key: "style", label: "Tipo", options: ["Clássica", "Fina", "Carteira", "Reforçada", "Com tampa"], required: true },
      { key: "material", label: "Material", options: ["Silicone", "TPU", "Policarbonato", "Couro sintético", "TPU e policarbonato"], required: true },
      { key: "finish", label: "Acabamento", options: ["Fosco", "Brilhante", "Texturizado"] },
      { key: "clarity", label: "Transparência", options: ["Opaca", "Translúcida", "Transparente"], hint: "Vale à parte da cor: há capa azul transparente." },
      {
        key: "features",
        label: "Recursos",
        many: true,
        options: ["Proteção de câmera", "Cantos reforçados", "Anel", "Suporte", "Cordão", "Ímã", "MagSafe confirmado"],
        hint: "Ter ímã não garante MagSafe: marque só se a embalagem ou o fabricante confirmam.",
      },
      { key: "maker", label: "Marca da capa", advanced: true },
      { key: "line", label: "Linha", advanced: true },
    ],
  },
  Películas: {
    fits: true,
    sku: "PEL-",
    list: [
      { key: "style", label: "Tipo", options: ["Vidro", "Vidro 3D", "Privacidade", "Hidrogel", "Câmera"], required: true },
      { key: "coverage", label: "Cobertura", options: ["Tela inteira", "Parte plana", "Tela externa", "Lentes"] },
      { key: "finish", label: "Acabamento", options: ["Brilhante", "Fosco"] },
      { key: "maker", label: "Marca", advanced: true },
    ],
  },
  Carga: {
    fits: false,
    sku: "ACE-",
    list: [
      { key: "connector", label: "Conectores", options: ["USB-C", "USB-C para USB-C", "USB-C para Lightning", "USB-A para USB-C", "USB-A para Lightning", "Micro-USB"] },
      { key: "length", label: "Comprimento", options: ["1 m", "1,5 m", "2 m", "3 m"] },
      { key: "ports", label: "Portas", options: ["1 USB-C", "2 USB-C", "1 USB-C e 1 USB-A", "1 USB-A", "2 USB-A"] },
      { key: "power", label: "Potência", options: ["18 W", "20 W", "25 W", "30 W", "45 W", "65 W"] },
      { key: "maker", label: "Marca", advanced: true },
    ],
  },
  Áudio: { fits: false, sku: "ACE-", list: [{ key: "maker", label: "Marca" }] },
  Outros: { fits: false, sku: "ACE-", list: [{ key: "maker", label: "Marca" }] },
};

/** desenho usado enquanto não há foto */
export const artOf = (kind: Kind, a: Attrs): Art =>
  kind === "Capinhas"
    ? a.clarity === "Transparente"
      ? "clear"
      : a.style === "Reforçada"
        ? "armor"
        : "case"
    : kind === "Películas"
      ? a.style === "Privacidade"
        ? "privacy"
        : a.style === "Câmera"
          ? "lens"
          : "film"
      : kind === "Áudio"
        ? "buds"
        : kind === "Carga"
          ? a.connector?.includes(" para ")
            ? "cable"
            : "plug"
          : "mount";

/** "capa preta", mas "silicone preto" */
const male = (s: string) => s.toLowerCase().replace(/^(pret|branc|vermelh|amarel|rox|dourad|pratead|colorid|translúcid|opac)a$/, "$1o");
const joinE = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);

/** nome curto e o resto dos atributos: juntos formam "Capa clássica para iPhone 15 · silicone preto fosco · Floral 02" */
export function describe(kind: Kind, product: string, a: Attrs, color: string | null, fits: string[]) {
  const to = fits.length ? ` para ${fits.length > 3 ? `${fits.slice(0, 3).join(", ")} e mais ${fits.length - 3}` : joinE(fits)}` : "";
  if (kind === "Capinhas" && a.style) {
    const clear = a.clarity && a.clarity !== "Opaca" ? male(a.clarity) : "";
    const shade = color && color !== "Incolor" ? male(color) + (a.color2 ? ` e ${male(a.color2)}` : "") : "";
    return {
      name: `Capa ${a.style.toLowerCase()}${to}`,
      note: [
        [a.material?.replace(/^(?!TPU)./, (c) => c.toLowerCase()), shade, clear, a.finish?.toLowerCase()].filter(Boolean).join(" "),
        a.design === "estampada" ? a.print : a.design === "conferir" ? "desenho a conferir" : "lisa",
      ]
        .filter(Boolean)
        .join(" · "),
    };
  }
  const rest = Object.entries(a).flatMap(([k, v]) => (k === "style" || k === "features" || !v ? [] : [String(v)]));
  return { name: product + to, note: [color, ...rest].filter(Boolean).join(" · ") };
}

/**
 * A mesma conta que o banco faz para saber se duas variações são a mesma mercadoria (private.identity):
 * serve para avisar antes de salvar; quem decide é o banco. Preço, fornecedor e tema não contam.
 */
export const identity = (a: Attrs, color: string | null) =>
  Object.entries({ ...a, theme: undefined, color: color ?? undefined })
    .filter(([, v]) => v?.length)
    .map(([k, v]) => `${k}=${Array.isArray(v) ? v.map(slugify).sort().join() : slugify(v as string)}`)
    .sort()
    .join("|");
