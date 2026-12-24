import type { Attrs } from "./goods";
import type { UnitRow } from "./product";
import type { Specs } from "./specs";

/**
 * Catálogo inicial, de demonstração: é a primeira carga do banco (npm run seed) e o que
 * aparece quando o site roda sem banco. Depois disso, quem manda é o painel em /gerenciar.
 *
 * Preços: lojas oficiais das marcas e mercado de seminovos, em 24/12/2026. Não são preços da LeoCell.
 * Origem e método em docs/precos-referencia.md.
 * Estoque: fictício, a pedido da loja.
 *
 * Os desenhos do site não reproduzem os aparelhos: mostram só o nome do modelo
 * e o tamanho da tela, em escala.
 */
export const brands = ["Apple", "Samsung", "Motorola", "Xiaomi"] as const;
/**
 * O que não é de uma marca original (o paralelo) tem lugar próprio: nunca aparece com o nome da marca imitada.
 * Em aparelho vale como marca; em acessório, como procedência (src/lib/goods.ts).
 */
export const similar = "Similar";
/** Marcas do cadastro. A que a loja escrever em "Outra marca" entra na lista sozinha. */
export const makers: [group: string, names: string[]][] = [
  ["Mais procuradas", [...brands, "Realme", "Infinix", "Tecno", "Oppo", "Honor", "Jovi", "Positivo", "Multi", "Nokia"]],
  [
    "Outras marcas",
    // prettier-ignore
    [
      "Alcatel", "Asus", "BlackBerry", "Blackview", "Blu", "BQ", "Cat", "CMF", "Coolpad", "Cubot", "DL", "Doogee", "Energizer", "Essential", "Fairphone", "Gionee",
      "Google", "Hisense", "HMD", "Hotwav", "HTC", "Huawei", "iQOO", "Itel", "Lava", "LeEco", "Lenovo", "LG", "Meizu", "Micromax", "Microsoft", "Nothing", "Nubia", "Obabox",
      "OnePlus", "Oukitel", "Palm", "Panasonic", "Philco", "Philips", "Quantum", "Razer", "RedMagic", "Sharp", "Sony", "TCL", "Ulefone", "Umidigi", "Vaio", "Vertu", "vivo",
      "Wiko", "ZTE",
    ],
  ],
];
/** linha que as pessoas chamam de marca: o cadastro fica na marca certa */
export const lineOf: Record<string, string> = { Redmi: "Xiaomi", Poco: "Xiaomi", iPhone: "Apple", Galaxy: "Samsung", Moto: "Motorola", Pixel: "Google", Multilaser: "Multi" };
export type Tier = "base" | "plus" | "pro" | "max";

/** price é o que vale hoje; was, o preço cheio, só existe durante a oferta */
type Priced = { price: number; was?: number; until?: string | null };
export type Variant = Priced & {
  sku: string;
  gb: number;
  ram: number | null;
  color: string | null;
  stock: number;
  /** a loja tem peças desta linha que ainda não identificou: não vale como disponível */
  pending: boolean;
  photos: string[];
  /** aparelhos à venda, um a um */
  units: UnitRow[];
  /** o menor preço entre os aparelhos desta linha */
  from: number;
};
type Base = {
  slug: string;
  brand: string;
  name: string;
  /** o que a tela do desenho mostra: até três caracteres grandes e um complemento */
  glyph: string;
  sub: string;
  tier: Tier;
  /** tela em polegadas */
  inches: number;
  /** câmera principal em megapixels */
  mp: number;
  /** bateria em mAh; null quando o fabricante não informa ou não há fonte segura */
  mah: number | null;
  net: "4G" | "5G";
  used: boolean;
  /** dobra ao meio: o desenho ganha a dobra */
  folds: boolean;
  /** garantia em dias; 0 = a loja não informou */
  warranty: number;
};
export type Phone = Base & {
  variants: Variant[];
  /** ficha de fábrica: código, versão regional, capacidades e dados com fonte */
  model: string | null;
  region: string;
  capacities: number[];
  specs: Specs;
};
type Start = Base & { variants: { sku: string; gb: number; price: number; stock: number }[] };

type Row = [
  name: string,
  glyph: string,
  sub: string,
  tier: Tier,
  inches: number,
  mp: number,
  mah: number | null,
  net: "4G" | "5G",
  variants: [gb: number, price: number, stock: number][],
];

/** vai impresso nos QR Codes: não mude o nome de um produto depois de imprimir a etiqueta */
export const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace("+", " plus")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const storage = (gb: number) => (gb >= 1024 ? `${gb / 1024} TB` : `${gb} GB`);

const make = (brand: string, used: boolean, rows: Row[]): Start[] =>
  rows.map(([name, glyph, sub, tier, inches, mp, mah, net, v]) => {
    const slug = slugify(name);
    return {
      slug,
      brand,
      name,
      glyph,
      sub,
      tier,
      inches,
      mp,
      mah,
      net,
      used,
      folds: /Flip|Razr/.test(name),
      warranty: 0,
      variants: v.map(([gb, price, stock]) => ({ sku: `${slug}-${gb}`, gb, price, stock })),
    };
  });

const T = 1024;

export const phones: Start[] = [
  ...make("Apple", false, [
    [
      "iPhone 18 Pro Max",
      "18",
      "Pro Max",
      "max",
      6.9,
      48,
      null,
      "5G",
      [
        [256, 12999, 2],
        [512, 14499, 1],
        [T, 17499, 0],
        [2 * T, 21999, 0],
      ],
    ],
    [
      "iPhone 18 Pro",
      "18",
      "Pro",
      "pro",
      6.3,
      48,
      null,
      "5G",
      [
        [256, 11999, 2],
        [512, 13499, 1],
        [T, 16499, 0],
        [2 * T, 20999, 0],
      ],
    ],
    [
      "iPhone 17 Pro Max",
      "17",
      "Pro Max",
      "max",
      6.9,
      48,
      null,
      "5G",
      [
        [256, 9999, 3],
        [512, 11499, 1],
        [T, 12999, 0],
        [2 * T, 15499, 0],
      ],
    ],
    [
      "iPhone 17 Pro",
      "17",
      "Pro",
      "pro",
      6.3,
      48,
      null,
      "5G",
      [
        [256, 9499, 3],
        [512, 10799, 1],
        [T, 12299, 0],
      ],
    ],
    [
      "iPhone Air",
      "Air",
      "",
      "plus",
      6.5,
      48,
      null,
      "5G",
      [
        [256, 10999, 2],
        [512, 12499, 1],
        [T, 15499, 0],
      ],
    ],
    [
      "iPhone 17",
      "17",
      "",
      "base",
      6.3,
      48,
      null,
      "5G",
      [
        [256, 8299, 6],
        [512, 9799, 2],
      ],
    ],
    [
      "iPhone 17e",
      "17e",
      "",
      "base",
      6.1,
      48,
      null,
      "5G",
      [
        [256, 5999, 4],
        [512, 7499, 1],
      ],
    ],
    [
      "iPhone 16",
      "16",
      "",
      "base",
      6.1,
      48,
      null,
      "5G",
      [
        [128, 6999, 5],
        [256, 7399, 3],
        [512, 8299, 0],
      ],
    ],
    [
      "iPhone 16e",
      "16e",
      "",
      "base",
      6.1,
      48,
      null,
      "5G",
      [
        [128, 3599, 4],
        [256, 4199, 2],
        [512, 4999, 0],
      ],
    ],
  ]),
  ...make("Apple", true, [
    [
      "iPhone 16 Pro Max",
      "16",
      "Pro Max",
      "max",
      6.9,
      48,
      null,
      "5G",
      [
        [256, 5299, 2],
        [512, 5699, 1],
        [T, 5999, 0],
      ],
    ],
    [
      "iPhone 16 Pro",
      "16",
      "Pro",
      "pro",
      6.3,
      48,
      null,
      "5G",
      [
        [128, 4599, 2],
        [256, 4849, 1],
        [512, 5199, 0],
        [T, 5499, 0],
      ],
    ],
    [
      "iPhone 16 Plus",
      "16",
      "Plus",
      "plus",
      6.7,
      48,
      null,
      "5G",
      [
        [128, 3999, 1],
        [256, 4249, 1],
        [512, 4499, 0],
      ],
    ],
    [
      "iPhone 15 Pro Max",
      "15",
      "Pro Max",
      "max",
      6.7,
      48,
      null,
      "5G",
      [
        [256, 4199, 3],
        [512, 4499, 1],
        [T, 4799, 0],
      ],
    ],
    [
      "iPhone 15 Pro",
      "15",
      "Pro",
      "pro",
      6.1,
      48,
      null,
      "5G",
      [
        [128, 3599, 2],
        [256, 3849, 2],
        [512, 4149, 0],
        [T, 4449, 0],
      ],
    ],
    [
      "iPhone 15 Plus",
      "15",
      "Plus",
      "plus",
      6.7,
      48,
      null,
      "5G",
      [
        [128, 2899, 1],
        [256, 3149, 1],
        [512, 3449, 0],
      ],
    ],
    [
      "iPhone 15",
      "15",
      "",
      "base",
      6.1,
      48,
      null,
      "5G",
      [
        [128, 2899, 5],
        [256, 3149, 2],
        [512, 3399, 0],
      ],
    ],
    [
      "iPhone 14 Pro Max",
      "14",
      "Pro Max",
      "max",
      6.7,
      48,
      null,
      "5G",
      [
        [128, 3349, 2],
        [256, 3549, 2],
        [512, 3799, 0],
        [T, 3999, 0],
      ],
    ],
    [
      "iPhone 14 Pro",
      "14",
      "Pro",
      "pro",
      6.1,
      48,
      null,
      "5G",
      [
        [128, 2949, 2],
        [256, 3149, 1],
        [512, 3399, 0],
        [T, 3599, 0],
      ],
    ],
    [
      "iPhone 14 Plus",
      "14",
      "Plus",
      "plus",
      6.7,
      12,
      null,
      "5G",
      [
        [128, 2149, 1],
        [256, 2349, 1],
        [512, 2549, 0],
      ],
    ],
    [
      "iPhone 14",
      "14",
      "",
      "base",
      6.1,
      12,
      null,
      "5G",
      [
        [128, 2099, 4],
        [256, 2299, 2],
        [512, 2499, 0],
      ],
    ],
    [
      "iPhone 13 Pro Max",
      "13",
      "Pro Max",
      "max",
      6.7,
      12,
      null,
      "5G",
      [
        [128, 2799, 2],
        [256, 2999, 1],
        [512, 3199, 0],
        [T, 3399, 0],
      ],
    ],
    [
      "iPhone 13 Pro",
      "13",
      "Pro",
      "pro",
      6.1,
      12,
      null,
      "5G",
      [
        [128, 2499, 2],
        [256, 2699, 1],
        [512, 2899, 0],
        [T, 3099, 0],
      ],
    ],
    [
      "iPhone 13",
      "13",
      "",
      "base",
      6.1,
      12,
      null,
      "5G",
      [
        [128, 1949, 6],
        [256, 2149, 3],
        [512, 2299, 0],
      ],
    ],
    [
      "iPhone 13 mini",
      "13",
      "mini",
      "plus",
      5.4,
      12,
      null,
      "5G",
      [
        [128, 1499, 1],
        [256, 1649, 1],
        [512, 1799, 0],
      ],
    ],
    [
      "iPhone SE (3ª geração)",
      "SE",
      "3ª geração",
      "base",
      4.7,
      12,
      null,
      "5G",
      [
        [64, 999, 1],
        [128, 1149, 1],
        [256, 1299, 0],
      ],
    ],
    [
      "iPhone 12 Pro Max",
      "12",
      "Pro Max",
      "max",
      6.7,
      12,
      null,
      "5G",
      [
        [128, 2149, 1],
        [256, 2299, 1],
        [512, 2499, 0],
      ],
    ],
    [
      "iPhone 12 Pro",
      "12",
      "Pro",
      "pro",
      6.1,
      12,
      null,
      "5G",
      [
        [128, 1849, 2],
        [256, 1999, 1],
        [512, 2149, 0],
      ],
    ],
    [
      "iPhone 12",
      "12",
      "",
      "base",
      6.1,
      12,
      null,
      "5G",
      [
        [64, 1399, 3],
        [128, 1499, 3],
        [256, 1649, 0],
      ],
    ],
    [
      "iPhone 12 mini",
      "12",
      "mini",
      "plus",
      5.4,
      12,
      null,
      "5G",
      [
        [64, 1149, 1],
        [128, 1249, 1],
        [256, 1399, 0],
      ],
    ],
    [
      "iPhone SE (2ª geração)",
      "SE",
      "2ª geração",
      "base",
      4.7,
      12,
      null,
      "4G",
      [
        [64, 799, 1],
        [128, 949, 1],
        [256, 1099, 0],
      ],
    ],
    [
      "iPhone 11 Pro Max",
      "11",
      "Pro Max",
      "max",
      6.5,
      12,
      null,
      "4G",
      [
        [64, 1449, 1],
        [256, 1649, 1],
        [512, 1799, 0],
      ],
    ],
    [
      "iPhone 11 Pro",
      "11",
      "Pro",
      "pro",
      5.8,
      12,
      null,
      "4G",
      [
        [64, 1299, 1],
        [256, 1449, 0],
        [512, 1599, 0],
      ],
    ],
    [
      "iPhone 11",
      "11",
      "",
      "base",
      6.1,
      12,
      null,
      "4G",
      [
        [64, 1099, 4],
        [128, 1249, 5],
        [256, 1399, 0],
      ],
    ],
  ]),
  ...make("Samsung", false, [
    [
      "Galaxy Z Flip 8",
      "Z8",
      "Flip",
      "pro",
      6.9,
      50,
      4300,
      "5G",
      [
        [256, 9199, 1],
        [512, 10799, 0],
      ],
    ],
    [
      "Galaxy S26 Ultra",
      "S26",
      "Ultra",
      "max",
      6.9,
      200,
      5000,
      "5G",
      [
        [256, 11999, 2],
        [512, 13099, 1],
      ],
    ],
    [
      "Galaxy S26+",
      "S26",
      "Plus",
      "plus",
      6.7,
      50,
      4900,
      "5G",
      [
        [256, 9699, 1],
        [512, 11299, 0],
      ],
    ],
    [
      "Galaxy S26",
      "S26",
      "",
      "base",
      6.3,
      50,
      4300,
      "5G",
      [
        [256, 7799, 3],
        [512, 9399, 1],
      ],
    ],
    ["Galaxy S26 FE", "S26", "FE", "pro", 6.7, 50, 4900, "5G", [[256, 6299, 2]]],
    ["Galaxy S25 Ultra", "S25", "Ultra", "max", 6.9, 200, 5000, "5G", [[256, 10499, 1]]],
    [
      "Galaxy A57 5G",
      "A57",
      "",
      "pro",
      6.7,
      50,
      5000,
      "5G",
      [
        [128, 3799, 3],
        [256, 4299, 2],
      ],
    ],
    [
      "Galaxy A37 5G",
      "A37",
      "",
      "base",
      6.7,
      50,
      5000,
      "5G",
      [
        [128, 3499, 4],
        [256, 3899, 3],
      ],
    ],
    [
      "Galaxy A27 5G",
      "A27",
      "",
      "plus",
      6.7,
      50,
      5000,
      "5G",
      [
        [128, 2549, 5],
        [256, 3249, 3],
      ],
    ],
    [
      "Galaxy A17 5G",
      "A17",
      "",
      "base",
      6.7,
      50,
      5000,
      "5G",
      [
        [128, 1999, 8],
        [256, 2749, 4],
      ],
    ],
    ["Galaxy A26 5G", "A26", "", "pro", 6.7, 50, 5000, "5G", [[256, 2399, 3]]],
    [
      "Galaxy A17",
      "A17",
      "4G",
      "max",
      6.7,
      50,
      5000,
      "4G",
      [
        [128, 1499, 6],
        [256, 2099, 3],
      ],
    ],
    ["Galaxy A08", "A08", "", "base", 6.7, 50, 6000, "4G", [[128, 1399, 6]]],
    ["Galaxy A07", "A07", "4G", "pro", 6.7, 50, 5000, "4G", [[128, 1099, 8]]],
    [
      "Galaxy A07 5G",
      "A07",
      "",
      "plus",
      6.7,
      50,
      6000,
      "5G",
      [
        [128, 1399, 7],
        [256, 1599, 3],
      ],
    ],
  ]),
  ...make("Motorola", false, [
    ["Motorola Razr 70 Ultra", "70", "Razr Ultra", "max", 7, 50, 5000, "5G", [[512, 8999, 1]]],
    ["Motorola Razr 70", "70", "Razr", "pro", 6.9, 50, 4800, "5G", [[256, 4499, 1]]],
    [
      "Motorola Edge 70 Pro",
      "70",
      "Edge Pro",
      "max",
      6.8,
      50,
      6500,
      "5G",
      [
        [256, 3499, 2],
        [512, 4299, 1],
      ],
    ],
    [
      "Motorola Edge 70",
      "70",
      "Edge",
      "base",
      6.7,
      50,
      4800,
      "5G",
      [
        [256, 3669, 2],
        [512, 4999, 1],
      ],
    ],
    ["Motorola Edge 70 Fusion", "70", "Edge Fusion", "plus", 6.8, 50, 5200, "5G", [[256, 2219, 4]]],
    ["Motorola Edge 60 Fusion", "60", "Edge Fusion", "pro", 6.7, 50, 5200, "5G", [[256, 2439, 3]]],
    ["Moto G Max 5G", "G", "Max", "max", 6.8, 200, 5200, "5G", [[256, 2779, 2]]],
    ["Moto G86 5G", "G86", "", "pro", 6.7, 50, 5200, "5G", [[256, 2219, 3]]],
    ["Moto G77", "G77", "", "base", 6.8, 108, null, "5G", [[256, 2439, 3]]],
    [
      "Moto G67",
      "G67",
      "",
      "plus",
      6.8,
      50,
      5200,
      "5G",
      [
        [128, 1439, 4],
        [256, 1889, 3],
      ],
    ],
    ["Moto G47", "G47", "", "base", 6.7, 50, 5200, "5G", [[128, 1329, 5]]],
    [
      "Moto G35 5G",
      "G35",
      "",
      "pro",
      6.7,
      50,
      5000,
      "5G",
      [
        [128, 999, 6],
        [256, 1329, 3],
      ],
    ],
    [
      "Moto G37 5G",
      "G37",
      "",
      "max",
      6.7,
      50,
      5200,
      "5G",
      [
        [64, 999, 5],
        [128, 1099, 6],
      ],
    ],
    [
      "Moto G17",
      "G17",
      "",
      "plus",
      6.7,
      50,
      5200,
      "4G",
      [
        [128, 1099, 6],
        [256, 1329, 4],
      ],
    ],
    [
      "Moto G06",
      "G06",
      "",
      "base",
      6.9,
      50,
      5200,
      "4G",
      [
        [64, 779, 8],
        [128, 999, 7],
        [256, 1199, 4],
      ],
    ],
  ]),
  ...make("Xiaomi", false, [
    ["Poco F8 Pro", "F8", "Pro", "max", 6.6, 50, 6210, "5G", [[256, 7599, 1]]],
    ["Poco X8 Pro", "X8", "Pro", "pro", 6.6, 50, 6500, "5G", [[512, 6999, 2]]],
    ["Redmi Note 15 Pro+ 5G", "15", "Note Pro+", "max", 6.8, 200, 6500, "5G", [[256, 4799, 2]]],
    [
      "Redmi Note 15 Pro 5G",
      "15",
      "Note Pro",
      "pro",
      6.8,
      200,
      6580,
      "5G",
      [
        [256, 4199, 3],
        [512, 4499, 2],
      ],
    ],
    ["Redmi Note 15", "15", "Note", "base", 6.8, 108, 6000, "4G", [[256, 2799, 5]]],
    ["Poco X7 Pro", "X7", "Pro", "max", 6.67, 50, 6000, "5G", [[256, 2399, 3]]],
    ["Redmi Note 14 5G", "14", "Note 5G", "pro", 6.67, 108, 5110, "5G", [[256, 1889, 5]]],
    ["Redmi Note 14", "14", "Note", "plus", 6.67, 108, 5500, "4G", [[256, 1519, 6]]],
    ["Redmi 15C", "15C", "", "plus", 6.9, 50, 6000, "4G", [[256, 1899, 6]]],
    ["Poco C85", "C85", "", "base", 6.9, 50, 6000, "4G", [[256, 1899, 4]]],
    ["Poco C75", "C75", "", "plus", 6.88, 50, 5160, "4G", [[256, 1139, 6]]],
    ["Redmi A3", "A3", "", "base", 6.71, 8, 5000, "4G", [[128, 899, 8]]],
  ]),
  ...make("Realme", false, [
    [
      "Realme C100x",
      "100",
      "C100x",
      "plus",
      6.8,
      50,
      8000,
      "4G",
      [
        [128, 1139, 5],
        [256, 1769, 2],
      ],
    ],
    ["Realme C85", "C85", "Realme", "base", 6.8, 50, 7000, "4G", [[256, 1589, 4]]],
  ]),
  ...make("Infinix", false, [["Infinix Hot 70", "70", "Hot", "plus", 6.78, 50, 6000, "4G", [[256, 1329, 5]]]]),
  ...make("Tecno", false, [["Tecno Spark Go 3", "3", "Spark Go", "base", 6.75, 13, 5000, "4G", [[128, 1199, 4]]]]),
  ...make("Oppo", false, [
    ["Oppo A6", "A6", "", "plus", 6.75, 50, 7000, "4G", [[256, 1559, 3]]],
    ["Oppo A6k", "A6k", "", "plus", 6.75, 50, 6100, "4G", [[256, 1499, 4]]],
    ["Oppo A6t", "A6t", "", "base", 6.75, 13, 6500, "4G", [[128, 899, 6]]],
  ]),
  ...make("Honor", false, [
    ["Honor X7d", "X7d", "", "plus", 6.77, 108, 6500, "4G", [[256, 1599, 3]]],
    ["Honor X5b Plus", "X5b", "Plus", "base", 6.56, 50, 5200, "4G", [[256, 1399, 4]]],
  ]),
];

export const kinds = ["Capinhas", "Películas", "Carga", "Áudio", "Outros"] as const;
export type Kind = (typeof kinds)[number];
export const arts = ["case", "clear", "armor", "film", "privacy", "lens", "plug", "cable", "car", "bank", "buds", "mount", "card", "speaker"] as const;
export type Art = (typeof arts)[number];
type Good = Priced & { slug: string; kind: Kind; name: string; note: string; art: Art; warranty: number; stock: number };
export type Accessory = Good & {
  /** produto que reúne as variações; slug aponta para esta variação */
  product: string;
  sku: string;
  attrs: Attrs;
  color: string | null;
  photos: string[];
  /** fichas dos aparelhos em que o encaixe foi confirmado */
  fits: { id: string; name: string }[];
  pending: boolean;
};

const acc = (kind: Kind, name: string, note: string, art: Art, price: number, stock: number): Good => ({
  slug: slugify(name),
  kind,
  name,
  note,
  art,
  warranty: 0,
  price,
  stock,
});

export const accessories: Good[] = [
  acc("Capinhas", "Capinha de silicone", "Toque macio, várias cores", "case", 49.9, 40),
  acc("Capinhas", "Capinha transparente", "Deixa a cor do aparelho à mostra", "clear", 39.9, 35),
  acc("Capinhas", "Capinha anti-impacto", "Cantos reforçados", "armor", 59.9, 28),
  acc("Películas", "Película de vidro 3D", "Cobre a tela até a borda", "film", 29.9, 60),
  acc("Películas", "Película de privacidade", "Escurece a tela para quem olha de lado", "privacy", 49.9, 25),
  acc("Películas", "Película de câmera", "Protege o vidro das lentes", "lens", 29.9, 30),
  acc("Carga", "Carregador USB-C 20 W", "Tomada, compatível com iPhone e Android", "plug", 99.9, 18),
  acc("Carga", "Carregador Apple USB-C 20 W", "Original Apple", "plug", 219, 5),
  acc("Carga", "Cabo USB-C", "1 metro, USB-C nas duas pontas", "cable", 39.9, 32),
  acc("Carga", "Cabo USB-C para Lightning", "1 metro, para iPhone 14 e anteriores", "cable", 49.9, 22),
  acc("Carga", "Carregador veicular", "Duas saídas", "car", 59.9, 14),
  acc("Carga", "Bateria portátil 10.000 mAh", "Entrada e saída USB-C", "bank", 189.9, 9),
  acc("Áudio", "Fone Bluetooth", "Sem fio, com estojo de recarga", "buds", 119.9, 12),
  acc("Áudio", "Redmi Buds 6 Play", "Sem fio, com estojo de recarga", "buds", 149, 7),
  acc("Áudio", "Galaxy Buds 4", "Sem fio, com estojo de recarga", "buds", 1599, 2),
  acc("Áudio", "AirPods 4 com cancelamento de ruído", "Sem fio, com estojo de recarga", "buds", 1499, 2),
  acc("Áudio", "Caixa de som Bluetooth", "Portátil", "speaker", 149.9, 6),
  acc("Outros", "Suporte veicular", "Fixa na saída de ar", "mount", 49.9, 16),
  acc("Outros", "Cartão de memória 128 GB", "Para aparelhos com entrada microSD", "card", 79.9, 11),
];

export const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: Number.isInteger(v) ? 0 : 2 });
export const stockText = (n: number, pending = false) => (n > 1 ? `${n} em estoque` : n === 1 ? "Última unidade" : pending ? "Confirme na loja" : "Sob encomenda");
export const condition = (p: Phone) => (p.used ? "Seminovo" : "Novo");
