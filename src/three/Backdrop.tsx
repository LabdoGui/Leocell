"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import type { Look } from "@/lib/worlds";
import { frameOf } from "./choreography";
import { paintOf } from "./paint";

const fragment = /* glsl */ `
  precision highp float;
  uniform vec2 uRes; uniform float uTime, uWipe, uPortrait, uEnter;
  uniform vec2 uFocus;
  uniform vec3 uCenter[2], uEdge[2], uBeam[2];
  uniform float uPower[2], uShade[2];

  float hash(float n){ return fract(sin(n)*43758.5453); }
  float hash2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  float noise(float x){ float i=floor(x), f=fract(x); return mix(hash(i),hash(i+1.),f*f*(3.-2.*f)); }

  vec3 field(vec3 cen, vec3 edg, vec3 bea, float pw, float sd, vec2 q){
    float d = length((q-uFocus)*vec2(.78,1.));
    vec3 col = mix(cen, edg, smoothstep(.05, 1.02, d));

    // feixes volumétricos: ruído em ângulo a partir de uma fonte acima do quadro
    vec2 src = vec2(uFocus.x-.55, .86);
    vec2 r = q-src; float a = atan(r.x,-r.y), len = length(r);
    float s = noise(a*11.+uTime*.10)*.55 + noise(a*27.-uTime*.13+7.)*.3 + noise(a*61.+3.)*.15;
    s = smoothstep(.34,.86,s) * smoothstep(1.05,.1,abs(a-.42)) * exp(-len*.95) * smoothstep(.0,.35,len);
    col += bea*s*pw;

    // chão: horizonte suave e sombra do aparelho
    float fl = smoothstep(-.36,-.56,q.y);
    col = mix(col, edg*.86, fl*.5);
    vec2 sh = (q-vec2(uFocus.x,mix(-.475,-.085,uPortrait)))*vec2(mix(3.1,4.,uPortrait),mix(17.,24.,uPortrait));
    float shade = exp(-dot(sh,sh));
    col *= 1. - shade*sd*uEnter;
    return col;
  }

  void main(){
    vec2 uv = gl_FragCoord.xy/uRes; float asp=uRes.x/uRes.y;
    vec2 q = (uv-.5)*vec2(asp,1.);
    vec3 col = field(uCenter[0],uEdge[0],uBeam[0],uPower[0],uShade[0],q);
    if(uWipe>0.) {
      vec2 v = q-uFocus; float ang = atan(v.y,v.x);
      float wob = sin(ang*3.+uTime*.4)*.021+sin(ang*5.-uTime*.3+1.7)*.015+sin(ang*9.+uTime*.2)*.007;
      float R = uWipe*(asp*.75+1.1); float d = length(v)+wob*(1.+uWipe);
      float m = smoothstep(R,R-.012,d);
      col = mix(col, field(uCenter[1],uEdge[1],uBeam[1],uPower[1],uShade[1],q), m);
      // frente de luz na borda da troca
      col += vec3(.97,1.,.89)*exp(-abs(d-R)*26.)*.38*smoothstep(0.,.08,uWipe)*(1.-uWipe);
    }
    col += (hash2(gl_FragCoord.xy+fract(uTime))-.5)/110.;
    gl_FragColor = vec4(col,1.);
  }
`;

export function Backdrop() {
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  // o material nasce fora do JSX: o R3F copia uniforms primitivos passados por prop
  const material = useMemo(() => {
    const uniforms = {
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uWipe: { value: 0 },
      uEnter: { value: 0 },
      uPortrait: { value: 0 },
      uFocus: { value: new THREE.Vector2() },
      uCenter: { value: [new THREE.Color(), new THREE.Color()] },
      uEdge: { value: [new THREE.Color(), new THREE.Color()] },
      uBeam: { value: [new THREE.Color(), new THREE.Color()] },
      uPower: { value: [0, 0] },
      uShade: { value: [0, 0] },
    };
    return new THREE.ShaderMaterial({
      uniforms,
      vertexShader: "void main(){ gl_Position = vec4(position.xy, 1., 1.); }",
      fragmentShader: fragment,
      depthTest: false,
      depthWrite: false,
    });
  }, []);

  useFrame((state) => {
    const { uniforms } = material;
    const f = frameOf(state.size.width / state.size.height);
    gl.getDrawingBufferSize(uniforms.uRes.value);
    uniforms.uTime.value = state.clock.elapsedTime;
    const put = (i: number, look: Look) => {
      const p = paintOf(look);
      uniforms.uCenter.value[i].copy(p.center);
      uniforms.uEdge.value[i].copy(p.edge);
      uniforms.uBeam.value[i].copy(p.beam);
      uniforms.uPower.value[i] = look.field.beamPower;
      uniforms.uShade.value[i] = look.field.shade;
    };
    put(0, f.lookA);
    put(1, f.lookB);
    uniforms.uWipe.value = f.wipe;
    uniforms.uEnter.value = f.enter;
    uniforms.uPortrait.value = f.portrait ? 1 : 0;
    uniforms.uFocus.value.set(f.portrait ? 0 : 0.2 * Math.min(size.width / size.height, 1.8), f.portrait ? 0.17 : 0.02);
  });

  return (
    <mesh frustumCulled={false} renderOrder={-100} material={material}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
