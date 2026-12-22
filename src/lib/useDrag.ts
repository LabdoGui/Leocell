"use client";
import gsap from "gsap";
import { useEffect, type RefObject } from "react";
import { stage, touch } from "./stage";

/**
 * Arrastar na horizontal gira o aparelho; na vertical, a página rola normalmente.
 * Com `tilt`, o mouse também inclina o aparelho para cima e para baixo.
 */
export function useDrag(ref: RefObject<HTMLElement | null>, on: boolean, tilt = false) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    let x = 0;
    let y = 0;
    let at = 0;
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a,button,input,label") || e.button) return;
      gsap.killTweensOf(stage, "yaw,pitch");
      stage.dragging = true;
      stage.spin = 0;
      [x, y, at] = [e.clientX, e.clientY, e.timeStamp];
      el.setPointerCapture(e.pointerId);
      el.dataset.dragging = "";
    };
    const move = (e: PointerEvent) => {
      if (stage.dragging) {
        const turn = (e.clientX - x) * 0.0085;
        stage.yaw += turn;
        if (tilt && e.pointerType === "mouse") stage.pitch = gsap.utils.clamp(-1.1, 1.1, stage.pitch + (e.clientY - y) * 0.006);
        // velocidade média dos últimos movimentos: é ela que vira inércia ao soltar
        const dt = Math.max(8, e.timeStamp - at) / 1000;
        stage.spin = gsap.utils.clamp(-9, 9, stage.spin * 0.6 + (turn / dt) * 0.4);
        touch();
        [x, y, at] = [e.clientX, e.clientY, e.timeStamp];
      }
      if (e.pointerType === "mouse")
        gsap.to(stage, { pointerX: (e.clientX / innerWidth) * 2 - 1, pointerY: (e.clientY / innerHeight) * 2 - 1, duration: 0.9, ease: "power2.out", overwrite: "auto" });
    };
    const up = (e?: Event) => {
      if (!stage.dragging) return;
      stage.dragging = false;
      // parou antes de soltar: sem inércia
      if (!e || e.timeStamp - at > 80) stage.spin = 0;
      delete el.dataset.dragging;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      up();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [ref, on, tilt]);
}

/** Rolagem até um ponto da página, instantânea para quem pediu menos movimento. */
export const scrollToY = (top: number) => window.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
