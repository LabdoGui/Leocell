import { LEO, type Look } from "./worlds";

/** Partes mostradas na vista explodida. As dicas valem para qualquer smartphone usado. */
export const parts = [
  { name: "Tela", the: "a tela", tip: "Com o brilho no máximo, passe o dedo por toda a superfície. Manchas, linhas e áreas sem toque aparecem na hora." },
  { name: "Estrutura", the: "a estrutura", tip: "Apoie o aparelho com a tela para baixo em uma mesa plana. Se ele balançar, a estrutura pode estar torta." },
  { name: "Placa", the: "a placa", tip: "Faça uma chamada, ligue o Wi-Fi, o Bluetooth e a localização. Falha na placa costuma custar caro para consertar." },
  { name: "Bateria", the: "a bateria", tip: "Procure a saúde da bateria nos ajustes. Se a tampa estiver estufada, não use nem carregue o aparelho." },
  { name: "Câmeras", the: "as câmeras", tip: "Fotografe um texto impresso com cada lente. Foco que treme ou mancha sempre no mesmo lugar indica defeito." },
  { name: "Tampa", the: "a tampa", tip: "Olhe de perto a borda das lentes e a cor. Trincas ou tons diferentes podem indicar queda ou peça trocada." },
];

/** Altura da seção em svh. O último trecho, de 100svh, é a passagem para o estúdio. */
export const INSIDE_HEIGHT = 640;
/** Paradas: fechado, seis partes, fechado de novo, estúdio. */
export const INSIDE_HOLDS = (
  [
    [0, 30],
    [85, 130],
    [160, 205],
    [235, 280],
    [310, 355],
    [385, 430],
    [460, 505],
    [540, 556],
    [632, 640],
  ] as [number, number][]
).map(([a, b]) => [a / INSIDE_HEIGHT, b / INSIDE_HEIGHT] as [number, number]);

export const insideLook: Look = {
  field: { center: "#4a514d", edge: "#090b0a", beam: "#ffffff", beamPower: 0.45, shade: 0.4 },
  body: { frame: "#d5dad5", back: "#b9bfbb", logo: "#11130f" },
  keys: { cap: "#343a37", print: "#f7f9f4", hit: LEO },
  light: { room: 1.1, key: 2.4, sweep: 9, dust: 0.6, spark: "#c9f58a" },
};
