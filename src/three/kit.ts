"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { LOGO_VIEWBOX, logoPaths } from "@/brand/logo-paths";
import type { Look } from "@/lib/worlds";
import { paintOf } from "./paint";

/** Material do corpo com uma onda de cor que sobe pelo aparelho na troca de ambiente. */
function bodyMaterial(kind: "frame" | "back", params: THREE.MeshPhysicalMaterialParameters) {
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
  const update = (a: Look, b: Look, wave: number) => {
    uniforms.uOld.value.copy(paintOf(a)[kind]);
    uniforms.uNew.value.copy(paintOf(b)[kind]);
    uniforms.uWave.value = wave;
  };
  return { m, update };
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

/**
 * Materiais compartilhados por todos os formatos: trocar de aparelho
 * não compila shader novo, então a troca não engasga.
 */
export function useKit() {
  const kit = useMemo(() => {
    const logo = backLogo();
    const frame = bodyMaterial("frame", { metalness: 1, roughness: 0.2, envMapIntensity: 1.35 });
    const back = bodyMaterial("back", { metalness: 0.35, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 0.95 });
    return {
      frame,
      back,
      band: new THREE.MeshStandardMaterial({ color: "#20241f", roughness: 0.6 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#050605", roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }),
      hole: new THREE.MeshStandardMaterial({ color: "#020302", roughness: 0.15 }),
      lens: new THREE.ShaderMaterial(lensShader),
      dome: new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1, color: "#0a0f0a", envMapIntensity: 2.2 }),
      flash: new THREE.MeshStandardMaterial({ color: "#fff3d2", emissive: "#ffe3a0", emissiveIntensity: 0.3, roughness: 0.12 }),
      logo: new THREE.MeshStandardMaterial({ map: logo, transparent: true, metalness: 0.5, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }),
    };
  }, []);
  useEffect(
    () => () => {
      kit.logo.map?.dispose();
      Object.values(kit).forEach((m) => ("m" in m ? m.m : m).dispose());
    },
    [kit],
  );
  return kit;
}
export type Kit = ReturnType<typeof useKit>;

/** Tela acesa: a imagem é luz própria, não tinta. */
export const screenMaterial = (map: THREE.Texture) =>
  new THREE.MeshStandardMaterial({ color: "#000", emissive: "#fff", emissiveMap: map, emissiveIntensity: 1, roughness: 0.34, envMapIntensity: 0.6 });
