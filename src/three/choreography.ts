import { stage } from "@/lib/stage";
import { worldAt } from "@/lib/worlds";

export const ease = (t: number) => t * t * (3 - 2 * t);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export type Frame = { p: number; from: number; to: number; t: number; wipe: number; enter: number; portrait: boolean };

/** Lê o palco uma vez e traduz para "de qual mundo, para qual, quanto". */
export function frameOf(aspect: number): Frame {
  const p = worldAt(stage.scroll);
  const from = Math.min(Math.floor(p), 2);
  const to = Math.min(from + 1, 2);
  const t = p - from;
  // a troca de cor acontece no miolo da transição, quando as teclas já se abriram
  return { p, from, to, t, wipe: clamp01((t - 0.18) / 0.62), enter: stage.enter, portrait: aspect < 0.85 };
}

export type Vec3 = [number, number, number];
export type Shot = { pos: Vec3; rot: Vec3; distance: number; lens: number; aim: Vec3 };

/** Pose do aparelho e da câmera em cada mundo. `lens` puxa a mira para a lente. */
export const shots: { wide: Shot[]; tall: Shot[] } = {
  wide: [
    { pos: [0.95, 0, 0], rot: [0.05, -0.46, 0.1], distance: 8.7, lens: 0, aim: [0, 0, 0] },
    { pos: [0.95, 0.02, 0], rot: [0.12, Math.PI + 0.55, -0.16], distance: 8.4, lens: 0, aim: [0, 0, 0] },
    { pos: [0.95, 0, 0], rot: [-0.16, Math.PI + 0.32, -0.2], distance: 2.45, lens: 1, aim: [-0.4, -0.03, 0] },
  ],
  tall: [
    { pos: [0, 1.2, 0], rot: [0.05, -0.42, 0.09], distance: 15, lens: 0, aim: [0, 0, 0] },
    { pos: [0, 1.2, 0], rot: [0.12, Math.PI + 0.52, -0.15], distance: 14.8, lens: 0, aim: [0, 0, 0] },
    { pos: [0, 1.2, 0], rot: [-0.16, Math.PI + 0.32, -0.16], distance: 4.9, lens: 1, aim: [0.05, -0.34, 0] },
  ],
};
