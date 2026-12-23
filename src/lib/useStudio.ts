"use client";
import gsap from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";
import { models } from "./models";
import { stage, touch } from "./stage";

export const TURN = Math.PI * 2;
/** pose do estúdio: o aparelho parte levemente virado (ver choreography.ts) */
const POSE = -0.5;
/** índice do dobrável em models */
export const FLIP = 1;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Comandos do estúdio 360°: formato, acabamento, giro, dobra e aproximação. `full` = com a cena 3D. */
export function useStudio(full: boolean) {
  const [model, setModel] = useState(0);
  /** cada formato guarda a cor em que foi deixado, e com ela o ambiente */
  const [picks, setPicks] = useState(models.map((m) => m.finish));
  const [closed, setClosed] = useState(false);
  const [near, setNear] = useState(false);
  const [side, setSide] = useState<"frente" | "verso">("frente");
  const finish = picks[model];

  const wanted = useRef(0);
  const tint = useRef<gsap.core.Tween>(null);
  /** Troca o acabamento. Um clique durante a troca a apressa e entra na fila. */
  const paint = useCallback((i: number) => {
    wanted.current = i;
    if (tint.current?.isActive()) return void tint.current.timeScale(3.5);
    if (stage.finish === i) return;
    stage.finishFrom = stage.finish;
    stage.finish = i;
    stage.tint = 0;
    tint.current = gsap.to(stage, {
      tint: 1,
      duration: still() ? 0.01 : 1.4,
      ease: "power1.inOut",
      onComplete: () => {
        stage.finishFrom = stage.finish;
        tint.current = null;
        if (wanted.current !== stage.finish) paint(wanted.current);
      },
    });
  }, []);

  const swap = useRef<gsap.core.Timeline>(null);
  const pickModel = useCallback((i: number) => {
    touch();
    setModel(i);
    setClosed(false);
    setNear(false);
    setSide("frente");
    gsap.to(stage, { zoom: 0, duration: 0.6, ease: "power2.out", overwrite: "auto" });
    if (stage.model === i && !swap.current?.isActive()) return;
    swap.current?.kill();
    // dá ao menos uma volta e troca o aparelho no instante em que ele está de perfil
    const end = (Math.floor(stage.yaw / TURN) + 2) * TURN;
    const half = (stage.yaw + end) / 2 + POSE - Math.PI / 2;
    const edge = Math.round(half / Math.PI) * Math.PI + Math.PI / 2 - POSE;
    const k = still() ? 0.01 : 1;
    stage.spin = 0;
    swap.current = gsap
      .timeline()
      .to(stage, { yaw: edge, pitch: 0, duration: 0.5 * k, ease: "power2.in" }, 0)
      .fromTo(stage, { burst: 0 }, { burst: 1, duration: 1.5 * k, ease: "none" }, 0.1 * k)
      .call(
        () => {
          stage.model = i;
          stage.fold = i === FLIP ? 1 : 0;
        },
        undefined,
        0.5 * k,
      )
      .to(stage, { yaw: end, duration: 1.1 * k, ease: "power3.out" }, 0.5 * k)
      .to(stage, { fold: 0, duration: 1.2 * k, ease: "power2.inOut" }, 0.85 * k);
  }, []);

  // a cor escolhida para o formato à mostra manda no ambiente
  useEffect(() => paint(finish), [finish, paint]);

  const pickFinish = useCallback(
    (i: number) => {
      touch();
      setPicks((l) => l.map((p, j) => (j === model ? i : p)));
    },
    [model],
  );

  const turnTo = (deg: number, duration: number) => {
    touch();
    stage.spin = 0;
    // pelo caminho mais curto
    const d = gsap.utils.wrap(-Math.PI, Math.PI, (deg / 360) * TURN - stage.yaw);
    gsap.to(stage, { yaw: stage.yaw + d, pitch: 0, duration: still() ? 0.01 : duration, ease: "power3.out", overwrite: "auto" });
  };
  const face = (to: "frente" | "verso") => {
    setSide(to);
    if (closed && !full) setClosed(false);
    turnTo(to === "frente" ? 0 : 180, 1.1);
  };
  const fold = () => {
    touch();
    setClosed(!closed);
    gsap.to(stage, { fold: closed ? 0 : 1, duration: still() ? 0.01 : 1.2, ease: "power2.inOut", overwrite: "auto" });
  };
  const zoom = () => {
    touch();
    setNear(!near);
    gsap.to(stage, { zoom: near ? 0 : 1, duration: still() ? 0.01 : 1.1, ease: "power3.inOut", overwrite: "auto" });
  };

  return { model, finish, closed, near, side, pickModel, pickFinish, turnTo, face, fold, zoom };
}
