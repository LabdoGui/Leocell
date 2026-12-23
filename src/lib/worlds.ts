export type Tone = "ink" | "paper";

/** Um ambiente: luz e fundo, cor do aparelho e das teclas. */
export type Look = {
  tone: Tone;
  /** cores do fundo: centro, borda, feixe de luz; `shade` é a sombra no chão */
  field: { center: string; edge: string; beam: string; beamPower: number; shade: number };
  body: { frame: string; back: string; logo: string };
  keys: { cap: string; print: string };
  /** luz do estúdio, luz principal, luz que varre o metal, poeira e cor das faíscas */
  light: { room: number; key: number; sweep: number; dust: number; spark: string };
};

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
    tone: "ink",
    field: { center: "#97d846", edge: "#64a622", beam: "#f1ffd0", beamPower: 0.42, shade: 0.42 },
    body: { frame: "#a4e05a", back: "#3c7016", logo: "#eef2ea" },
    keys: { cap: "#f7f9f4", print: "#11130f" },
    light: { room: 1.15, key: 2.6, sweep: 4, dust: 0.5, spark: "#ffffff" },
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
    tone: "paper",
    field: { center: "#454b48", edge: "#0c0e0d", beam: "#dff5c4", beamPower: 0.62, shade: 0.42 },
    body: { frame: "#c9cdcb", back: "#3b3e3e", logo: "#eef2ea" },
    keys: { cap: "#74b62c", print: "#11130f" },
    light: { room: 1, key: 1.7, sweep: 16, dust: 0.75, spark: "#c9f58a" },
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
    tone: "ink",
    field: { center: "#ffffff", edge: "#d3d9d0", beam: "#ffffff", beamPower: 0.35, shade: 0 },
    body: { frame: "#ffffff", back: "#f3f4f3", logo: "#3c423b" },
    keys: { cap: "#1b1e1c", print: "#f7f9f4" },
    light: { room: 1.35, key: 2.3, sweep: 0, dust: 0, spark: "#74b62c" },
  },
];

/** Trechos do scroll em que cada mundo fica parado; entre eles acontece a transição. */
export const HOLDS: [number, number][] = [
  [0, 0.16],
  [0.42, 0.58],
  [0.86, 1],
];

/** Mundo que manda na cor da interface e mundo cujo texto está visível (-1 durante a troca). */
export function readWorld(p: number) {
  const from = Math.min(Math.floor(p), HOLDS.length - 1);
  const t = p - from;
  return { tone: t > 0.36 ? from + 1 : from, text: t < 0.26 ? from : t > 0.52 ? from + 1 : -1 };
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
