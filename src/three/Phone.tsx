"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { stage } from "@/lib/stage";
import { ease, frameOf, gapAt, INSIDE, mix, modelOf, type Frame, type Vec3 } from "./choreography";
import { Flip } from "./Flip";
import { Internals } from "./Internals";
import { screenMaterial, useKit } from "./kit";
import { paintOf } from "./paint";
import { classic, compact, Slab } from "./Slab";
import { compactScreen, dialerScreen } from "./textures";

const TURN = Math.PI * 2;
/** Giro sozinho no estúdio, em rad/s, depois deste tempo sem toque. */
const IDLE = { after: 5000, speed: 0.2 };

/** Pontos que a câmera e a etiqueta seguem, em coordenadas do mundo. */
export type Aim = { a: THREE.Vector3; b: THREE.Vector3; tag: THREE.Vector3 };
export const newAim = (): Aim => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), tag: new THREE.Vector3() });

/** onde a etiqueta de cada parte encosta, e em que camada */
const TAGS: { at: Vec3; layer: number }[] = [
  { at: [0.5, -0.8, 0.1], layer: 0 },
  { at: [0.73, 0.9, 0], layer: 1 },
  { at: [0.33, 0.44, -0.1], layer: 2 },
  { at: [0.35, -0.2, -0.05], layer: 3 },
  { at: [0, 1.12, -0.16], layer: 4 },
  { at: [0.38, 0.05, -0.1], layer: 6 },
];

export function Phone({ aim }: { aim: React.RefObject<Aim> }) {
  const group = useRef<THREE.Group>(null!);
  const models = useRef<(THREE.Group | null)[]>([]);
  const layers = useRef<{ g: THREE.Group; layer: number }[]>([]);
  const inner = useRef<THREE.Group>(null!);
  const guides = useRef<THREE.Mesh>(null!);
  const kit = useKit();
  const dialer = useMemo(dialerScreen, []);
  const dialed = useRef(-1);
  const mat = useMemo(() => ({ dialer: screenMaterial(dialer.tex), compact: screenMaterial(compactScreen()) }), [dialer]);
  // linhas-guia que ligam as camadas, como em um manual de montagem
  const guide = useMemo(() => new THREE.MeshBasicMaterial({ color: "#c9f58a", transparent: true, opacity: 0, depthWrite: false }), []);

  const layer = useMemo(
    () => (n: number) => (g: THREE.Group | null) => {
      if (!g) return;
      layers.current.push({ g, layer: n });
      return () => void (layers.current = layers.current.filter((l) => l.g !== g));
    },
    [],
  );

  useEffect(
    () => () => {
      Object.values(mat).forEach((m) => {
        m.emissiveMap?.dispose();
        m.dispose();
      });
      guide.dispose();
    },
    [mat, guide],
  );

  /** ponto seguido por uma pose, já com o afastamento atual das camadas */
  const locate = (s: { at: Vec3; layer?: number } | undefined, f: Frame, out: THREE.Vector3) => {
    if (s) out.set(s.at[0], s.at[1], s.at[2] + (s.layer === undefined ? 0 : gapAt(f, s.layer))).applyMatrix4(group.current.matrixWorld);
  };

  useFrame((state, dt) => {
    const f = frameOf(state.size.width / state.size.height);
    const { a, b, e, k } = f;
    const time = state.clock.elapsedTime;
    const calm = mix(a.calm ?? 1, b.calm ?? 1, e);
    const inn = 1 - Math.pow(1 - f.enter, 3);

    if (f.free) {
      // inércia do arrasto; parado por um tempo, o aparelho volta a girar devagar
      const idle = performance.now() - stage.touched > IDLE.after ? IDLE.speed : 0;
      if (!stage.dragging) stage.yaw += stage.spin * dt;
      stage.spin = THREE.MathUtils.damp(stage.spin, stage.dragging ? 0 : idle, idle ? 1 : 2.6, dt);
    } else if (!stage.dragging) {
      // giro livre: solta e volta para a volta completa mais próxima
      const home = Math.round(stage.yaw / TURN) * TURN;
      stage.spin = 0;
      stage.yaw = THREE.MathUtils.damp(stage.yaw, home, 2.6, dt);
      stage.pitch = THREE.MathUtils.damp(stage.pitch, 0, 3, dt);
      if (Math.abs(stage.yaw - home) < 0.001) stage.yaw = 0;
    }

    const g = group.current;
    const at = (key: "pos" | "rot", i: number) => mix(a[key][i], b[key][i], e);
    const lean = f.from < INSIDE ? (stage.scroll - 0.5) * 0.12 : 0;
    g.position.set(at("pos", 0), at("pos", 1) + Math.sin(time * 0.9) * 0.035 * calm - (1 - inn) * 3.6, at("pos", 2));
    g.rotation.set(
      at("rot", 0) + Math.sin(time * 0.7) * 0.018 * calm + k * 0.16 - stage.pointerY * 0.05 * calm + stage.pitch,
      at("rot", 1) + lean + stage.pointerX * 0.09 * calm + stage.yaw - (1 - inn) * 2.8,
      at("rot", 2) + Math.sin(time * 0.55) * 0.012 * calm - k * 0.1,
      "XYZ",
    );
    // na troca de formato o aparelho recua um pouco no instante em que está de perfil
    const dip = f.free && stage.burst < 1 ? Math.sin(Math.PI * Math.min(1, stage.burst * 1.6)) * 0.12 : 0;
    g.scale.setScalar(1 - dip);
    g.updateMatrixWorld();

    const shown = modelOf(f);
    models.current.forEach((m, i) => m && (m.visible = i === shown));

    const open = f.a.gaps || f.b.gaps ? 1 : 0;
    inner.current.visible = !!open && shown === 0;
    layers.current.forEach(({ g, layer }) => (g.position.z = gapAt(f, layer)));
    const near = gapAt(f, 0);
    const far = gapAt(f, 6);
    guides.current.scale.z = Math.max(0.001, near - far);
    guides.current.position.z = (near + far) / 2;
    guide.opacity = open * Math.min(1, (near - far) * 0.6) * 0.5;

    locate(a.follow, f, aim.current.a);
    locate(b.follow, f, aim.current.b);
    const part = Math.round(f.from + f.t) - INSIDE - 1;
    locate(TAGS[part], f, aim.current.tag);

    kit.frame.update(f.lookA, f.lookB, f.wave);
    kit.back.update(f.lookA, f.lookB, f.wave);
    kit.logo.color.lerpColors(paintOf(f.lookA).logo, paintOf(f.lookB).logo, f.wipe);

    const count = f.enter < 0.75 ? 0 : f.from < INSIDE ? Math.round(f.from + ease(f.t)) + 1 : 3;
    if (count !== dialed.current) {
      dialed.current = count;
      dialer.draw(count);
    }
  });

  const guideGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const line = 0.004;
    const boxes = [
      [0.6, 1.3],
      [-0.6, 1.3],
      [0.6, -1.3],
      [-0.6, -1.3],
    ].map(([x, y]) => new THREE.BoxGeometry(line, line, 1).translate(x, y, 0).toNonIndexed());
    g.setAttribute("position", new THREE.Float32BufferAttribute(boxes.flatMap((b) => [...b.getAttribute("position").array]), 3));
    return g;
  }, []);

  return (
    <group ref={group}>
      <group ref={(m) => void (models.current[0] = m)}>
        <Slab spec={classic} kit={kit} screen={mat.dialer} layers={layer} />
        <group ref={inner} visible={false}>
          <Internals kit={kit} layers={layer} />
          <mesh ref={guides} geometry={guideGeo} material={guide} />
        </group>
      </group>
      <group ref={(m) => void (models.current[1] = m)} visible={false}>
        <Flip kit={kit} />
      </group>
      <group ref={(m) => void (models.current[2] = m)} visible={false}>
        <Slab spec={compact} kit={kit} screen={mat.compact} />
      </group>
    </group>
  );
}
