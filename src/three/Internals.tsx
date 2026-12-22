"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Kit } from "./kit";
import { pebble } from "./pebble";
import { LensGlass } from "./Slab";
import { batteryPrint, boardPrint, platePrint } from "./textures";

type Box = [x: number, y: number, z: number, w: number, h: number, d: number, r?: number];
/** Junta blocos arredondados em uma malha só: menos chamadas de desenho. */
const blocks = (list: Box[], bevel = 0.008) =>
  mergeGeometries(list.map(([x, y, z, w, h, d, r = 0.02]) => pebble({ w, h, d, r, bevel: Math.min(bevel, d * 0.4), corner: 5 }).translate(x, y, z)))!;
const discs = (list: [x: number, y: number, z: number, r: number, d: number][], bevel = 0.012) =>
  mergeGeometries(list.map(([x, y, z, r, d]) => pebble({ w: r * 2, h: r * 2, r, d, bevel, n: 2, corner: 14 }).translate(x, y, z)))!;

/** Componentes minúsculos soldados na placa, espalhados sempre do mesmo jeito. */
function specks() {
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const list: Box[] = [];
  while (list.length < 74) {
    const x = (rnd() - 0.5) * 1.14;
    const y = 0.4 + (rnd() - 0.5) * 0.46;
    const taken = (Math.abs(x + 0.33) < 0.25 && Math.abs(y - 0.42) < 0.21) || (Math.abs(x - 0.16) < 0.2 && Math.abs(y - 0.49) < 0.14) || (Math.abs(x - 0.47) < 0.13 && Math.abs(y - 0.36) < 0.19);
    if (taken) continue;
    const wide = rnd() > 0.5;
    list.push([x, y, 0.024, wide ? 0.036 : 0.018, wide ? 0.018 : 0.036, 0.018, 0.002]);
  }
  return mergeGeometries(list.map(([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)))!;
}

/** Espiral de cobre da recarga sem fio. */
function coil() {
  const turns = 9;
  const pts = Array.from({ length: turns * 40 + 1 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    const r = 0.19 + (0.3 * i) / (turns * 40);
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 48, 0.0135, 6);
}

/** Miolo do aparelho clássico. Só existe na cena enquanto o aparelho está aberto. */
export function Internals({ kit, layers }: { kit: Kit; layers: (layer: 0 | 1 | 2 | 3 | 4 | 5) => (g: THREE.Group | null) => void }) {
  const mat = useMemo(
    () => ({
      metal: new THREE.MeshStandardMaterial({ color: "#cfd4cf", metalness: 1, roughness: 0.3 }),
      dark: new THREE.MeshPhysicalMaterial({ color: "#101210", roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
      copper: new THREE.MeshStandardMaterial({ color: "#c47a3e", metalness: 1, roughness: 0.3 }),
      gold: new THREE.MeshStandardMaterial({ color: "#d9b765", metalness: 1, roughness: 0.32 }),
      lime: new THREE.MeshStandardMaterial({ color: "#97d846", roughness: 0.5 }),
      sheet: new THREE.MeshStandardMaterial({ color: "#1b1e1c", metalness: 0.5, roughness: 0.55 }),
      board: new THREE.MeshPhysicalMaterial({ map: boardPrint(), roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
      plate: new THREE.MeshStandardMaterial({ map: platePrint(), metalness: 0.9, roughness: 0.42, color: "#dfe4df" }),
      battery: new THREE.MeshPhysicalMaterial({ map: batteryPrint(), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    }),
    [],
  );
  const geo = useMemo(
    () => ({
      plate: pebble({ w: 1.37, h: 2.9, r: 0.22, d: 0.022, bevel: 0.006, corner: 18 }),
      board: pebble({ w: 1.24, h: 0.58, r: 0.06, d: 0.03, bevel: 0.006, corner: 8 }),
      tail: pebble({ w: 1.2, h: 0.24, r: 0.06, d: 0.03, bevel: 0.006, corner: 8 }),
      shields: blocks([
        [-0.33, 0.42, 0.045, 0.44, 0.36, 0.06, 0.03],
        [0.47, 0.36, 0.036, 0.2, 0.32, 0.042, 0.02],
        [-0.1, -1.28, 0.03, 0.3, 0.13, 0.05, 0.045],
        [0.4, -1.27, 0.035, 0.24, 0.15, 0.06, 0.03],
      ]),
      chips: blocks([
        [0.16, 0.49, 0.034, 0.32, 0.2, 0.038, 0.012],
        [0.08, 0.24, 0.028, 0.16, 0.1, 0.026, 0.01],
        [-0.42, -1.27, 0.035, 0.32, 0.16, 0.06, 0.03],
      ]),
      specks: specks(),
      flex: blocks([[0.585, -0.5, 0, 0.075, 1.5, 0.008, 0.01]], 0.002),
      stripe: blocks([[-0.33, 0.29, 0.0765, 0.36, 0.022, 0.004, 0.004]], 0.001),
      battery: pebble({ w: 1.08, h: 1.18, r: 0.08, d: 0.085, bevel: 0.03, corner: 12 }),
      tape: pebble({ w: 1.02, h: 1.12, r: 0.06, d: 0.008, bevel: 0.002, corner: 8 }),
      shade: pebble({ w: 1.24, h: 2.62, r: 0.16, d: 0.012, bevel: 0.004, corner: 14 }),
      driver: blocks([
        [0, -1.02, 0.012, 0.9, 0.17, 0.02, 0.02],
        [0, -0.7, 0.012, 0.5, 0.05, 0.012, 0.01],
      ]),
      tab: blocks([[0.16, -0.88, 0.014, 0.12, 0.2, 0.008, 0.01], [0.16, 0.2, 0.014, 0.12, 2, 0.008, 0.01], [0.16, 1.18, 0.02, 0.2, 0.08, 0.018, 0.01]], 0.002),
      plug: blocks([[0.34, 0.63, -0.01, 0.22, 0.09, 0.016, 0.01]]),
      bracket: pebble({ w: 1.2, h: 0.5, r: 0.1, d: 0.035, bevel: 0.01, corner: 10 }),
      barrels: discs([
        [0, 0.94, 0.07, 0.24, 0.13],
        [0.445, 0.94, 0.05, 0.12, 0.09],
        [-0.445, 0.94, 0.05, 0.12, 0.09],
      ]),
      collars: discs([
        [0, 0.94, 0.03, 0.262, 0.04],
        [0.445, 0.94, 0.028, 0.14, 0.036],
        [-0.445, 0.94, 0.028, 0.14, 0.036],
      ]),
      coil: coil(),
      sheet: pebble({ w: 1.12, h: 1.12, r: 0.56, d: 0.01, bevel: 0.003, n: 2, corner: 28 }),
      leads: blocks(
        [
          [0.05, 0.62, 0, 0.05, 0.34, 0.008, 0.01],
          [-0.05, 0.62, 0, 0.05, 0.34, 0.008, 0.01],
        ],
        0.002,
      ),
      screws: discs(
        [-1, 1].flatMap((x) => [1.3, 0.56, 0.08, -0.62, -1.3].map((y) => [x * 0.6, y, 0, 0.026, 0.034] as [number, number, number, number, number])),
        0.006,
      ),
    }),
    [],
  );
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      Object.values(mat).forEach((m) => {
        (m as THREE.MeshStandardMaterial).map?.dispose();
        m.dispose();
      });
    },
    [geo, mat],
  );

  // tudo aqui é visto pelas costas do aparelho: +z local aponta para a tampa
  return (
    <>
      <group ref={layers(0)} rotation-y={Math.PI}>
        <group position-z={-0.043}>
          <mesh geometry={geo.shade} material={mat.sheet} />
          <mesh geometry={geo.driver} material={mat.dark} />
          <mesh geometry={geo.tab} material={mat.copper} />
        </group>
      </group>
      <group ref={layers(1)} rotation-y={Math.PI}>
        <mesh geometry={geo.plate} material={mat.plate} position-z={-0.025} />
      </group>
      <group ref={layers(2)} rotation-y={Math.PI}>
        <mesh geometry={geo.board} material={mat.board} position-y={0.4} />
        <mesh geometry={geo.tail} material={mat.board} position-y={-1.27} />
        <mesh geometry={geo.shields} material={mat.metal} />
        <mesh geometry={geo.chips} material={mat.dark} />
        <mesh geometry={geo.specks} material={mat.gold} />
        <mesh geometry={geo.stripe} material={mat.lime} />
        <mesh geometry={geo.flex} material={mat.copper} />
      </group>
      <group ref={layers(3)} rotation-y={Math.PI}>
        <mesh geometry={geo.battery} material={mat.battery} position={[-0.03, -0.52, 0]} />
        <mesh geometry={geo.tape} material={mat.sheet} position={[-0.03, -0.52, -0.044]} />
        <mesh geometry={geo.plug} material={mat.gold} position={[-0.03, -0.52, 0]} />
      </group>
      <group ref={layers(4)} rotation-y={Math.PI}>
        <mesh geometry={geo.bracket} material={mat.dark} position-y={0.94} />
        <mesh geometry={geo.barrels} material={mat.dark} />
        <mesh geometry={geo.collars} material={mat.metal} />
        <LensGlass kit={kit} r={0.205} position={[0, 0.94, 0.137]} />
        <LensGlass kit={kit} r={0.096} position={[0.445, 0.94, 0.097]} />
        <LensGlass kit={kit} r={0.096} position={[-0.445, 0.94, 0.097]} />
      </group>
      <group ref={layers(5)} rotation-y={Math.PI}>
        <mesh geometry={geo.sheet} material={mat.sheet} position={[0, -0.2, 0]} />
        <mesh geometry={geo.coil} material={mat.copper} position={[0, -0.2, 0.014]} />
        <mesh geometry={geo.leads} material={mat.copper} position={[0, -0.2, 0]} />
        <mesh geometry={geo.screws} material={mat.metal} />
      </group>
    </>
  );
}
