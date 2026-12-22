"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { stage } from "@/lib/stage";
import { Backdrop } from "./Backdrop";
import { ease, frameOf, mix, shots } from "./choreography";
import { ForegroundKeys, Keys } from "./Keys";
import { Phone } from "./Phone";
import { StudioLight } from "./StudioLight";

const FOV = 26;

function CameraRig({ aim }: { aim: React.RefObject<THREE.Vector3> }) {
  const target = useMemo(() => new THREE.Vector3(), []);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    const aspect = state.size.width / state.size.height;
    const f = frameOf(aspect);
    const set = f.portrait ? shots.tall : shots.wide;
    const e = ease(f.t);
    const k = Math.sin(Math.PI * f.t);
    const look = (i: number, v: THREE.Vector3) => {
      const s = set[i];
      return s.lens ? v.copy(aim.current).add(target.set(...s.aim)) : v.set(...s.aim);
    };
    look(f.from, a);
    look(f.to, b);
    target.lerpVectors(a, b, e);
    // telas quase quadradas (tablet em pé, por exemplo) pedem um passo atrás
    const fit = f.portrait ? Math.max(1, 0.5 / aspect) : Math.max(1, 1.5 / aspect);
    // exponencial: a aproximação da lente mantém velocidade aparente constante
    const dist = Math.exp(mix(Math.log(set[f.from].distance), Math.log(set[f.to].distance), e)) * fit + k * 0.6;
    const sway = dist * 0.02;
    state.camera.position.set(target.x + stage.pointerX * sway, target.y - stage.pointerY * sway, target.z + dist);
    state.camera.lookAt(target);
  });
  return null;
}

/** Poeira suspensa que cruza os feixes de luz. */
function Dust({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null!);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(count * 3);
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < count; i++) p.set([(rnd() - 0.4) * 8, (rnd() - 0.5) * 5, (rnd() - 0.6) * 4], i * 3);
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, [count]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uPx: { value: 1 } },
        vertexShader: `uniform float uTime, uPx; varying float vA;
          void main(){ vec3 p = position; float id = position.x*13.7+position.y*7.3;
            p.x += sin(uTime*.15+id)*.4; p.y = mod(p.y+2.5+uTime*(.03+.03*fract(id)),5.)-2.5; 
            vA = (.35+.65*sin(uTime*.7+id)*.5+.5)*smoothstep(2.5,1.6,abs(p.y));
            vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uPx*(10.+18.*fract(id*3.1))/-mv.z; }`,
        fragmentShader: `uniform float uPower; varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(.93,1.,.8), smoothstep(.5,.05,d)*vA*uPower); }`,
      }),
    [],
  );
  useFrame((state) => {
    const f = frameOf(state.size.width / state.size.height);
    const power = [0.5, 0.75, 0];
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uPx.value = state.gl.getPixelRatio();
    mat.uniforms.uPower.value = mix(power[f.from], power[f.to], f.t) * f.enter;
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

export function Lights() {
  const key = useRef<THREE.DirectionalLight>(null!);
  const sweep = useRef<THREE.PointLight>(null!);
  const scene = useThree((s) => s.scene);
  useFrame((state) => {
    const f = frameOf(state.size.width / state.size.height);
    const e = ease(f.t);
    const at = (v: number[]) => mix(v[f.from], v[f.to], e);
    scene.environmentIntensity = at([1.15, 1, 1.35]);
    key.current.intensity = at([2.6, 1.7, 2.3]);
    // luz que varre o metal, mais forte no mundo grafite
    const t = state.clock.elapsedTime * 0.55;
    const c = f.portrait ? shots.tall[0].pos : shots.wide[0].pos;
    sweep.current.position.set(c[0] + Math.sin(t) * 2.4, c[1] + 0.6 + Math.cos(t * 0.8) * 1.1, 2.3);
    sweep.current.intensity = at([4, 16, 0]);
  });
  return (
    <>
      <directionalLight ref={key} position={[-3.2, 5, 4.5]} color="#fffdf9" />
      <pointLight ref={sweep} color="#fdfffa" distance={9} />
      <StudioLight />
    </>
  );
}

/** Tudo o que aparece no palco, na ordem em que um depende do outro. */
export function StageScene({ dust }: { dust: number }) {
  const aim = useRef(new THREE.Vector3());
  return (
    <>
      <Backdrop />
      <Lights />
      <Phone aim={aim} />
      <CameraRig aim={aim} />
      <Keys aim={aim} />
      <ForegroundKeys />
      <Dust count={dust} />
    </>
  );
}

/** Mede o ritmo em janelas de 50 quadros. Duas janelas lentas seguidas pedem alívio. */
function Pace({ onSlow }: { onSlow: (fps: number) => void }) {
  const w = useRef({ frames: 0, time: 0, slow: 0 });
  useFrame((_, dt) => {
    if (stage.enter < 1 || dt > 0.5) return;
    const m = w.current;
    m.time += dt;
    if (++m.frames < 50) return;
    const fps = m.frames / m.time;
    m.slow = fps < 34 ? m.slow + 1 : 0;
    m.frames = m.time = 0;
    if (m.slow === 2) {
      m.slow = 0;
      onSlow(fps);
    }
  });
  return null;
}

function Ready({ onReady }: { onReady: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    if (++n.current === 3) onReady();
  });
  return null;
}

export default function Scene({ active, onReady, onTooSlow }: { active: boolean; onReady: () => void; onTooSlow: () => void }) {
  const small = typeof window !== "undefined" && Math.min(innerWidth, innerHeight) < 600;
  const top = Math.min(typeof window !== "undefined" ? devicePixelRatio : 1, small ? 2 : 1.75);
  const [dpr, setDpr] = useState(top);
  const forced = useMemo(() => new URLSearchParams(location.search).has("versao"), []);

  return (
    <Canvas
      dpr={dpr}
      flat={false}
      frameloop={active ? "always" : "never"}
      camera={{ fov: FOV, near: 0.1, far: 60, position: [0, 0, 9] }}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: false, preserveDrawingBuffer: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      style={{ position: "absolute", inset: 0 }}
      aria-hidden
    >
      {!forced && <Pace onSlow={(fps) => (dpr > 1 ? setDpr(Math.max(1, dpr - 0.4)) : fps < 22 && onTooSlow())} />}
      <StageScene dust={small ? 60 : 130} />
      <Ready onReady={onReady} />
    </Canvas>
  );
}
