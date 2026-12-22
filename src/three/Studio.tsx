"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { HOLDS } from "@/lib/worlds";
import { useDisplayFont } from "@/lib/useDisplayFont";
import { stage } from "@/lib/stage";
import { Lights, StageScene } from "./Scene";
import { shots, type Shot } from "./choreography";
import { Phone } from "./Phone";

/** ?mundo=0..2 fotografa o quadro inteiro; ?vitrine=0..2, só o aparelho com fundo transparente. */
export default function Studio({ onReady }: { onReady: () => void }) {
  const q = useMemo(() => new URLSearchParams(location.search), []);
  const shelf = q.get("vitrine");
  const world = Number(shelf ?? q.get("mundo") ?? 0);
  const aim = useRef(new THREE.Vector3());
  const font = useDisplayFont();
  const [set, ok] = useState(false);

  useEffect(() => {
    const at = q.get("scroll");
    stage.scroll = at ? Number(at) : world === 0 ? 0 : world === 2 ? 1 : (HOLDS[1][0] + HOLDS[1][1]) / 2;
    stage.enter = 1;
    if (shelf !== null) {
      const pose: Shot[] = [
        { pos: [0, 0, 0], rot: [0.02, -0.42, 0], distance: 8, lens: 0, aim: [0, 0, 0] },
        { pos: [0, 0, 0], rot: [0.02, Math.PI + 0.42, 0], distance: 8, lens: 0, aim: [0, 0, 0] },
        { pos: [0, 0, 0], rot: [0.02, Math.PI - 0.42, 0], distance: 8, lens: 0, aim: [0, 0, 0] },
      ];
      shots.wide = pose;
      shots.tall = pose;
    }
    ok(true);
  }, [q, shelf, world]);

  if (!set || !font) return null;
  return (
    <Canvas dpr={1} camera={{ fov: 26, near: 0.1, far: 60, position: [0, 0, 7.2] }} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} onCreated={({ gl }) => void ((gl.toneMapping = THREE.NeutralToneMapping), (gl.toneMappingExposure = 1.05))}>
      {shelf !== null ? (
        <>
          <Lights />
          <Phone aim={aim} />
        </>
      ) : (
        <StageScene dust={130} />
      )}
      <Count onReady={onReady} />
    </Canvas>
  );
}

function Count({ onReady }: { onReady: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    if (++n.current === 4) onReady();
  });
  return null;
}
