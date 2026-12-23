"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { stage } from "@/lib/stage";
import { scrollToY, useDrag } from "@/lib/useDrag";
import { HOLDS, readWorld, seek, track, worlds } from "@/lib/worlds";
import { useExperience } from "./Experience";
import { WhatsAppButton } from "./WhatsAppButton";

export function Hero() {
  const { quality, setStageTone } = useExperience();
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [text, setText] = useState(0);

  useGSAP(
    () => {
      gsap.to(stage, {
        scroll: 1,
        ease: "none",
        onUpdate: () => {
          const w = readWorld(track(stage.scroll, HOLDS));
          setActive(w.tone);
          setText(w.text);
        },
        scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: quality === "lite" ? true : 0.9 },
      });
    },
    { dependencies: [quality], revertOnUpdate: true },
  );

  useEffect(() => {
    if (!stage.room) setStageTone(worlds[active].tone);
  }, [active, setStageTone]);

  useDrag(pin, quality === "full");

  const goTo = (i: number) => {
    const el = section.current!;
    const room = el.offsetHeight - innerHeight;
    scrollToY(el.offsetTop + room * (i === 2 ? 0.93 : seek(i, HOLDS)));
  };

  return (
    <section ref={section} id="inicio" className="hero" data-tone="stage" data-stage aria-label="Apresentação">
      <h1 className="sr-only">LeoCell Telecom: smartphones, acessórios e avaliação de usados</h1>
      <div className="slot" data-slot="0" />
      <div ref={pin} className="pin" data-world={active}>
        {quality === "lite" &&
          worlds.map((w, i) => (
            <picture key={w.digit} className="still" data-on={i === active}>
              <source media="(max-aspect-ratio: 17/20)" srcSet={`/stills/mundo-${i}-alto.webp`} />
              <img src={`/stills/mundo-${i}-largo.webp`} alt="" fetchPriority={i ? "low" : "high"} />
            </picture>
          ))}

        <div className="pin-safe">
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
                {w.href ? (
                  <a href={w.href} className="btn">
                    {w.cta}
                  </a>
                ) : (
                  <WhatsAppButton message={w.message!}>{w.cta}</WhatsAppButton>
                )}
              </div>
            </div>
          ))}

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
      </div>
    </section>
  );
}
