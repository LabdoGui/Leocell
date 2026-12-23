"use client";
import { useCallback, useEffect, useState } from "react";

/** Mantém a tela acesa enquanto a página está à mostra. Onde o navegador não oferece isso, vale o ajuste do aparelho. */
export function useAwake() {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let on = true;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      const l = await navigator.wakeLock.request("screen").catch(() => null);
      if (on) lock = l;
      else void l?.release();
    };
    void ask();
    // o navegador solta a trava quando a aba some
    document.addEventListener("visibilitychange", ask);
    return () => {
      on = false;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, []);
}

/** Tela cheia. O navegador só permite a partir de um toque; aberta pelo atalho, a página já nasce assim. */
export function useFull() {
  const [can, setCan] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const read = () => setFull(!!document.fullscreenElement);
    setCan(!!document.fullscreenEnabled && !matchMedia("(display-mode: fullscreen)").matches);
    read();
    document.addEventListener("fullscreenchange", read);
    return () => document.removeEventListener("fullscreenchange", read);
  }, []);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  }, []);
  return { can, full, toggle };
}
