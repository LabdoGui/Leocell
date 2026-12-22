"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { INSIDE_HOLDS } from "@/lib/inside";
import { stage } from "@/lib/stage";
import { useDisplayFont } from "@/lib/useDisplayFont";
import { HOLDS, seek } from "@/lib/worlds";
import { INSIDE, shots, STUDIO, type Shot } from "./choreography";
import { newAim, Phone } from "./Phone";
import { Lights, StageScene } from "./Scene";

/**
 * Laboratório de fotos, só em desenvolvimento.
 * ?pose=0..11 (aceita fração) fotografa o quadro inteiro; ?so=frente|verso, só o aparelho, com fundo transparente.
 * Opções: formato=0..2, cor=0..3, dobra=0..1, faisca=0..1, aproxima=0..1, giro=graus.
 */
export default function Photo({ onReady }: { onReady: () => void }) {
  const q = useMemo(() => new URLSearchParams(location.search), []);
  const only = q.get("so");
  const aim = useRef(newAim());
  const font = useDisplayFont();
  const [set, ok] = useState(false);

  useEffect(() => {
    const n = (k: string, d = 0) => Number(q.get(k) ?? d);
    const pose = only ? STUDIO : n("pose");
    if (pose >= INSIDE) {
      stage.room = 1;
      stage.inside = pose === STUDIO ? 1 : seek(pose - INSIDE, INSIDE_HOLDS);
    } else stage.scroll = pose === 2 ? 1 : seek(pose, HOLDS);
    stage.enter = 1;
    stage.touched = Infinity;
    stage.model = n("formato");
    stage.finish = stage.finishFrom = n("cor");
    stage.fold = n("dobra");
    stage.burst = n("faisca", 1);
    stage.zoom = n("aproxima");
    stage.yaw = THREE.MathUtils.degToRad(n("giro"));
    if (only) {
      const closed = stage.fold > 0.5;
      const alone: Shot = {
        pos: [0, 0, 0],
        rot: [0.02, only === "verso" ? Math.PI + 0.42 : -0.42, 0],
        distance: closed ? 5.4 : 8,
        aim: [0, 0, 0],
        keys: { set: 0, reach: 1, size: 0 },
      };
      shots.wide[STUDIO] = shots.tall[STUDIO] = alone;
    }
    ok(true);
  }, [q, only]);

  if (!set || !font) return null;
  return (
    <Canvas dpr={1} camera={{ fov: 26, near: 0.1, far: 60, position: [0, 0, 8] }} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} onCreated={({ gl }) => void ((gl.toneMapping = THREE.NeutralToneMapping), (gl.toneMappingExposure = 1.05))}>
      {only ? (
        <>
          <Lights />
          <Phone aim={aim} />
          <Aimed />
        </>
      ) : (
        <StageScene dust={130} />
      )}
      <Count onReady={onReady} />
    </Canvas>
  );
}

function Aimed() {
  useFrame(({ camera }) => camera.position.setZ(shots.wide[STUDIO].distance));
  return null;
}

function Count({ onReady }: { onReady: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    if (++n.current === 4) onReady();
  });
  return null;
}
