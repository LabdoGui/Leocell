import { LOGO_VIEWBOX, logoPaths, mascotPaths } from "./logo-paths";

export const mascotColors = { sil: "#11130f", skin: "#fec3b4", green: "#74b62c", shorts: "#e8e8e8", white: "#ffffff", lines: "#2a3320" };

/** Desenha a marca uma única vez na página; todo o resto a reutiliza com <use>. */
export function LogoDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        <g id="lc-leo" fillRule="evenodd">
          <path d={logoPaths.leo} />
          <path d={logoPaths.leoLine} fill="#8cc63f" />
        </g>
        <g id="lc-cell" fillRule="evenodd">
          <path d={logoPaths.cell} />
          <path d={logoPaths.cellLine} fill="#8cc63f" />
        </g>
        <path id="lc-telecom" d={logoPaths.telecom} fillRule="evenodd" />
        <path id="lc-mark" d={logoPaths.mark} fillRule="evenodd" />
        <g id="lc-mascote" fillRule="evenodd">
          {(Object.keys(mascotColors) as (keyof typeof mascotColors)[]).map((k) => (
            <path key={k} id={`lc-m-${k}`} d={mascotPaths[k]} fill={mascotColors[k]} />
          ))}
        </g>
      </defs>
    </svg>
  );
}

/** Logo oficial: letras na cor do texto (preta ou branca, como no arquivo da loja), contorno sempre verde. */
export function Logo({ className, title = "LeoCell Telecom" }: { className?: string; title?: string }) {
  return (
    <svg viewBox={`0 0 ${LOGO_VIEWBOX.w} ${LOGO_VIEWBOX.h}`} className={className} role="img" aria-label={title}>
      <g fill="currentColor">
        <use href="#lc-leo" />
        <use href="#lc-cell" />
        <use href="#lc-telecom" />
        <use href="#lc-mark" />
      </g>
    </svg>
  );
}

/** Só o mascote. */
export function Mascot({ className }: { className?: string }) {
  return (
    <svg viewBox="284 4 164 288" className={className} role="img" aria-label="Mascote da LeoCell correndo com um celular na mão">
      <use href="#lc-mascote" />
    </svg>
  );
}
