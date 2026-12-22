/**
 * Estado mutável da cena, escrito pelo GSAP e lido a cada quadro pelo Three.
 * Fica fora do React de propósito: nenhum quadro de animação causa re-render.
 */
export const stage = {
  /** progresso do scroll no palco, 0..1 */
  scroll: 0,
  /** entrada do aparelho depois da abertura, 0..1 */
  enter: 0,
  /** giro dado pela pessoa, em radianos */
  yaw: 0,
  dragging: false,
  pointerX: 0,
  pointerY: 0,
};
