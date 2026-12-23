"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { stage } from "@/lib/stage";
import { frameOf, INSIDE } from "./choreography";
import { paintOf } from "./paint";

/**
 * Partículas que saltam da silhueta do aparelho, giram em volta e voltam.
 * Escondem a troca de formato e marcam o instante em que o aparelho se abre.
 */
export function Sparks({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null!);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    let s = 23;
    const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < count; i++) {
      // três em cada quatro nascem no contorno
      const edge = rnd() < 0.75;
      const side = rnd() < 0.67;
      const x = edge && side ? (rnd() < 0.5 ? -0.7 : 0.7) : (rnd() - 0.5) * 1.4;
      const y = edge && !side ? (rnd() < 0.5 ? -1.45 : 1.45) : (rnd() - 0.5) * 2.9;
      p.set([x, y, (rnd() - 0.5) * 0.2], i * 3);
      seed[i] = rnd();
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    return g;
  }, [count]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uT: { value: 1 }, uPx: { value: 1 }, uColor: { value: new THREE.Color() }, uGlow: { value: 0 } },
        vertexShader: `attribute float seed; uniform float uT, uPx; varying float vA;
          void main(){
            float t = clamp(uT*1.25-seed*.25,0.,1.); float b = sin(3.14159*pow(t,.7));
            vec3 p = position;
            float reach = .35+1.9*fract(seed*7.3)*fract(seed*3.1);
            p.xy *= 1.+b*reach*.75; p.z += b*(fract(seed*13.7)-.5)*2.6;
            float a = b*(1.2+2.4*fract(seed*5.1)); float c = cos(a), s = sin(a);
            p.xz = mat2(c,-s,s,c)*p.xz; p.y += sin(seed*40.)*b*.4;
            vA = smoothstep(0.,.18,t)*smoothstep(1.,.7,t);
            vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
            gl_PointSize = uPx*(26.+60.*pow(fract(seed*17.),3.))/-mv.z; }`,
        fragmentShader: `uniform vec3 uColor; uniform float uGlow; varying float vA;
          void main(){ float d = length(gl_PointCoord-.5); float core = smoothstep(.32,.12,d);
            gl_FragColor = vec4(uColor, (core+uGlow*.35*smoothstep(.5,.1,d))*vA); }`,
      }),
    [],
  );
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  useFrame((state) => {
    const f = frameOf(state.size.width / state.size.height);
    // fora do estúdio, as faíscas seguem o scroll: o aparelho se abrindo e se fechando
    const opening = f.from === INSIDE || f.from === INSIDE + 6;
    const t = stage.burst < 1 ? stage.burst : opening ? f.t : 0;
    ref.current.visible = t > 0 && t < 1;
    if (!ref.current.visible) return;
    const pos = f.t < 0.5 ? f.a.pos : f.b.pos;
    ref.current.position.set(pos[0], pos[1], pos[2]);
    mat.uniforms.uT.value = t;
    mat.uniforms.uPx.value = state.gl.getPixelRatio();
    mat.uniforms.uGlow.value = f.lookB.tone === "paper" ? 1 : 0;
    mat.uniforms.uColor.value.copy(paintOf(f.lookB).spark);
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} visible={false} renderOrder={5} />;
}
