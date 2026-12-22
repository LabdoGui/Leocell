/** No teclado do telefone, L-E-O se disca 5-3-6. Cada tecla abre um mundo. */
export type World = {
  digit: string;
  letters: string;
  /** posição da letra de LEO dentro de `letters` */
  hit: number;
  name: string;
  title: [string, string];
  text: string;
  cta: string;
  message: string;
  tone: "ink" | "paper";
  /** cores do fundo: centro, borda, feixe de luz */
  field: { center: string; edge: string; beam: string; beamPower: number };
  body: { frame: string; back: string };
  keys: { cap: string; print: string };
};

export const worlds: World[] = [
  {
    digit: "5",
    letters: "JKL",
    hit: 2,
    name: "Leve o novo",
    title: ["Leve", "o novo."],
    text: "Smartphones e acessórios para escolher com calma, na tela ou no balcão.",
    cta: "Pedir pelo WhatsApp",
    message: "Olá, LeoCell! Quero ver os smartphones disponíveis.",
    tone: "ink",
    field: { center: "#97d846", edge: "#64a622", beam: "#f1ffd0", beamPower: 0.42 },
    body: { frame: "#a4e05a", back: "#3c7016" },
    keys: { cap: "#f7f9f4", print: "#11130f" },
  },
  {
    digit: "3",
    letters: "DEF",
    hit: 1,
    name: "Entregue o usado",
    title: ["Entregue", "o usado."],
    text: "Conte qual aparelho você tem hoje. A avaliação começa por uma conversa.",
    cta: "Avaliar meu aparelho",
    message: "Olá, LeoCell! Quero avaliar meu celular usado.",
    tone: "paper",
    field: { center: "#454b48", edge: "#0c0e0d", beam: "#dff5c4", beamPower: 0.62 },
    body: { frame: "#c9cdcb", back: "#3b3e3e" },
    keys: { cap: "#74b62c", print: "#11130f" },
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
    field: { center: "#ffffff", edge: "#d3d9d0", beam: "#ffffff", beamPower: 0.35 },
    body: { frame: "#ffffff", back: "#f3f4f3" },
    keys: { cap: "#1b1e1c", print: "#f7f9f4" },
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

/** progresso do scroll (0..1) → posição contínua entre mundos (0..2) */
export function worldAt(s: number) {
  for (let i = 0; i < HOLDS.length; i++) {
    if (s <= HOLDS[i][1]) {
      if (s >= HOLDS[i][0] || i === 0) return i;
      const a = HOLDS[i - 1][1];
      return i - 1 + (s - a) / (HOLDS[i][0] - a);
    }
  }
  return HOLDS.length - 1;
}
