"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { stage } from "@/lib/stage";
import { Backdrop } from "./Backdrop";
import { frameOf, gapAt, INSIDE, mix } from "./choreography";
import { ForegroundKeys, Keys } from "./Keys";
import { newAim, Phone, type Aim } from "./Phone";
import { Sparks } from "./Sparks";
import { StudioLight } from "./StudioLight";

const FOV = 26;

function CameraRig({ aim }: { aim: React.RefObject<Aim> }) {
  const target = useMemo(() => new THREE.Vector3(), []);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    const { width, height } = state.size;
    const aspect = width / height;
    const f = frameOf(aspect);
    // telas quase quadradas (tablet em pé, por exemplo) pedem um passo atrás
    const fit = f.portrait ? Math.max(1, 0.5 / aspect) : Math.max(1, 1.5 / aspect);
    a.set(...f.a.aim);
    b.set(...f.b.aim);
    if (f.a.follow) a.multiplyScalar(fit).add(aim.current.a);
    if (f.b.follow) b.multiplyScalar(fit).add(aim.current.b);
    target.lerpVectors(a, b, f.e);
    // exponencial: a aproximação da lente mantém velocidade aparente constante
    let dist = Math.exp(mix(Math.log(f.a.distance), Math.log(f.b.distance), f.e)) * fit + f.k * 0.6;
    if (f.free) {
      // fechado, o dobrável ocupa metade do quadro: a câmera chega mais perto
      dist *= (1 - stage.zoom * 0.42) * (1 - stage.fold * 0.2);
      target.y += stage.zoom * (f.portrait ? 0.2 : 0.45) * (1 - stage.fold);
      target.x += stage.zoom * (f.portrait ? 0 : 0.42);
    }
    const sway = dist * 0.02;
    state.camera.position.set(target.x + stage.pointerX * sway, target.y - stage.pointerY * sway, target.z + dist);
    state.camera.lookAt(target);

    if (stage.tag && f.from >= INSIDE) {
      state.camera.updateMatrixWorld();
      a.copy(aim.current.tag).project(state.camera);
      const x = ((a.x + 1) / 2) * width;
      const y = ((1 - a.y) / 2) * height;
      stage.tag.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      // abre para o lado que tem espaço: nem fora da tela, nem sob o cabeçalho
      const side = `${y < 190 ? "down" : "up"}-${x > width - 160 ? "left" : "right"}`;
      if (stage.tag.dataset.side !== side) stage.tag.dataset.side = side;
    }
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
        uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uPx: { value: 1 }, uKick: { value: 0 } },
        vertexShader: `uniform float uTime, uPx, uKick; varying float vA;
          void main(){ vec3 p = position; float id = position.x*13.7+position.y*7.3;
            p.x += sin(uTime*.15+id)*.4; p.y = mod(p.y+2.5+uTime*(.03+.03*fract(id)),5.)-2.5; 
            float sw = uKick*(.6+fract(id*1.7)); float cs = cos(sw), sn = sin(sw);
            p.xy = mat2(cs,sn,-sn,cs)*p.xy*(1.+uKick*.35); p.z += uKick*1.4*fract(id*2.3);
            vA = (.35+.65*sin(uTime*.7+id)*.5+.5)*smoothstep(2.9,1.6,abs(p.y));
            vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uPx*(10.+18.*fract(id*3.1))/-mv.z; }`,
        fragmentShader: `uniform float uPower; varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(.93,1.,.8), smoothstep(.5,.05,d)*vA*uPower); }`,
      }),
    [],
  );
  useFrame((state) => {
    const f = frameOf(state.size.width / state.size.height);
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uPx.value = state.gl.getPixelRatio();
    // na transição a poeira gira e se abre junto com as teclas
    const kick = f.free ? Math.sin(Math.PI * f.wipe) : f.k;
    mat.uniforms.uKick.value = kick;
    mat.uniforms.uPower.value = mix(f.lookA.light.dust, f.lookB.light.dust, f.free ? f.wipe : f.t) * f.enter * (1 + kick * 0.8);
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

export function Lights({ aim }: { aim?: React.RefObject<Aim> }) {
  const key = useRef<THREE.DirectionalLight>(null!);
  const sweep = useRef<THREE.PointLight>(null!);
  const scene = useThree((s) => s.scene);
  useFrame((state) => {
    const f = frameOf(state.size.width / state.size.height);
    const c = f.free ? f.wipe : f.e;
    const at = (k: "room" | "key" | "sweep") => mix(f.lookA.light[k], f.lookB.light[k], c);
    scene.environmentIntensity = at("room");
    key.current.intensity = at("key");
    // luz que varre o metal: tem ritmo próprio e obedece ao ponteiro
    const t = state.clock.elapsedTime * 0.55;
    const x = mix(f.a.pos[0], f.b.pos[0], f.e);
    const y = mix(f.a.pos[1], f.b.pos[1], f.e);
    const p = sweep.current.position;
    p.set(x + Math.sin(t) * 2.4 + stage.pointerX * 1.5, y + 0.6 + Math.cos(t * 0.8) * 1.1 - stage.pointerY * 1.2, 2.3);
    // com o aparelho aberto, a luz acompanha a parte em foco
    const open = Math.min(1, gapAt(f, 0) - gapAt(f, 6));
    if (aim && open > 0) p.lerp(aim.current.tag, open * 0.6).setZ(mix(2.3, aim.current.tag.z + 1.5, open));
    sweep.current.intensity = at("sweep") * (1 - open * 0.45) + (f.free ? Math.sin(Math.PI * stage.burst) * 14 : 0);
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
  const aim = useRef(newAim());
  return (
    <>
      <Backdrop />
      <Lights aim={aim} />
      <Phone aim={aim} />
      <CameraRig aim={aim} />
      <Keys aim={aim} />
      <ForegroundKeys />
      <Dust count={dust} />
      <Sparks count={dust * 5} />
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

/**
 * Prepara shaders e texturas de tudo, inclusive do que ainda está escondido,
 * enquanto a abertura toca. Sem isto, o aparelho engasgaria ao se abrir.
 */
function Ready({ onReady }: { onReady: () => void }) {
  const n = useRef(0);
  useFrame(({ gl, scene, camera }) => {
    if (++n.current !== 2) return;
    const warm = gl.compileAsync(scene, camera).then(() =>
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m?.map) gl.initTexture(m.map);
        if (m?.emissiveMap) gl.initTexture(m.emissiveMap);
      }),
    );
    Promise.race([warm, new Promise((r) => setTimeout(r, 4000))]).then(onReady, onReady);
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
