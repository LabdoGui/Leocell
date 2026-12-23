"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { stage } from "@/lib/stage";
import type { Look } from "@/lib/worlds";
import { frameOf, INSIDE, mix, type Shot } from "./choreography";
import { paintOf } from "./paint";
import { pebble } from "./pebble";
import type { Aim } from "./Phone";
import { keyPrint } from "./textures";

const INK = new THREE.Color("#11130f");
const DIGITS = ["5", "3", "6", "1", "2", "4", "7", "8", "9"];
/** x, y, z, escala, rotação x, y, z. Slot 0 é a tecla-título do mundo. */
type Slot = [number, number, number, number, number, number, number];

const wide: Slot[][] = [
  [
    [0.98, -0.72, 0.95, 1.5, -0.28, -0.42, 0.3],
    [-1.12, 0.92, 0.3, 1.15, 0.35, 0.5, -0.34],
    [1.62, 0.86, -0.7, 1.05, 0.2, -0.65, 0.5],
    [-0.98, -0.98, 0.75, 0.85, -0.5, 0.42, 0.42],
    [1.6, 0.12, -0.5, 0.72, 0.4, -0.3, -0.6],
    [-1.75, -0.05, -0.9, 0.9, 0.1, 0.8, 0.15],
    [0.95, 1.52, -1.2, 0.8, 0.6, 0.1, -0.25],
    [2.2, 1.55, -1.8, 0.9, -0.3, -0.8, 0.8],
    [-0.35, -1.62, -0.8, 0.7, 0.9, 0.2, 0.9],
  ],
  [
    [-0.98, -0.82, 0.95, 1.5, -0.2, 0.44, -0.24],
    [1.28, 0.72, 0.35, 1.1, 0.42, -0.5, 0.36],
    [-1.45, 0.98, -0.6, 1.05, 0.3, 0.6, 0.4],
    [1.12, -0.92, 0.65, 0.9, -0.55, -0.42, -0.4],
    [1.7, -0.3, -0.7, 0.8, 0.2, -0.9, 0.7],
    [-1.45, 0.3, -0.6, 0.7, 0.7, 0.3, -0.5],
    [0.55, 1.62, -1.1, 0.8, 0.9, -0.2, 0.2],
    [2.2, 1.4, -1.8, 0.95, -0.2, -0.5, -0.8],
    [1.5, 0.32, -1.7, 0.75, 1, 0.3, -0.6],
  ],
  // mundo 6: coordenadas relativas à lente, com a câmera colada nela
  [
    [0.33, -0.23, 0.2, 0.42, -0.25, -0.42, 0.24],
    [-0.24, -0.35, 0.1, 0.2, -0.5, 0.3, -0.3],
    [-0.76, 0.22, -0.3, 0.36, 0.4, 0.6, 0.4],
    [-0.6, 0.2, 0.05, 0.2, 0.4, 0.5, -0.4],
    [0.1, 0.86, -0.4, 0.24, 0.9, 0.3, 0.9],
    [-1.12, 0.16, -0.7, 0.3, 0.3, 0.9, -0.3],
    [1.1, 0.7, -0.9, 0.4, 0.7, -0.4, 0.6],
    [-0.9, 1.12, -1.2, 0.4, -0.3, 0.2, 0.3],
    [0.75, -0.78, -0.5, 0.36, 0.8, 0.4, -0.7],
  ],
  // por dentro e estúdio: tudo em cima e à direita, onde não há texto nem controle
  [
    [1.6, -0.5, 0.75, 1.35, -0.28, -0.42, 0.3],
    [-1.12, 1.15, 0.2, 1.1, 0.35, 0.5, -0.34],
    [1.55, 1.05, -0.6, 1.05, 0.2, -0.65, 0.5],
    [2.2, 0.35, -0.4, 0.8, 0.4, -0.3, -0.6],
    [-1.3, -0.05, -1.4, 0.65, 0.6, 0.1, -0.25],
    [1.2, 0.3, -1.8, 0.7, 0.9, 0.2, 0.9],
    [2.5, 1.3, -1.8, 0.9, -0.3, -0.8, 0.8],
    [2.95, -0.2, -1.6, 0.85, 0.5, -0.4, -0.5],
    [-1.02, 0.58, -1.2, 0.6, 0.1, 0.8, 0.15],
  ],
];
const tallScale = [
  [0.98, 1.02],
  [0.98, 1.02],
  [1.05, 1.25],
  [0.84, 0.98],
];

/** que slot cada tecla ocupa em cada mundo; as teclas trocam de lugar na transição */
const order = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8],
  [1, 0, 4, 2, 6, 3, 8, 5, 7],
  [3, 2, 0, 5, 1, 4, 7, 6, 8],
  [0, 1, 2, 3, 4, 5, 6, 7, 8],
];

export function Keys({ aim }: { aim: React.RefObject<Aim> }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const geo = useMemo(() => pebble({ w: 0.62, h: 0.42, r: 0.17, d: 0.19, bevel: 0.06, dome: 0.022, corner: 14 }), []);
  const caps = useMemo(() => DIGITS.map(() => new THREE.MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.22 })), []);
  const prints = useMemo(() => DIGITS.map((d) => new THREE.MeshBasicMaterial({ map: keyPrint(d), transparent: true, toneMapped: false })), []);

  useFrame((state) => {
    const f = frameOf(state.size.width / state.size.height);
    const { e, k } = f;
    const time = state.clock.elapsedTime;
    const inn = 1 - Math.pow(1 - Math.min(1, Math.max(0, f.enter * 1.5 - 0.5)), 3);
    // no estúdio não há troca de pose, mas a troca de cor também sacode as teclas
    const stir = f.free ? Math.sin(Math.PI * f.wipe) * 0.35 : k;

    // a tecla-título de cada ambiente é a única verde, com o número sempre escuro
    const tint = f.free ? f.wipe : e;
    const late = (f.free ? f.wipe : f.t) >= 0.5;
    const hue = (look: Look, { keys }: Shot, i: number) => paintOf(look)[order[keys.set][i] ? "cap" : "hit"];

    // centro do arranjo: o aparelho ou, no close, a lente
    const origin = (s: Shot, v: THREE.Vector3) => (s.keys.set === 2 ? [v.x, v.y, v.z] : s.pos);
    const oa = origin(f.a, aim.current.a);
    const ob = origin(f.b, aim.current.b);

    refs.current.forEach((g, i) => {
      if (!g) return;
      const place = ({ keys }: Shot, o: number[]) => {
        const s = wide[keys.set][order[keys.set][i]];
        const [sx, sy] = f.portrait ? tallScale[keys.set] : [1, 1];
        return [o[0] + s[0] * sx * keys.reach, o[1] + s[1] * sy * keys.reach, o[2] + s[2], s[3] * keys.size, s[4], s[5], s[6]];
      };
      const a = place(f.a, oa);
      const b = place(f.b, ob);
      const v = a.map((n, j) => mix(n, b[j], e));
      const dir = i % 2 ? 1 : -1;
      const near = mix(f.a.keys.set === 2 ? 1 : 0, f.b.keys.set === 2 ? 1 : 0, e);
      const open = stir * (1.1 + (i % 3) * 0.35) * (1 - near * 0.45);
      const cx = v[0] - mix(f.a.pos[0], f.b.pos[0], e);
      const cy = v[1] - mix(f.a.pos[1], f.b.pos[1], e);
      const swing = dir * stir * 0.7;
      const float = mix(0.05, 0.012, near);
      g.visible = v[3] > 0.002;
      g.position.set(
        (v[0] + (cx * Math.cos(swing) - cy * Math.sin(swing) - cx) + cx * open * 0.6) * inn + (1 - inn) * f.a.pos[0],
        (v[1] + (cx * Math.sin(swing) + cy * Math.cos(swing) - cy) + cy * open * 0.6 + Math.sin(time * 0.8 + i * 1.7) * float) * inn + (1 - inn) * f.a.pos[1],
        v[2] + open * 0.5 * dir,
      );
      g.rotation.set(
        v[4] + dir * (f.free ? f.wipe : e) * Math.PI * 2 + Math.sin(time * 0.6 + i) * 0.06,
        v[5] + Math.cos(time * 0.5 + i * 2) * 0.07 + (1 - inn) * 5 * dir,
        v[6] + stir * dir * 0.8,
      );
      // no close, só o aparelho interessa
      g.scale.setScalar(Math.max(0.0001, v[3] * inn * (f.free ? 1 - stage.zoom : 1)));
      caps[i].color.lerpColors(hue(f.lookA, f.a, i), hue(f.lookB, f.b, i), tint);
      const [look, shot] = late ? [f.lookB, f.b] : [f.lookA, f.a];
      prints[i].color.copy(order[shot.keys.set][i] ? paintOf(look).print : INK);
    });
  });

  return (
    <>
      {DIGITS.map((d, i) => (
        <group key={d} ref={(g) => void (refs.current[i] = g)}>
          <mesh geometry={geo} material={caps[i]} />
          <mesh position-z={0.095 + 0.0235} material={prints[i]}>
            <planeGeometry args={[0.5, 0.3125]} />
          </mesh>
          <mesh position-z={-0.0965} rotation-y={Math.PI} material={prints[i]}>
            <planeGeometry args={[0.46, 0.2875]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

const softKey = {
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform vec3 uColor, uShade; uniform float uSoft, uAlpha;
    float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
    void main(){
      vec2 p = vUv*vec2(1.25,1.);
      float side = smoothstep(uSoft,-uSoft, box(p-vec2(.05,-.13), vec2(.72,.44), .34));
      float top = smoothstep(uSoft,-uSoft, box(p-vec2(0.,.05), vec2(.7,.42), .33));
      float mark = exp(-dot((p-vec2(-.16,.05))*vec2(3.4,3.1),(p-vec2(-.16,.05))*vec2(3.4,3.1))) + .5*exp(-dot((p-vec2(.24,.02))*vec2(2.9,6.),(p-vec2(.24,.02))*vec2(2.9,6.)));
      vec3 col = mix(uColor*.74, uColor*(.95+.1*p.y), top);
      col = mix(col, uShade, mark*.42*top);
      gl_FragColor = vec4(col, max(side,top)*uAlpha);
    }`,
};

/** x, y em fração da tela (-1..1), tamanho, rotação, desfoque */
type Soft = [number, number, number, number, number];
const softWide: Soft[][] = [
  [
    [-0.93, -0.98, 0.34, 0.5, 0.2],
    [0.97, 0.98, 0.26, -0.5, 0.16],
    [0.3, -1.06, 0.24, -0.35, 0.24],
  ],
  [
    [-0.98, 0.86, 0.26, 0.7, 0.18],
    [1.0, -0.72, 0.34, 0.6, 0.22],
    [0.1, -1.06, 0.2, 0.2, 0.26],
  ],
  [
    [-0.2, -1.08, 0.26, -0.4, 0.22],
    [1.02, 0.7, 0.3, 0.45, 0.18],
    [-1.06, 0.02, 0.2, 0.9, 0.24],
  ],
];

/** depois da abertura, só os arranjos que deixam livre o canto do texto */
const softSet = (pose: number) => (pose < INSIDE ? pose : 1 + (pose % 2));

/** Teclas em primeiro plano, já desfocadas: profundidade de campo sem pós-processamento. */
export function ForegroundKeys() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const rig = useRef<THREE.Group>(null!);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const mats = useMemo(
    () => softWide[0].map(() => new THREE.ShaderMaterial({ ...softKey, uniforms: { uColor: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uSoft: { value: 0.2 }, uAlpha: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false })),
    [],
  );

  useFrame((state) => {
    const aspect = state.size.width / state.size.height;
    const f = frameOf(aspect);
    const { e } = f;
    const k = f.free ? Math.sin(Math.PI * f.wipe) * 0.6 : f.k;
    const tint = f.free ? f.wipe : e;
    const ca = paintOf(f.lookA);
    const cb = paintOf(f.lookB);
    const time = state.clock.elapsedTime;
    const z = 2;
    const hh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * z;
    rig.current.position.copy(camera.position);
    rig.current.quaternion.copy(camera.quaternion);
    refs.current.forEach((m, i) => {
      if (!m) return;
      const a = softWide[softSet(f.from)][i];
      const b = softWide[softSet(f.to)][i];
      const v = a.map((n, j) => mix(n, b[j], e));
      const out = 1 + k * 0.9 + (1 - f.enter) * 0.9;
      const size = v[2] * (f.portrait ? 0.62 : 1) * hh * 2;
      m.position.set(v[0] * out * hh * aspect, v[1] * out * hh + Math.sin(time * 0.6 + i * 2) * 0.012, -z);
      m.rotation.z = v[3] + k * 1.4 * (i % 2 ? 1 : -1) + Math.sin(time * 0.4 + i) * 0.05;
      m.scale.set(size * 0.8, size * 0.64, 1);
      const u = mats[i].uniforms;
      u.uColor.value.lerpColors(ca.capRaw, cb.capRaw, tint);
      u.uShade.value.copy((tint < 0.5 ? ca : cb).printRaw);
      u.uSoft.value = v[4] + k * 0.12;
      u.uAlpha.value = Math.min(1, f.enter * 1.4) * 0.94;
    });
  });

  return (
    <group ref={rig}>
      {mats.map((m, i) => (
        <mesh key={i} ref={(o) => void (refs.current[i] = o)} material={m} renderOrder={50} frustumCulled={false}>
          <planeGeometry args={[2, 2]} />
        </mesh>
      ))}
    </group>
  );
}
