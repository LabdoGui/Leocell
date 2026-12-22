"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LOGO_VIEWBOX, logoPaths } from "@/brand/logo-paths";
import { stage } from "@/lib/stage";
import { worlds } from "@/lib/worlds";
import { clamp01, ease, frameOf, mix, shots } from "./choreography";
import { pebble } from "./pebble";
import { dialerScreen } from "./textures";

/*
 * Aparelho original, desenhado em código para este projeto. Não reproduz
 * nenhum modelo comercial, por isso pode ser usado sem licença de fabricante.
 */
const W = 1.46;
const H = 3;
const D = 0.17;
export const LENS: [number, number, number] = [0, 0.94, -D / 2 - 0.1];

/** Material do corpo com uma onda de cor que sobe pelo aparelho na troca de mundo. */
function useBodyMaterial(kind: "frame" | "back", params: THREE.MeshPhysicalMaterialParameters) {
  return useMemo(() => {
    const uniforms = {
      uOld: { value: new THREE.Color() },
      uNew: { value: new THREE.Color() },
      uWave: { value: -3 },
    };
    const m = new THREE.MeshPhysicalMaterial(params);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBody;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBody = position;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBody; uniform vec3 uOld, uNew; uniform float uWave;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           float edge = vBody.y + vBody.x*.35 + sin(vBody.x*5.)*.05;
           diffuseColor.rgb = mix(uNew, uOld, smoothstep(uWave-.06, uWave+.06, edge));`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
           totalEmissiveRadiance += vec3(.75,1.,.45)*exp(-abs(edge-uWave)*22.)*.9;`,
        );
    };
    const tint = worlds.map((w) => new THREE.Color(w.body[kind]));
    const update = (from: number, to: number, wave: number) => {
      uniforms.uOld.value.copy(tint[from]);
      uniforms.uNew.value.copy(tint[to]);
      uniforms.uWave.value = wave;
    };
    return { m, update };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);
}

const lensShader = {
  vertexShader: /* glsl */ `
    varying vec2 vP; varying vec3 vV;
    void main(){
      vP = uv*2.-1.;
      vec4 mv = modelViewMatrix*vec4(position,1.);
      vec3 v = normalize(-mv.xyz);
      vV = vec3(dot(v, normalize(normalMatrix*vec3(1.,0.,0.))), dot(v, normalize(normalMatrix*vec3(0.,1.,0.))), dot(v, normalize(normalMatrix*vec3(0.,0.,1.))));
      gl_Position = projectionMatrix*mv;
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vP; varying vec3 vV;
    float disc(vec2 p, float r, float s){ return smoothstep(r+s, r-s, length(p)); }
    // cada degrau do canhão da lente fica numa profundidade própria
    vec3 step_(vec3 col, vec2 p, float r, vec3 tone){
      float d = length(p);
      vec2 n = p/max(d,.001);
      float lit = .5+.5*dot(n, normalize(vec2(-.5,-.85)));
      vec3 wall = tone*(.2+3.4*pow(lit,4.));
      wall += tone*2.4*smoothstep(.02,.0,abs(d-r-.012));
      float ridges = .72+.28*sin(d*250.);
      return mix(col, wall*ridges, smoothstep(r-.006,r+.006,d));
    }
    void main(){
      vec2 par = vV.xy/max(vV.z,.35);
      vec3 col = vec3(.004,.007,.006);
      vec2 p4 = vP + par*.62, p3 = vP + par*.44, p2 = vP + par*.27, p1 = vP + par*.12;
      // fundo: íris e sensor
      float iris = length(p4);
      col += vec3(.02,.05,.03)*smoothstep(.34,.0,iris);
      col += vec3(.10,.26,.10)*smoothstep(.05,.0,abs(iris-.19))*.55;
      col = step_(col, p4, .30, vec3(.010,.013,.012));
      col = step_(col, p3, .47, vec3(.016,.020,.018));
      col = step_(col, p2, .64, vec3(.022,.027,.025));
      col = step_(col, p1, .81, vec3(.034,.040,.037));
      // reflexos do tratamento antirreflexo
      vec2 k = par*.55;
      col += vec3(.30,.95,.22)*disc((vP-vec2(-.17,.22)+k*.8)*vec2(1.,1.5), .20, .05)*.55;
      col += vec3(.75,1.,.62)*disc((vP-vec2(-.22,.27)+k*.8)*vec2(1.,1.9), .085, .03)*.75;
      col += vec3(.20,.55,.95)*disc((vP-vec2(.20,-.24)-k*.5)*vec2(1.2,1.), .16, .07)*.35;
      col += vec3(.80,.35,.85)*disc((vP-vec2(.29,-.13)-k*.9), .06, .04)*.35;
      float a = atan(vP.y,vP.x), r = length(vP);
      col += vec3(.85,1.,.8)*smoothstep(.045,.0,abs(r-.88))*pow(max(0.,cos(a-2.2)),6.)*.55;
      col += vec3(.6,.8,.7)*smoothstep(.03,.0,abs(r-.70))*pow(max(0.,cos(a+.9)),10.)*.4;
      gl_FragColor = vec4(pow(col, vec3(1./2.2)), 1.);
    }`,
};

function backLogo() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 820;
  const g = c.getContext("2d")!;
  g.scale(c.width / LOGO_VIEWBOX.w, c.width / LOGO_VIEWBOX.w);
  g.fillStyle = "#fff";
  [logoPaths.leo, logoPaths.cell, logoPaths.telecom].forEach((d) => g.fill(new Path2D(d), "evenodd"));
  // o mascote entra como silhueta cheia, separada das letras por um respiro
  const sil = new Path2D(logoPaths.sil);
  g.globalCompositeOperation = "destination-out";
  g.lineWidth = 9;
  g.stroke(sil);
  g.fill(sil);
  g.globalCompositeOperation = "source-over";
  g.fill(sil, "evenodd");
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 16;
  return t;
}

const toBack = (g: THREE.BufferGeometry, x: number, y: number, lift: number) => g.rotateY(Math.PI).translate(-x, y, -D / 2 - lift);

export function Phone({ aim }: { aim: React.RefObject<THREE.Vector3> }) {
  const group = useRef<THREE.Group>(null!);
  const frame = useBodyMaterial("frame", { metalness: 1, roughness: 0.2, envMapIntensity: 1.35 });
  const back = useBodyMaterial("back", { metalness: 0.35, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 0.95 });
  const screen = useMemo(dialerScreen, []);
  const dialed = useRef(-1);

  const geo = useMemo(() => {
    const ring = (R: number, x: number, h: number) =>
      toBack(pebble({ w: R * 2, h: R * 2, r: R, d: h, bevel: 0.022, n: 2, corner: 28 }), x, LENS[1], h / 2);
    return {
      body: pebble({ w: W, h: H, r: 0.27, d: D, bevel: 0.062, corner: 26 }),
      buttons: [
        [0.5, 0.42],
        [-0.02, 0.24],
        [-0.34, 0.24],
      ].map(([y, h], i) => pebble({ w: 0.075, h, r: 0.036, d: 0.05, bevel: 0.016 }).rotateY(Math.PI / 2).translate((i ? -1 : 1) * (W / 2 - 0.004), y + (i ? 0.75 : 0), 0)),
      glass: pebble({ w: W - 0.075, h: H - 0.075, r: 0.235, d: 0.044, bevel: 0.01, corner: 24 }).translate(0, 0, D / 2 - 0.01),
      screen: pebble({ w: W - 0.14, h: H - 0.14, r: 0.205, d: 0.004, bevel: 0.001, corner: 24 }).translate(0, 0, D / 2 + 0.0135),
      back: toBack(pebble({ w: W - 0.075, h: H - 0.075, r: 0.235, d: 0.05, bevel: 0.013, corner: 24 }), 0, 0, -0.01),
      island: toBack(pebble({ w: 1.24, h: 0.47, r: 0.235, d: 0.09, bevel: 0.024, n: 2.1, corner: 24 }), 0, LENS[1], 0.015),
      rings: [ring(0.285, 0, 0.12), ring(0.135, 0.445, 0.085), ring(0.135, -0.445, 0.085), toBack(pebble({ w: 0.092, h: 0.092, r: 0.046, d: 0.034, bevel: 0.008, n: 2 }), 0, LENS[1] - 0.37, 0.006)],
      band: new THREE.BoxGeometry(W + 0.0015, 0.016, D * 0.25),
      bandV: new THREE.BoxGeometry(0.016, H + 0.0015, D * 0.25),
    };
  }, []);
  const logo = useMemo(backLogo, []);

  useEffect(() => () => {
    Object.values(geo).flat().forEach((g) => g.dispose());
    screen.tex.dispose();
    logo.dispose();
  }, [geo, screen, logo]);

  useFrame((state, dt) => {
    const f = frameOf(state.size.width / state.size.height);
    const set = f.portrait ? shots.tall : shots.wide;
    const a = set[f.from];
    const b = set[f.to];
    const e = ease(f.t);
    const k = Math.sin(Math.PI * f.t);
    const time = state.clock.elapsedTime;
    const calm = 1 - mix(a.lens, b.lens, e) * 0.75;
    const inn = 1 - Math.pow(1 - f.enter, 3);

    // giro livre: solta e volta para a volta completa mais próxima
    if (!stage.dragging) {
      const home = Math.round(stage.yaw / (Math.PI * 2)) * Math.PI * 2;
      stage.yaw = THREE.MathUtils.damp(stage.yaw, home, 2.6, dt);
      if (Math.abs(stage.yaw - home) < 0.001) stage.yaw = 0;
    }

    const g = group.current;
    g.position.set(
      mix(a.pos[0], b.pos[0], e),
      mix(a.pos[1], b.pos[1], e) + Math.sin(time * 0.9) * 0.035 * calm - (1 - inn) * 3.6,
      mix(a.pos[2], b.pos[2], e),
    );
    g.rotation.set(
      mix(a.rot[0], b.rot[0], e) + Math.sin(time * 0.7) * 0.018 * calm + k * 0.16 - stage.pointerY * 0.05 * calm,
      mix(a.rot[1], b.rot[1], e) + (stage.scroll - 0.5) * 0.12 + stage.pointerX * 0.09 * calm + stage.yaw - (1 - inn) * 2.8,
      mix(a.rot[2], b.rot[2], e) + Math.sin(time * 0.55) * 0.012 * calm - k * 0.1,
      "XYZ",
    );
    g.updateMatrixWorld();
    aim.current.set(...LENS).applyMatrix4(g.matrixWorld);

    const wave = f.t <= 0 ? -3 : mix(-2.1, 2.1, clamp01((f.t - 0.12) / 0.7));
    frame.update(f.from, f.to, wave);
    back.update(f.from, f.to, wave);

    const count = f.enter < 0.75 ? 0 : Math.round(f.p) + 1;
    if (count !== dialed.current) {
      dialed.current = count;
      screen.draw(count);
    }
  });

  return (
    <group ref={group}>
      <mesh geometry={geo.body} material={frame.m} />
      {geo.buttons.map((g, i) => (
        <mesh key={i} geometry={g} material={frame.m} />
      ))}
      {[1.16, -1.16].map((y) => (
        <mesh key={y} geometry={geo.band} position-y={y}>
          <meshStandardMaterial color="#20241f" roughness={0.6} />
        </mesh>
      ))}
      {[0.44, -0.44].map((x) => (
        <mesh key={x} geometry={geo.bandV} position-x={x}>
          <meshStandardMaterial color="#20241f" roughness={0.6} />
        </mesh>
      ))}

      <mesh geometry={geo.glass}>
        <meshPhysicalMaterial color="#050605" roughness={0.08} clearcoat={1} clearcoatRoughness={0.03} />
      </mesh>
      <mesh geometry={geo.screen}>
        <meshStandardMaterial color="#000" emissive="#fff" emissiveMap={screen.tex} emissiveIntensity={1} roughness={0.1} envMapIntensity={0.7} />
      </mesh>
      <mesh position={[0, H / 2 - 0.19, D / 2 + 0.017]}>
        <circleGeometry args={[0.036, 32]} />
        <meshStandardMaterial color="#020302" roughness={0.15} />
      </mesh>

      <mesh geometry={geo.back} material={back.m} />
      <mesh geometry={geo.island} material={back.m} />
      {geo.rings.map((g, i) => (
        <mesh key={i} geometry={g} material={frame.m} />
      ))}
      <group rotation-y={Math.PI} position={[0, LENS[1], -D / 2]}>
        {[
          [0, 0.252, 0.1215],
          [0.445, 0.112, 0.0865],
          [-0.445, 0.112, 0.0865],
        ].map(([x, r, z]) => (
          <group key={x} position={[x, 0, z]}>
            <mesh>
              <circleGeometry args={[r, 72]} />
              <shaderMaterial {...lensShader} />
            </mesh>
            <mesh scale-z={0.16} position-z={0.002}>
              <sphereGeometry args={[r, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshPhysicalMaterial transparent opacity={0.12} roughness={0.02} metalness={0} clearcoat={1} color="#0a0f0a" envMapIntensity={2.2} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -0.37, 0.0235]}>
          <circleGeometry args={[0.034, 32]} />
          <meshStandardMaterial color="#fff3d2" emissive="#ffe3a0" emissiveIntensity={0.3} roughness={0.12} />
        </mesh>
        <mesh position={[0, -1.74, 0.0165]}>
          <planeGeometry args={[1.02, 1.02 * (410 / 1024)]} />
          <meshStandardMaterial map={logo} transparent metalness={0.9} roughness={0.28} color="#eef2ea" polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      </group>
    </group>
  );
}
