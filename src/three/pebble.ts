import * as THREE from "three";

type PebbleOptions = {
  w: number;
  h: number;
  /** raio dos cantos */
  r: number;
  d: number;
  bevel: number;
  /** altura do abaulado da face frontal */
  dome?: number;
  /** expoente da superelipse: 2 = círculo, 2.6 = canto contínuo */
  n?: number;
  corner?: number;
  /** raio dos cantos de baixo, quando diferente (metades do dobrável) */
  foot?: number;
  /** abre um vão no meio: o sólido vira um aro */
  hole?: { w: number; h: number; r: number };
};

/**
 * Sólido de cantos contínuos com normais analíticas. O ExtrudeGeometry deixa
 * facetas visíveis em metal polido; aqui o reflexo corre liso pela borda.
 */
export function pebble({ w, h, r, d, bevel, dome = 0, n = 2.5, corner = 20, foot, hole }: PebbleOptions) {
  const hw = w / 2 - bevel;
  const hh = h / 2 - bevel;
  const quad = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  const trace = (hw: number, hh: number, radius: number, footRadius: number) => {
    const out: [number, number, number, number][] = [];
    quad.forEach(([sx, sy], q) => {
      const cr = Math.max(sy > 0 ? radius : footRadius, 0.0001);
      for (let i = 0; i <= corner; i++) {
        const t0 = (i / corner) * (Math.PI / 2);
        const t = q % 2 === 0 ? t0 : Math.PI / 2 - t0;
        const c = Math.cos(t);
        const s = Math.sin(t);
        const x = sx * (hw - cr + cr * Math.pow(Math.max(c, 0), 2 / n));
        const y = sy * (hh - cr + cr * Math.pow(Math.max(s, 0), 2 / n));
        const nx = sx * Math.pow(Math.max(c, 0), 2 - 2 / n);
        const ny = sy * Math.pow(Math.max(s, 0), 2 - 2 / n);
        const l = Math.hypot(nx, ny) || 1;
        out.push([x, y, nx / l, ny / l]);
      }
    });
    return out;
  };
  const outline = trace(hw, hh, r - bevel, (foot ?? r) - bevel);

  // perfil: [deslocamento para fora, z, normal para fora, normal z]
  const profile: [number, number, number, number][] = [];
  const steps = 7;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    profile.push([bevel * Math.sin(a), d / 2 - bevel + bevel * Math.cos(a), Math.sin(a), Math.cos(a)]);
  }
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    profile.push([bevel * Math.cos(a), -d / 2 + bevel - bevel * Math.sin(a), Math.cos(a), -Math.sin(a)]);
  }

  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const N = outline.length;
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    pos.push(x, y, z);
    nor.push(nx, ny, nz);
    uv.push(x / w + 0.5, y / h + 0.5);
  };

  profile.forEach(([o, z, no, nz]) => outline.forEach(([x, y, nx, ny]) => push(x + nx * o, y + ny * o, z, nx * no, ny * no, nz)));
  for (let j = 0; j < profile.length - 1; j++)
    for (let i = 0; i < N; i++) {
      const a = j * N + i;
      const b = j * N + ((i + 1) % N);
      idx.push(a, a + N, b, b, a + N, b + N);
    }

  // faces: anéis concêntricos, para o abaulado receber luz de forma suave
  const cap = (front: boolean) => {
    const rings = front && dome ? 8 : 1;
    const base = pos.length / 3;
    const s = front ? 1 : -1;
    for (let k = 0; k <= rings; k++) {
      const f = 1 - k / rings;
      outline.forEach(([x, y]) => {
        const lift = front ? dome * (1 - f * f) : 0;
        const tilt = front ? (2 * dome * f) / Math.min(hw, hh) : 0;
        const l = Math.hypot(x, y) || 1;
        const v = new THREE.Vector3((x / l) * tilt, (y / l) * tilt, s).normalize();
        push(x * f, y * f, s * (d / 2) + lift, v.x, v.y, v.z);
      });
    }
    for (let k = 0; k < rings; k++)
      for (let i = 0; i < N; i++) {
        const a = base + k * N + i;
        const b = base + k * N + ((i + 1) % N);
        if (front) idx.push(a, b, a + N, b, b + N, a + N);
        else idx.push(a, a + N, b, b, a + N, b + N);
      }
  };
  if (hole) {
    const inner = trace(hole.w / 2, hole.h / 2, hole.r, hole.r);
    // [contorno, z, sentido da normal]: face da frente, parede interna, face de trás
    const strip = (rows: [typeof inner, number][], normal: (p: (typeof inner)[number]) => [number, number, number]) => {
      const base = pos.length / 3;
      rows.forEach(([line, z]) => line.forEach((p) => push(p[0], p[1], z, ...normal(p))));
      for (let i = 0; i < N; i++) {
        const a = base + i;
        const b = base + ((i + 1) % N);
        idx.push(a, b, a + N, b, b + N, a + N);
      }
    };
    strip(
      [
        [outline, d / 2],
        [inner, d / 2],
      ],
      () => [0, 0, 1],
    );
    strip(
      [
        [inner, d / 2],
        [inner, -d / 2],
      ],
      (p) => [-p[2], -p[3], 0],
    );
    strip(
      [
        [inner, -d / 2],
        [outline, -d / 2],
      ],
      () => [0, 0, -1],
    );
  } else {
    cap(true);
    cap(false);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
