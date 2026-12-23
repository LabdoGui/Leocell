import { LOGO_VIEWBOX, logoPaths } from "./logo-paths";

/** Pinta a logo oficial num canvas, com `width` de largura a partir de 0,0. Sem `line`, o contorno é recortado. */
export function paintLogo(g: CanvasRenderingContext2D, width: number, ink: string, line?: string) {
  const { leo, cell, telecom, leoLine, cellLine } = logoPaths;
  g.save();
  g.scale(width / LOGO_VIEWBOX.w, width / LOGO_VIEWBOX.w);
  g.fillStyle = ink;
  for (const d of [leo, cell, telecom]) g.fill(new Path2D(d), "evenodd");
  if (line) g.fillStyle = line;
  else g.globalCompositeOperation = "destination-out";
  for (const d of [leoLine, cellLine]) g.fill(new Path2D(d), "evenodd");
  g.restore();
}
