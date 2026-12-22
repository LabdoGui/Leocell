"use client";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";

type Panel = { at: [number, number, number]; rot?: [number, number, number]; size: [number, number]; power: number; color?: string };

/** Painéis de um estúdio fotográfico, vistos só nos reflexos. Dispensa baixar arquivos HDR. */
const panels: Panel[] = [
  { at: [0, 5, 1], rot: [Math.PI / 2, 0, 0], size: [8, 4], power: 3.6 },
  { at: [-5, 1, 2], rot: [0, Math.PI / 2, 0], size: [1.6, 8], power: 5 },
  { at: [5, 0.5, 1], rot: [0, -Math.PI / 2, 0], size: [1.2, 7], power: 3.6 },
  { at: [2.2, 2.4, 6], size: [1.5, 3.4], power: 1.9 },
  { at: [-3, -3.4, 4], rot: [0, 2.6, 0], size: [4, 1.4], power: 1, color: "#f4f6f2" },
  // bandeiras pretas: são elas que desenham o contraste no metal
  { at: [-4.4, 0, 4], rot: [0, 2.3, 0], size: [1.2, 9], power: 1, color: "#000" },
  { at: [4.6, 0, 3.4], rot: [0, -2.2, 0], size: [0.9, 9], power: 1, color: "#000" },
  { at: [0, 2, -6], size: [4, 4], power: 1.6 },
];

export function StudioLight() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const room = new THREE.Scene();
    room.background = new THREE.Color("#4d4e4d");
    const plane = new THREE.PlaneGeometry();
    const mats = panels.map(({ at, rot = [0, 0, 0], size, power, color = "#fff" }) => {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(plane, mat);
      mesh.position.set(...at);
      mesh.rotation.set(...rot);
      mesh.scale.set(size[0], size[1], 1);
      room.add(mesh);
      return mat;
    });
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(room, 0, 0.1, 50);
    scene.environment = target.texture;
    pmrem.dispose();
    plane.dispose();
    mats.forEach((m) => m.dispose());
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, scene]);
  return null;
}
