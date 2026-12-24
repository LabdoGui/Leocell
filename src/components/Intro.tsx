"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";
import { stage } from "@/lib/stage";
import { useExperience } from "./Experience";

/**
 * Abertura: o mascote entra correndo, a freada empurra as duas metades do nome
 * para fora e o verde da camisa inunda a tela até virar o primeiro mundo.
 */
export function Intro() {
  const { quality, sceneReady, openStage, endIntro } = useExperience();
  const root = useRef<HTMLDivElement>(null);
  const flood = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const exit = useRef<gsap.core.Timeline | null>(null);
  const [landed, setLanded] = useState(false);
  const [gone, setGone] = useState(false);
  const ready = quality === "lite" || sceneReady;

  useEffect(() => {
    if (gone) return;
    const html = document.documentElement;
    html.dataset.intro = "on";
    return () => void delete html.dataset.intro;
  }, [gone]);

  const { contextSafe } = useGSAP(
    () => {
      if (!quality) return;
      stage.enter = 0;
      const q = gsap.utils.selector(root);
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.set(q("svg"), { autoAlpha: 1 });
      if (reduced) {
        tl.current = gsap.timeline({ onComplete: () => setLanded(true) }).from(q("svg"), { opacity: 0, duration: 0.15 }).to({}, { duration: 0.9 });
        return;
      }
      const ghosts = q(".ghost");
      tl.current = gsap
        .timeline({ onComplete: () => setLanded(true) })
        .set(q(".leo"), { x: 372 })
        .set(q(".cell"), { x: -364 })
        .set(q(".tel"), { opacity: 0 })
        .set(ghosts, { opacity: 0 })
        // corrida
        .fromTo(q(".runner"), { x: -760, skewX: -14 }, { x: 0, duration: 0.95, ease: "power2.out" }, 0.15)
        .fromTo(q(".bob"), { y: 0, rotation: -5 }, { y: -20, rotation: 5, duration: 0.118, repeat: 7, yoyo: true, ease: "sine.inOut", transformOrigin: "50% 100%" }, 0.15)
        .fromTo(ghosts, { x: (i: number) => -760 - (i + 1) * 70, opacity: (i: number) => 0.34 - i * 0.1 }, { x: 0, duration: (i: number) => 1.02 + i * 0.07, ease: "power2.out" }, 0.15)
        .to(ghosts, { opacity: 0, duration: 0.22 }, 0.95)
        // freada
        .to(q(".runner"), { skewX: 9, duration: 0.12, ease: "power2.out" }, 1.0)
        .to(q(".runner"), { skewX: 0, duration: 0.7, ease: "elastic.out(1,.45)" }, 1.12)
        .fromTo(q(".squash"), { scaleY: 1, scaleX: 1 }, { scaleY: 0.93, scaleX: 1.05, duration: 0.1, yoyo: true, repeat: 1, transformOrigin: "50% 100%" }, 1.04)
        // o nome é empurrado para os dois lados
        .to(q(".leo"), { x: 0, duration: 0.85, ease: "expo.out" }, 1.06)
        .to(q(".cell"), { x: 0, duration: 0.85, ease: "expo.out" }, 1.06)
        .fromTo(q(".flash"), { opacity: 0.9, scaleX: 0 }, { opacity: 0, scaleX: 1, duration: 0.9, ease: "expo.out", transformOrigin: "50% 50%" }, 1.06)
        .to(q(".tel"), { opacity: 1, duration: 0.5 }, 1.5)
        .fromTo(q(".tel"), { x: 26 }, { x: 0, duration: 0.8, ease: "expo.out" }, 1.5)
        // daqui em diante a marca está parada: é a hora de preparar o 3D, que trava a tela por instantes
        .call(openStage, [], 2)
        .to({}, { duration: 0.35 });
    },
    { scope: root, dependencies: [quality] },
  );

  const leave = contextSafe(() => {
    if (exit.current) return;
    tl.current?.pause();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const done = () => {
      setGone(true);
      endIntro();
    };
    if (reduced || quality === "lite") {
      stage.enter = 1;
      exit.current = gsap.timeline({ onComplete: done }).to(root.current, { opacity: 0, duration: reduced ? 0.15 : 0.5 });
      return;
    }
    const box = root.current!.querySelector(".runner")!.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height * 0.42;
    const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    const hole = { r: 0 };
    exit.current = gsap
      .timeline({ onComplete: done })
      .set(flood.current, { autoAlpha: 1 })
      .to(hole, { r: far + 20, duration: 0.85, ease: "power3.in", onUpdate: () => void (flood.current!.style.clipPath = `circle(${hole.r}px at ${cx}px ${cy}px)`) })
      .to(root.current!.querySelector("svg"), { scale: 1.12, duration: 0.85, ease: "power2.in" }, 0)
      .to(root.current, { opacity: 0, duration: 0.35 }, 0.86)
      .to(stage, { enter: 1, duration: 1.9, ease: "power2.out" }, 0.8);
    // a página já responde enquanto o aparelho sobe
    exit.current.call(() => void delete document.documentElement.dataset.intro, [], 1.2);
    exit.current.set(root.current, { pointerEvents: "none" }, 0.86);
  });

  // com movimento reduzido ou abertura pulada, o 3D começa assim que ela termina
  useEffect(() => {
    if (landed) openStage();
  }, [landed, openStage]);

  useEffect(() => {
    if (landed && ready) leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed, ready]);

  // nada prende a pessoa aqui: se a cena demorar demais, seguimos assim mesmo
  useEffect(() => {
    if (!landed) return;
    const t = setTimeout(() => leave(), 7000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed]);

  const skip = useCallback(() => {
    tl.current?.progress(1);
    setLanded(true);
  }, []);

  useEffect(() => {
    if (gone) return;
    const key = (e: KeyboardEvent) => (e.key === "Escape" || e.key === "Enter" || e.key === " ") && skip();
    addEventListener("wheel", skip, { passive: true, once: true });
    addEventListener("touchmove", skip, { passive: true, once: true });
    addEventListener("keydown", key);
    return () => {
      removeEventListener("wheel", skip);
      removeEventListener("touchmove", skip);
      removeEventListener("keydown", key);
    };
  }, [gone, skip]);

  if (gone) return null;
  return (
    <div ref={root} className="intro">
      <noscript>
        <style>{".intro{display:none}"}</style>
      </noscript>
      <svg viewBox="0 0 741 297" className="intro-logo" role="img" aria-label="LeoCell Telecom">
        <defs>
          <clipPath id="metade-leo">
            <rect x="-400" y="0" width="772" height="297" />
          </clipPath>
          <clipPath id="metade-cell">
            <rect x="372" y="0" width="800" height="297" />
          </clipPath>
        </defs>
        <g fill="#fff">
          <g clipPath="url(#metade-leo)">
            <g className="leo">
              <use href="#lc-leo" transform="translate(8.4 67.9) scale(2.66)" />
            </g>
          </g>
          <g clipPath="url(#metade-cell)">
            <g className="cell">
              <use href="#lc-cell" transform="translate(67.4 67.9) scale(2.66)" />
            </g>
          </g>
          <g className="tel">
            <use href="#lc-telecom" transform="translate(238 67.9) scale(2.66)" />
          </g>
        </g>
        <rect className="flash" x="-700" y="136" width="2140" height="2.5" fill="#b9f067" opacity="0" />
        {[0, 1, 2].map((i) => (
          <use key={i} className="ghost" href="#lc-m-green" opacity="0" />
        ))}
        <g className="runner">
          <g className="bob">
            <g className="squash">
              <use href="#lc-mascote" />
            </g>
          </g>
        </g>
      </svg>
      <div ref={flood} className="intro-flood" />
      <p className="intro-wait" data-show={landed && !ready} role="status">
        {landed && !ready ? "Preparando o palco 3D" : ""}
      </p>
      <button type="button" className="intro-skip" onClick={skip}>
        Pular abertura
      </button>
    </div>
  );
}
