/** Um ambiente: luz e fundo, cor do aparelho e das teclas. */
export type Look = {
  /** cores do fundo: centro, borda, feixe de luz; `shade` é a sombra no chão */
  field: { center: string; edge: string; beam: string; beamPower: number; shade: number };
  body: { frame: string; back: string; logo: string };
  /** `hit` é a tecla-título do ambiente, a única verde */
  keys: { cap: string; print: string; hit: string };
  /** luz do estúdio, luz principal, luz que varre o metal, poeira e cor das faíscas */
  light: { room: number; key: number; sweep: number; dust: number; spark: string };
};

/** verde da marca, já compensado para a luz do estúdio */
export const LEO = "#6b9c35";

/** No teclado do telefone, L-E-O se disca 5-3-6. Cada tecla abre um mundo. */
export type World = Look & {
  digit: string;
  letters: string;
  /** posição da letra de LEO dentro de `letters` */
  hit: number;
  name: string;
  title: [string, string];
  text: string;
  cta: string;
  /** página do botão; sem ela, o botão abre o WhatsApp com `message` */
  href?: string;
  message?: string;
};

export const worlds: World[] = [
  {
    digit: "5",
    letters: "JKL",
    hit: 2,
    name: "Leve o novo",
    title: ["Leve", "o novo."],
    text: "Smartphones e acessórios para escolher com calma, na tela ou no balcão.",
    cta: "Ver os aparelhos",
    href: "/catalogo",
    field: { center: "#565d59", edge: "#0b0d0c", beam: "#ffffff", beamPower: 0.5, shade: 0.55 },
    body: { frame: "#dfe3e1", back: "#8d9390", logo: "#11130f" },
    keys: { cap: "#343a37", print: "#f7f9f4", hit: LEO },
    light: { room: 1.05, key: 2.1, sweep: 16, dust: 0.5, spark: "#ffffff" },
  },
  {
    digit: "3",
    letters: "DEF",
    hit: 1,
    name: "Entregue o usado",
    title: ["Entregue", "o usado."],
    text: "Conte qual aparelho você tem hoje e como ele está. A loja responde com o valor.",
    cta: "Avaliar meu aparelho",
    href: "/avaliar",
    field: { center: "#2f3532", edge: "#040504", beam: "#ffffff", beamPower: 0.42, shade: 0.42 },
    body: { frame: "#eef0ee", back: "#cfd4d1", logo: "#11130f" },
    keys: { cap: "#e9ece8", print: "#11130f", hit: LEO },
    light: { room: 1, key: 1.8, sweep: 18, dust: 0.75, spark: "#c9f58a" },
  },
  {
    digit: "6",
    letters: "MNO",
    hit: 2,
    name: "Olhe de perto",
    title: ["Olhe", "de perto."],
    text: "Segure, gire, compare. Na loja física, cada detalhe fica ao alcance da mão.",
    cta: "Combinar uma visita",
    message: "Olá, LeoCell! Quero visitar a loja.",
    field: { center: "#7b827e", edge: "#171a18", beam: "#ffffff", beamPower: 0.4, shade: 0 },
    body: { frame: "#c9cdcb", back: "#1f2321", logo: "#eef2ea" },
    keys: { cap: "#e9ece8", print: "#11130f", hit: LEO },
    light: { room: 1.15, key: 2.1, sweep: 5, dust: 0, spark: "#c9f58a" },
  },
];

/** Trechos do scroll em que cada mundo fica parado; entre eles acontece a transição. */
export const HOLDS: [number, number][] = [
  [0, 0.16],
  [0.42, 0.58],
  [0.86, 1],
];

/** Mundo marcado nas teclas e mundo cujo texto está visível (-1 durante a troca). */
export function readWorld(p: number) {
  const from = Math.min(Math.floor(p), HOLDS.length - 1);
  const t = p - from;
  return { world: t > 0.36 ? from + 1 : from, text: t < 0.26 ? from : t > 0.52 ? from + 1 : -1 };
}

/** progresso do scroll (0..1) → posição contínua entre paradas (0..n-1) */
export function track(s: number, holds: [number, number][]) {
  for (let i = 0; i < holds.length; i++) {
    if (s <= holds[i][1]) {
      if (s >= holds[i][0] || i === 0) return i;
      const a = holds[i - 1][1];
      return i - 1 + (s - a) / (holds[i][0] - a);
    }
  }
  return holds.length - 1;
}

/** o caminho de volta: parada (0..n-1, com fração entre paradas) → progresso do scroll */
export function seek(p: number, holds: [number, number][]) {
  const i = Math.min(Math.floor(p), holds.length - 1);
  if (p === i) return i === 0 ? 0 : (holds[i][0] + holds[i][1]) / 2;
  return holds[i][1] + (holds[i + 1][0] - holds[i][1]) * (p - i);
}
