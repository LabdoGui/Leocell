import { insideLook, INSIDE_HOLDS } from "@/lib/inside";
import { finishes } from "@/lib/models";
import { stage } from "@/lib/stage";
import { HOLDS, track, worlds, type Look } from "@/lib/worlds";

export const ease = (t: number) => t * t * (3 - 2 * t);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export type Vec3 = [number, number, number];
/** Afastamento, no eixo da espessura, de cada camada do aparelho aberto. */
export type Gaps = [tela: number, estrutura: number, placa: number, bateria: number, cameras: number, bobina: number, tampa: number];
export const CLOSED: Gaps = [0, 0, 0, 0, 0, 0, 0];

export type Shot = {
  pos: Vec3;
  rot: Vec3;
  distance: number;
  /** ponto do aparelho seguido pela câmera (com a camada a que pertence); sem ele, `aim` é absoluto */
  follow?: { at: Vec3; layer?: number };
  aim: Vec3;
  gaps?: Gaps;
  /** quanto o aparelho flutua */
  calm?: number;
  /** arranjo das teclas soltas, abertura e tamanho */
  keys: { set: 0 | 1 | 2 | 3; reach: number; size: number };
};

const PI = Math.PI;
export const LENS: Vec3 = [0, 0.94, -0.185];
/** Primeira parada de "por dentro" e parada do estúdio na lista de poses. */
export const INSIDE = 3;
export const STUDIO = INSIDE + INSIDE_HOLDS.length - 1;

const away = { set: 1, reach: 2.6, size: 0 } as const;
const still: Vec3 = [0, 0, 0];
// deslocamento da mira para que o assunto caia no foco do cenário: à direita na tela larga, no alto em pé
const right = (d: number): Vec3 => [-0.164 * d, 0, 0];
const high = (d: number): Vec3 => [0, -0.082 * d, 0];

/** Pose do aparelho e da câmera em cada parada: três mundos, "por dentro" (8) e estúdio. */
export const shots: { wide: Shot[]; tall: Shot[] } = {
  wide: [
    { pos: [0.92, 0.12, 0], rot: [0.05, -0.5, 0.1], distance: 8.7, aim: still, keys: { set: 0, reach: 1, size: 1 } },
    { pos: [1.02, 0.12, 0], rot: [0.12, PI + 0.55, -0.16], distance: 8.7, aim: still, keys: { set: 1, reach: 1, size: 1 } },
    { pos: [0.95, 0, 0], rot: [-0.16, PI + 0.32, -0.2], distance: 2.45, follow: { at: LENS }, aim: [-0.4, 0.04, 0], calm: 0.25, keys: { set: 2, reach: 1, size: 1 } },

    { pos: [0.95, 0, 0], rot: [0.05, -0.5, 0.08], distance: 8.9, aim: still, keys: { set: 3, reach: 1, size: 1 } },
    { pos: [1.2, 0, 0], rot: [0.16, 0.84, -0.06], distance: 9.7, aim: still, gaps: [1.55, 0.6, 0.02, -0.18, -0.34, -0.75, -1.25], calm: 0.6, keys: away },
    { pos: [1.35, 0, 0], rot: [0.2, 0.62, -0.08], distance: 8.8, aim: still, gaps: [4.4, 0.75, -0.55, -0.7, -0.85, -1.25, -1.7], calm: 0.6, keys: away },
    { pos: [1.2, 0, 0], rot: [0.16, PI + 0.5, -0.08], distance: 4.6, follow: { at: [0, 0.4, -0.03], layer: 2 }, aim: right(5.3), gaps: [1.25, 0.72, 0, 0.35, 0.32, -2.6, -3.4], calm: 0.4, keys: away },
    { pos: [1.2, 0, 0], rot: [0.12, PI + 0.58, -0.1], distance: 5.4, follow: { at: [0, -0.52, -0.05], layer: 3 }, aim: right(6), gaps: [1.25, 0.8, 0.4, -0.15, 0.42, -2.6, -3.4], calm: 0.4, keys: away },
    { pos: [1.2, 0, 0], rot: [0.02, PI + 0.38, -0.1], distance: 3.9, follow: { at: [0, 0.94, -0.12], layer: 4 }, aim: right(4.8), gaps: [1, 0.6, 0.4, 0.34, -0.2, -2.8, -3.6], calm: 0.3, keys: away },
    { pos: [1.2, 0, 0], rot: [0.14, PI + 0.8, -0.08], distance: 9.6, aim: still, gaps: [1.35, 0.85, 0.42, 0.28, 0.12, -0.45, -1.35], calm: 0.6, keys: away },
    { pos: [0.95, 0, 0], rot: [0.08, PI + 0.5, -0.1], distance: 8.7, aim: still, keys: { set: 3, reach: 1, size: 1 } },

    { pos: [1.08, 0.3, 0], rot: [0.05, PI * 2 - 0.5, 0.07], distance: 10.4, aim: still, keys: { set: 3, reach: 1.08, size: 1.05 } },
  ],
  tall: [
    { pos: [0, 1.05, 0], rot: [0.05, -0.44, 0.1], distance: 13.8, aim: still, keys: { set: 0, reach: 1, size: 1 } },
    { pos: [0, 1.05, 0], rot: [0.12, PI + 0.52, -0.15], distance: 13.8, aim: still, keys: { set: 1, reach: 1, size: 1 } },
    { pos: [0, 1.2, 0], rot: [-0.16, PI + 0.32, -0.16], distance: 4.9, follow: { at: LENS }, aim: [0.05, -0.34, 0], calm: 0.25, keys: { set: 2, reach: 1, size: 1 } },

    { pos: [0, 1.2, 0], rot: [0.05, -0.46, 0.08], distance: 15, aim: still, keys: { set: 3, reach: 1, size: 0.95 } },
    { pos: [0, 1.15, 0], rot: [-0.98, 0, 0.6], distance: 14.4, aim: still, gaps: [1.15, 0.5, 0.05, -0.12, -0.25, -0.6, -1], calm: 0.6, keys: away },
    { pos: [0, 0.85, 0], rot: [-0.86, 0, 0.5], distance: 14, aim: still, gaps: [3.2, 0.55, -0.45, -0.6, -0.72, -1.05, -1.4], calm: 0.6, keys: away },
    { pos: [0, 1.2, 0], rot: [-0.5, PI, 0.24], distance: 11, follow: { at: [0, 0.4, -0.03], layer: 2 }, aim: high(11.6), gaps: [1.6, 0.9, 0, 0.35, 0.3, -5.6, -6.6], calm: 0.4, keys: away },
    { pos: [0, 1.2, 0], rot: [-0.56, PI, 0.42], distance: 11, follow: { at: [0, -0.52, -0.05], layer: 3 }, aim: high(11), gaps: [1.6, 0.9, 0.35, -0.15, 0.4, -5.6, -6.6], calm: 0.4, keys: away },
    { pos: [0, 1.2, 0], rot: [-0.44, PI + 0.3, -0.12], distance: 8.4, follow: { at: [0, 0.94, -0.12], layer: 4 }, aim: high(8.8), gaps: [1.6, 0.9, 0.4, 0.35, -0.2, -4.6, -5.6], calm: 0.3, keys: away },
    { pos: [0, 1.15, 0], rot: [-0.98, PI, 0.6], distance: 14.4, aim: still, gaps: [1, 0.62, 0.3, 0.2, 0.08, -0.35, -1.1], calm: 0.6, keys: away },
    { pos: [0, 1.2, 0], rot: [0.08, PI + 0.5, -0.1], distance: 15, aim: still, keys: { set: 3, reach: 1, size: 0.95 } },

    { pos: [0, 1.32, 0], rot: [0.05, PI * 2 - 0.5, 0.07], distance: 15.6, aim: still, keys: { set: 3, reach: 1, size: 0.95 } },
  ],
};

export type Frame = {
  /** poses entre as quais a cena está, avanço bruto, suavizado e força da transição (0 nas pontas) */
  a: Shot;
  b: Shot;
  from: number;
  to: number;
  t: number;
  e: number;
  k: number;
  /** ambientes e avanço da troca de cor */
  lookA: Look;
  lookB: Look;
  wipe: number;
  wave: number;
  enter: number;
  portrait: boolean;
  /** no estúdio, já parado: a pessoa gira livremente */
  free: boolean;
};

const insideHoldsBefore = INSIDE_HOLDS.length - 1;

/** Lê o palco e traduz para "de qual pose, para qual, quanto". */
export function frameOf(aspect: number): Frame {
  const portrait = aspect < 0.85;
  const set = portrait ? shots.tall : shots.wide;
  const p = stage.room ? INSIDE + track(stage.inside, INSIDE_HOLDS) : track(stage.scroll, HOLDS);
  const last = stage.room ? INSIDE + insideHoldsBefore : HOLDS.length - 1;
  const from = Math.min(Math.floor(p), last);
  const to = Math.min(from + 1, last);
  const t = p - from;
  const free = from === STUDIO;
  const look = (i: number) => (i < INSIDE ? worlds[i] : i < STUDIO ? insideLook : finishes[stage.finish]);
  const lookA = free ? finishes[stage.finishFrom] : look(from);
  const lookB = look(to);
  const c = free ? stage.tint : t;
  const changes = lookA !== lookB && c > 0;
  return {
    a: set[from],
    b: set[to],
    from,
    to,
    t,
    e: ease(t),
    // dentro do aparelho a câmera viaja sem espalhar o cenário
    k: Math.sin(Math.PI * t) * (lookA === lookB ? 0.12 : 1),
    lookA,
    lookB,
    // a troca de cor acontece no miolo da transição, quando as teclas já se abriram
    wipe: changes ? clamp01(free ? c : (c - 0.18) / 0.62) : 0,
    wave: changes ? mix(-2.1, 2.1, clamp01(free ? c * 1.25 : (c - 0.12) / 0.7)) : -3,
    enter: stage.enter,
    portrait,
    free,
  };
}

/** Formato à mostra: fora do estúdio é sempre o clássico; a troca cai com o aparelho de perfil. */
export const modelOf = (f: Frame) => (f.free || (f.to === STUDIO && f.e > 0.5) ? stage.model : 0);

export function gapAt(f: Frame, layer: number) {
  return mix((f.a.gaps ?? CLOSED)[layer], (f.b.gaps ?? CLOSED)[layer], f.e);
}
