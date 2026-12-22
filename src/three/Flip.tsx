"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { stage } from "@/lib/stage";
import { screenMaterial, type Kit } from "./kit";
import { pebble } from "./pebble";
import { LensGlass } from "./Slab";
import { coverScreen, flipScreen } from "./textures";

const W = 1.4;
/** altura de cada metade e folga até o eixo da dobra */
const H = 1.5;
const GAP = 0.022;
const D = 0.13;
/** o eixo fica rente à tela: as duas metades se encontram sem sobrar vão */
const AXIS = D / 2 + 0.018;
const LENSES: [x: number, y: number][] = [
  [0.44, 1.2],
  [0.02, 1.2],
];

/** uv de uma metade dentro da imagem inteira da tela */
function halfUv(g: THREE.BufferGeometry, top: boolean) {
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 2 + (top ? 0.5 : 0));
  return g;
}

/** Aparelho que dobra ao meio. `stage.fold` = 1 é fechado. */
export function Flip({ kit }: { kit: Kit }) {
  const root = useRef<THREE.Group>(null!);
  const upper = useRef<THREE.Group>(null!);
  const spine = useRef<THREE.Group>(null!);
  const mat = useMemo(() => ({ screen: screenMaterial(flipScreen()), cover: screenMaterial(coverScreen()) }), []);

  const geo = useMemo(() => {
    const half = (s: 1 | -1) => {
      // metade de cima: cantos largos em cima, quase retos na dobra; a de baixo é o espelho
      const shape = (inset: number, r: number, d: number, bevel: number) =>
        pebble({
          w: W - inset * 2,
          h: H - inset,
          r: s > 0 ? r - inset : 0.05,
          foot: s > 0 ? 0.05 : r - inset,
          d,
          bevel,
          corner: 20,
        });
      const mid = s * (GAP + H / 2);
      const seam = s * (GAP + (H - 0.036) / 2);
      return {
        body: shape(0, 0.25, D, 0.048).translate(0, mid, 0),
        glass: shape(0.036, 0.25, 0.04, 0.009).translate(0, seam, D / 2 - 0.009),
        screen: halfUv(pebble({ w: W - 0.14, h: H - 0.07 + GAP, r: s > 0 ? 0.185 : 0.0001, foot: s > 0 ? 0.0001 : 0.185, d: 0.004, bevel: 0.001, corner: 20 }), s > 0).translate(0, (s * (H - 0.07 + GAP)) / 2, D / 2 + 0.0132),
        back: shape(0.036, 0.25, 0.045, 0.012)
          .rotateY(Math.PI)
          .translate(0, seam, -D / 2 + 0.01),
      };
    };
    const button = (y: number, h: number) => pebble({ w: 0.066, h, r: 0.032, d: 0.046, bevel: 0.014 }).rotateY(Math.PI / 2).translate(W / 2 - 0.004, y, 0);
    return {
      top: half(1),
      foot: half(-1),
      buttons: [button(0.98, 0.42), button(0.52, 0.24)],
      cover: pebble({ w: W - 0.13, h: H - 0.13, r: 0.2, foot: 0.09, d: 0.02, bevel: 0.006, corner: 18 }).rotateY(Math.PI).translate(0, GAP + (H - 0.036) / 2, -D / 2 - 0.014),
      rings: LENSES.map(([x, y]) => pebble({ w: 0.36, h: 0.36, r: 0.18, d: 0.07, bevel: 0.018, n: 2, corner: 24 }).translate(x, y, D / 2 + 0.045)),
      spine: pebble({ w: W - 0.05, h: 0.27, r: 0.06, d: 0.116, bevel: 0.05 }).translate(0, 0, -0.0745),
    };
  }, []);
  useEffect(
    () => () => {
      [geo.top, geo.foot].flatMap((h) => Object.values(h)).forEach((g) => g.dispose());
      [...geo.buttons, ...geo.rings, geo.cover, geo.spine].forEach((g) => g.dispose());
      Object.values(mat).forEach((m) => {
        m.emissiveMap?.dispose();
        m.dispose();
      });
    },
    [geo, mat],
  );

  useFrame(() => {
    const f = stage.fold;
    upper.current.rotation.x = f * Math.PI * 0.994;
    spine.current.rotation.x = f * Math.PI * 0.497;
    root.current.position.set(0, f * 0.76, -f * AXIS);
    mat.screen.emissiveIntensity = 1 - Math.max(0, f - 0.75) * 4;
    mat.cover.emissiveIntensity = Math.max(0, f - 0.4) / 0.6;
  });

  const half = (h: typeof geo.top) => (
    <>
      <mesh geometry={h.body} material={kit.frame.m} />
      <mesh geometry={h.glass} material={kit.glass} />
      <mesh geometry={h.screen} material={mat.screen} />
      <mesh geometry={h.back} material={kit.back.m} />
    </>
  );

  return (
    <group ref={root}>
      {half(geo.foot)}
      <mesh rotation-y={Math.PI} position={[0, -0.78, -D / 2 - 0.0135]} material={kit.logo}>
        <planeGeometry args={[0.92, 0.92 * (410 / 1024)]} />
      </mesh>
      <group position-z={AXIS}>
        <group ref={spine}>
          <mesh geometry={geo.spine} material={kit.frame.m} />
        </group>
        <group ref={upper}>
          <group position-z={-AXIS}>
            {half(geo.top)}
            {geo.buttons.map((g, i) => (
              <mesh key={i} geometry={g} material={kit.frame.m} />
            ))}
            <mesh position={[0, GAP + H - 0.15, D / 2 + 0.0165]} material={kit.hole}>
              <circleGeometry args={[0.034, 32]} />
            </mesh>
            <mesh geometry={geo.cover} material={kit.glass} />
            <group rotation-y={Math.PI}>
              {geo.rings.map((g, i) => (
                <mesh key={i} geometry={g} material={kit.frame.m} />
              ))}
              {LENSES.map(([x, y]) => (
                <LensGlass key={x} kit={kit} r={0.15} position={[x, y, D / 2 + 0.0815]} />
              ))}
              {/* a imagem fica de cabeça para baixo com o aparelho aberto e certa quando ele fecha */}
              <mesh position={[0, 0.52, D / 2 + 0.0252]} rotation-z={Math.PI} material={mat.cover}>
                <planeGeometry args={[1.06, 1.06 * (560 / 640)]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
