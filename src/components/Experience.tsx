"use client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { detectQuality, saveChoice, type Quality } from "@/lib/quality";
import { Intro } from "./Intro";

gsap.registerPlugin(ScrollTrigger);

type Experience = {
  /** null até o navegador ser avaliado */
  quality: Quality | null;
  setQuality: (q: Quality, remember?: boolean) => void;
  sceneReady: boolean;
  markReady: () => void;
  /** a cena 3D já pode ser montada: antes disso, ela disputaria o processador com o mascote correndo */
  stageOpen: boolean;
  openStage: () => void;
  replayIntro: () => void;
  /** a abertura ainda cobre a tela */
  intro: boolean;
  endIntro: () => void;
};

const Ctx = createContext<Experience>(null!);
export const useExperience = () => useContext(Ctx);

export function ExperienceProvider({ children }: { children: React.ReactNode }) {
  const [quality, setQ] = useState<Quality | null>(null);
  const [sceneReady, setReady] = useState(false);
  const [stageOpen, setStageOpen] = useState(false);
  const [run, setRun] = useState(0);
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });
    setQ(detectQuality());
  }, []);

  useEffect(() => {
    if (quality) document.documentElement.dataset.quality = quality;
  }, [quality]);

  const setQuality = useCallback((q: Quality, remember = false) => {
    if (remember) saveChoice(q);
    if (q === "lite") setReady(false);
    setQ(q);
  }, []);
  const markReady = useCallback(() => setReady(true), []);
  const openStage = useCallback(() => setStageOpen(true), []);
  const replayIntro = useCallback(() => {
    window.scrollTo(0, 0);
    setIntro(true);
    setRun((n) => n + 1);
  }, []);
  const endIntro = useCallback(() => setIntro(false), []);

  const value = useMemo(
    () => ({ quality, setQuality, sceneReady, markReady, stageOpen, openStage, replayIntro, intro, endIntro }),
    [quality, setQuality, sceneReady, markReady, stageOpen, openStage, replayIntro, intro, endIntro],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <Intro key={run} />
    </Ctx.Provider>
  );
}
