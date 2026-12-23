import { LEO, type Look } from "./worlds";

const dark = { cap: "#343a37", print: "#f7f9f4", hit: LEO };
const silver = { cap: "#e9ece8", print: "#11130f", hit: LEO };

/** Acabamentos ilustrativos. Cada um traz o próprio ambiente. */
export const finishes: (Look & { name: string; swatch: string })[] = [
  {
    name: "Verde",
    swatch: "#6fb42a",
    field: { center: "#4a514d", edge: "#0b0d0c", beam: "#ffffff", beamPower: 0.45, shade: 0.5 },
    body: { frame: "#a4e05a", back: "#3c7016", logo: "#eef2ea" },
    keys: dark,
    light: { room: 1.15, key: 2.6, sweep: 4, dust: 0.5, spark: "#ffffff" },
  },
  {
    name: "Grafite",
    swatch: "#4b504e",
    field: { center: "#7b827e", edge: "#171a18", beam: "#ffffff", beamPower: 0.45, shade: 0.42 },
    body: { frame: "#c9cdcb", back: "#3b3e3e", logo: "#eef2ea" },
    keys: silver,
    light: { room: 1, key: 1.7, sweep: 16, dust: 0.4, spark: "#c9f58a" },
  },
  {
    name: "Branco",
    swatch: "#f7f9f4",
    field: { center: "#3b413e", edge: "#070908", beam: "#ffffff", beamPower: 0.45, shade: 0.5 },
    body: { frame: "#ffffff", back: "#f3f4f3", logo: "#3c423b" },
    keys: dark,
    light: { room: 1.35, key: 2.3, sweep: 3, dust: 0.5, spark: "#ffffff" },
  },
  {
    name: "Preto",
    swatch: "#121412",
    field: { center: "#8a918d", edge: "#1f2321", beam: "#ffffff", beamPower: 0.45, shade: 0.42 },
    body: { frame: "#2a2d2b", back: "#0c0d0c", logo: "#eef2ea" },
    keys: silver,
    light: { room: 1.25, key: 2.6, sweep: 9, dust: 0.2, spark: "#ffffff" },
  },
];

/** Formatos desenhados para este site; nenhum reproduz um aparelho à venda. */
export const models = [
  { name: "Clássico", slug: "classico", finish: 2 },
  { name: "Dobrável", slug: "dobravel", finish: 1 },
  { name: "Compacto", slug: "compacto", finish: 0 },
];
