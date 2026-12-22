"use client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { detectQuality, saveChoice, type Quality } from "@/lib/quality";
import type { Tone } from "@/lib/worlds";
import { Intro } from "./Intro";

gsap.registerPlugin(ScrollTrigger);

type Experience = {
  /** null até o navegador ser avaliado */
  quality: Quality | null;
  setQuality: (q: Quality, remember?: boolean) => void;
  sceneReady: boolean;
  markReady: () => void;
  /** cor da interface sobre o palco 3D, ditada pelo ambiente à mostra */
  stageTone: Tone;
  setStageTone: (t: Tone) => void;
  replayIntro: () => void;
  notify: (text: string) => void;
};

const Ctx = createContext<Experience>(null!);
export const useExperience = () => useContext(Ctx);

export function ExperienceProvider({ children }: { children: React.ReactNode }) {
  const [quality, setQ] = useState<Quality | null>(null);
  const [sceneReady, setReady] = useState(false);
  const [stageTone, setStageTone] = useState<Tone>("ink");
  const [run, setRun] = useState(0);
  const [toast, setToast] = useState("");

  useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });
    setQ(detectQuality());
  }, []);

  useEffect(() => {
    if (quality) document.documentElement.dataset.quality = quality;
  }, [quality]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const setQuality = useCallback((q: Quality, remember = false) => {
    if (remember) saveChoice(q);
    if (q === "lite") setReady(false);
    setQ(q);
  }, []);
  const markReady = useCallback(() => setReady(true), []);
  const replayIntro = useCallback(() => {
    window.scrollTo(0, 0);
    setRun((n) => n + 1);
  }, []);

  const value = useMemo(
    () => ({ quality, setQuality, sceneReady, markReady, stageTone, setStageTone, replayIntro, notify: setToast }),
    [quality, setQuality, sceneReady, markReady, stageTone, replayIntro],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <Intro key={run} />
      <div className="toast" role="status" data-open={!!toast}>
        {toast}
      </div>
    </Ctx.Provider>
  );
}
