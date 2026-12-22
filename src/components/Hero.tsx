"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { stage } from "@/lib/stage";
import { useDisplayFont } from "@/lib/useDisplayFont";
import { HOLDS, readWorld, worldAt, worlds } from "@/lib/worlds";
import { useExperience } from "./Experience";
import { WhatsAppButton } from "./WhatsAppButton";

const Scene = dynamic(() => import("@/three/Scene"), { ssr: false });

export function Hero() {
  const { quality, setQuality, sceneReady, markReady, setHeroTone } = useExperience();
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const font = useDisplayFont();
  const [active, setActive] = useState(0);
  const [text, setText] = useState(0);
  const [visible, setVisible] = useState(true);

  useGSAP(
    () => {
      gsap.to(stage, {
        scroll: 1,
        ease: "none",
        onUpdate: () => {
          const w = readWorld(worldAt(stage.scroll));
          setActive(w.tone);
          setText(w.text);
        },
        scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: quality === "lite" ? true : 0.9 },
      });
      ScrollTrigger.create({ trigger: section.current, start: "top bottom", end: "bottom top", onToggle: (s) => setVisible(s.isActive) });
    },
    { dependencies: [quality], revertOnUpdate: true },
  );

  useEffect(() => setHeroTone(worlds[active].tone), [active, setHeroTone]);

  // arrastar na horizontal gira o aparelho; na vertical, a página rola normalmente
  useEffect(() => {
    const el = pin.current!;
    if (quality !== "full") return;
    let last = 0;
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a,button") || e.button) return;
      stage.dragging = true;
      last = e.clientX;
      el.setPointerCapture(e.pointerId);
      el.dataset.dragging = "";
    };
    const move = (e: PointerEvent) => {
      if (stage.dragging) {
        stage.yaw += (e.clientX - last) * 0.0085;
        last = e.clientX;
      }
      if (e.pointerType === "mouse")
        gsap.to(stage, { pointerX: (e.clientX / innerWidth) * 2 - 1, pointerY: (e.clientY / innerHeight) * 2 - 1, duration: 0.9, ease: "power2.out", overwrite: "auto" });
    };
    const up = () => {
      stage.dragging = false;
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
  }, [quality]);

  const goTo = (i: number) => {
    const el = section.current!;
    const room = el.offsetHeight - innerHeight;
    const at = i === 0 ? 0 : i === 2 ? 0.93 : (HOLDS[i][0] + HOLDS[i][1]) / 2;
    window.scrollTo({ top: el.offsetTop + room * at, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <section ref={section} id="inicio" className="hero" data-tone="hero" aria-label="Apresentação">
      <h1 className="sr-only">LeoCell Telecom: smartphones, acessórios e avaliação de usados</h1>
      <div ref={pin} className="hero-pin" data-world={active}>
        {quality === "full" && (
          <div className="hero-canvas" data-ready={sceneReady}>
            {font && <Scene active={visible} onReady={markReady} onTooSlow={() => setQuality("lite")} />}
          </div>
        )}
        {quality === "lite" &&
          worlds.map((w, i) => (
            <picture key={w.digit} className="hero-still" data-on={i === active}>
              <source media="(max-aspect-ratio: 17/20)" srcSet={`/stills/mundo-${i}-alto.webp`} />
              <img src={`/stills/mundo-${i}-largo.webp`} alt="" fetchPriority={i ? "low" : "high"} />
            </picture>
          ))}

        <div className="hero-copy">
          {worlds.map((w, i) => (
            <div key={w.digit} className="slide" data-pos={i === text ? "on" : i < (text < 0 ? active + 0.5 : text) ? "before" : "after"} inert={i !== text}>
              <h2>
                {w.title.map((l) => (
                  <span key={l} className="line">
                    <span>{l}</span>
                  </span>
                ))}
              </h2>
              <div className="slide-foot">
                <p>{w.text}</p>
                <WhatsAppButton message={w.message}>{w.cta}</WhatsAppButton>
              </div>
            </div>
          ))}
        </div>

        <nav className="dial" aria-label="Disque LEO">
          {worlds.map((w, i) => (
            <button key={w.digit} type="button" onClick={() => goTo(i)} aria-current={i === active || undefined} aria-label={`Tecla ${w.digit}: ${w.name}`}>
              <b>{w.digit}</b>
              <span aria-hidden>
                {w.letters.split("").map((l, j) => (
                  <i key={l} data-hit={j === w.hit}>
                    {l}
                  </i>
                ))}
              </span>
            </button>
          ))}
        </nav>
        {quality === "full" && <p className="hint">Role para discar. Arraste para girar.</p>}
      </div>
    </section>
  );
}
