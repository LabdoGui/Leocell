"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Kit } from "./kit";
import { pebble } from "./pebble";

type Lens = { x: number; y: number; ring: number; glass: number; lift: number };
export type SlabSpec = {
  w: number;
  h: number;
  d: number;
  r: number;
  island: { x: number; y: number; w: number; h: number; r: number };
  lenses: Lens[];
  flash: [x: number, y: number];
  /** altura do centro da logo e largura */
  logo: [y: number, width: number];
  /** x é o lado (1 ou -1), y e comprimento */
  buttons: [side: number, y: number, length: number][];
};

export const classic: SlabSpec = {
  w: 1.46,
  h: 3,
  d: 0.17,
  r: 0.27,
  island: { x: 0, y: 0.94, w: 1.24, h: 0.47, r: 0.235 },
  lenses: [
    { x: 0, y: 0.94, ring: 0.285, glass: 0.252, lift: 0.12 },
    { x: 0.445, y: 0.94, ring: 0.135, glass: 0.112, lift: 0.085 },
    { x: -0.445, y: 0.94, ring: 0.135, glass: 0.112, lift: 0.085 },
  ],
  flash: [0, 0.57],
  logo: [-0.8, 1.02],
  buttons: [
    [1, 0.5, 0.42],
    [-1, 0.73, 0.24],
    [-1, 0.41, 0.24],
  ],
};

export const compact: SlabSpec = {
  w: 1.34,
  h: 2.56,
  d: 0.2,
  r: 0.36,
  island: { x: 0.34, y: 0.74, w: 0.44, h: 0.86, r: 0.22 },
  lenses: [
    { x: 0.34, y: 0.95, ring: 0.175, glass: 0.148, lift: 0.1 },
    { x: 0.34, y: 0.53, ring: 0.175, glass: 0.148, lift: 0.1 },
  ],
  flash: [0, 0.95],
  logo: [-0.72, 0.86],
  buttons: [
    [1, 0.42, 0.36],
    [-1, 0.42, 0.52],
  ],
};

/** Coloca uma peça na face de trás; `x` é visto por quem olha as costas do aparelho. */
const toBack = (g: THREE.BufferGeometry, d: number, x: number, y: number, lift: number) => g.rotateY(Math.PI).translate(-x, y, -d / 2 - lift);

export const lensDisc = new THREE.CircleGeometry(1, 72);
export const lensDome = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);

/** Vidro da lente visto por trás; o grupo já está virado para as costas. */
export function LensGlass({ kit, r, ...at }: { kit: Kit; r: number; position: [number, number, number] }) {
  return (
    <group {...at} scale={[r, r, r]}>
      <mesh geometry={lensDisc} material={kit.lens} />
      <mesh geometry={lensDome} material={kit.dome} scale-z={0.16} position-z={0.01} />
    </group>
  );
}

/**
 * Aparelho de peça única, em três camadas que podem se separar: tela, aro e tampa.
 * Desenho original, feito em código: não reproduz nenhum modelo comercial.
 */
export function Slab({ spec, kit, screen, layers }: { spec: SlabSpec; kit: Kit; screen: THREE.Material; layers?: (layer: 0 | 1 | 6) => (g: THREE.Group | null) => void }) {
  const { w, h, d, r } = spec;
  const geo = useMemo(
    () => ({
      frame: [
        pebble({ w, h, r, d, bevel: Math.min(0.062, d * 0.36), corner: 26, hole: { w: w - 0.13, h: h - 0.13, r: r - 0.065 } }),
        ...spec.buttons.map(([side, y, l]) => pebble({ w: 0.075, h: l, r: 0.036, d: 0.05, bevel: 0.016 }).rotateY(Math.PI / 2).translate(side * (w / 2 - 0.004), y, 0)),
      ],
      // só na borda: com o aparelho aberto, o miolo do aro fica livre
      bands: mergeGeometries(
        [1, -1].flatMap((sx) =>
          [1, -1].flatMap((sy) => [
            new THREE.BoxGeometry(0.05, 0.016, d * 0.25).translate(sx * (w / 2 - 0.02425), sy * (h / 2 - 0.34), 0),
            new THREE.BoxGeometry(0.016, 0.05, d * 0.25).translate(sx * (w / 2 - 0.29), sy * (h / 2 - 0.02425), 0),
          ]),
        ),
      )!,
      glass: pebble({ w: w - 0.075, h: h - 0.075, r: r - 0.035, d: 0.044, bevel: 0.01, corner: 24 }).translate(0, 0, d / 2 - 0.01),
      screen: pebble({ w: w - 0.14, h: h - 0.14, r: r - 0.065, d: 0.004, bevel: 0.001, corner: 24 }).translate(0, 0, d / 2 + 0.0135),
      back: [
        toBack(pebble({ w: w - 0.075, h: h - 0.075, r: r - 0.035, d: 0.05, bevel: 0.013, corner: 24 }), d, 0, 0, -0.01),
        toBack(pebble({ w: spec.island.w, h: spec.island.h, r: spec.island.r, d: 0.09, bevel: 0.024, n: 2.1, corner: 24 }), d, spec.island.x, spec.island.y, 0.015),
      ],
      rings: [
        ...spec.lenses.map((l) => toBack(pebble({ w: l.ring * 2, h: l.ring * 2, r: l.ring, d: l.lift, bevel: 0.022, n: 2, corner: 28 }), d, l.x, l.y, l.lift / 2)),
        toBack(pebble({ w: 0.092, h: 0.092, r: 0.046, d: 0.034, bevel: 0.008, n: 2 }), d, spec.flash[0], spec.flash[1], 0.006),
      ],
    }),
    [spec, w, h, d, r],
  );
  useEffect(() => () => Object.values(geo).flat().forEach((g) => g.dispose()), [geo]);

  return (
    <>
      <group ref={layers?.(0)}>
        <mesh geometry={geo.glass} material={kit.glass} />
        <mesh geometry={geo.screen} material={screen} />
        <mesh position={[0, h / 2 - 0.19, d / 2 + 0.017]} material={kit.hole}>
          <circleGeometry args={[0.036, 32]} />
        </mesh>
      </group>

      <group ref={layers?.(1)}>
        {geo.frame.map((g, i) => (
          <mesh key={i} geometry={g} material={kit.frame.m} />
        ))}
        <mesh geometry={geo.bands} material={kit.band} />
      </group>

      <group ref={layers?.(6)}>
        {geo.back.map((g, i) => (
          <mesh key={i} geometry={g} material={kit.back.m} />
        ))}
        {geo.rings.map((g, i) => (
          <mesh key={i} geometry={g} material={kit.frame.m} />
        ))}
        <group rotation-y={Math.PI} position-z={-d / 2}>
          {spec.lenses.map((l) => (
            <LensGlass key={`${l.x} ${l.y}`} kit={kit} r={l.glass} position={[l.x, l.y, l.lift + 0.0015]} />
          ))}
          <mesh position={[spec.flash[0], spec.flash[1], 0.0235]} material={kit.flash}>
            <circleGeometry args={[0.034, 32]} />
          </mesh>
          <mesh position={[0, spec.logo[0], 0.0165]} material={kit.logo}>
            <planeGeometry args={[spec.logo[1], spec.logo[1] * (410 / 1024)]} />
          </mesh>
        </group>
      </group>
    </>
  );
}
