import { worlds, type Look } from "./worlds";

/** Acabamentos ilustrativos. Cada um traz o próprio ambiente. */
export const finishes: (Look & { name: string; swatch: string })[] = [
  { ...worlds[0], name: "Verde", swatch: "#6fb42a" },
  { ...worlds[1], name: "Grafite", swatch: "#4b504e" },
  { ...worlds[2], field: { ...worlds[2].field, shade: 0.16 }, light: { ...worlds[2].light, sweep: 3 }, name: "Branco", swatch: "#f7f9f4" },
  {
    name: "Preto",
    swatch: "#121412",
    tone: "ink",
    field: { center: "#dde3d9", edge: "#98a195", beam: "#ffffff", beamPower: 0.5, shade: 0.42 },
    body: { frame: "#2a2d2b", back: "#0c0d0c", logo: "#eef2ea" },
    keys: { cap: "#97d846", print: "#11130f" },
    light: { room: 1.25, key: 2.6, sweep: 9, dust: 0.2, spark: "#ffffff" },
  },
];

/** Formatos desenhados para este site; nenhum reproduz um aparelho à venda. */
export const models = [
  { name: "Clássico", slug: "classico", finish: 0 },
  { name: "Dobrável", slug: "dobravel", finish: 1 },
  { name: "Compacto", slug: "compacto", finish: 2 },
];
