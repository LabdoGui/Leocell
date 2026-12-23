/**
 * Estado mutável da cena, escrito pelo GSAP e lido a cada quadro pelo Three.
 * Fica fora do React de propósito: nenhum quadro de animação causa re-render.
 */
export const stage = {
  /** 0 = abertura (5-3-6), 1 = por dentro + estúdio. Troca enquanto o teclado cobre a tela. */
  room: 0,
  /** leva o canvas para a sala atual; quem o cria preenche */
  place: null as (() => void) | null,
  /** progresso do scroll na abertura, 0..1 */
  scroll: 0,
  /** progresso do scroll em "por dentro", até o estúdio chegar, 0..1 */
  inside: 0,
  /** entrada do aparelho depois da abertura, 0..1 */
  enter: 0,

  /** giro e inclinação dados pela pessoa, em radianos; `spin` é a inércia */
  yaw: 0,
  pitch: 0,
  spin: 0,
  dragging: false,
  /** último toque, em ms: depois de um tempo parado o aparelho volta a girar sozinho */
  touched: 0,
  pointerX: 0,
  pointerY: 0,

  /** estúdio: formato, dobra (1 = fechado), aproximação e troca de acabamento */
  model: 0,
  fold: 0,
  zoom: 0,
  finishFrom: 0,
  finish: 0,
  tint: 1,
  /** faíscas da troca de formato, 0..1 */
  burst: 1,

  /** etiqueta HTML que acompanha a parte em foco */
  tag: null as HTMLElement | null,
};

/** Registra um toque da pessoa: adia o giro automático (ou o desliga, para quem pediu menos movimento). */
export function touch() {
  stage.touched = matchMedia("(prefers-reduced-motion: reduce)").matches ? Infinity : performance.now();
}
