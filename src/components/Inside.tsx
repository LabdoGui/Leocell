"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, useState } from "react";
import { INSIDE_HEIGHT, INSIDE_HOLDS, parts } from "@/lib/inside";
import { finishes } from "@/lib/models";
import { stage } from "@/lib/stage";
import { scrollToY, useDrag } from "@/lib/useDrag";
import { HOLDS, readWorld, seek, track, worlds } from "@/lib/worlds";
import { useExperience } from "./Experience";
import { WhatsAppButton } from "./WhatsAppButton";

/** Vista explodida: o scroll abre o aparelho, passeia por seis partes e o fecha. */
export function Inside() {
  const { quality, setStageTone } = useExperience();
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  /** -1 = título, 0..5 = parte em foco, 6 = fechado */
  const [part, setPart] = useState(-1);
  const [settled, setSettled] = useState(false);

  useGSAP(
    () => {
      const read = () => {
        const q = track(stage.inside, INSIDE_HOLDS);
        setPart(q < 0.5 ? -1 : q > 6.45 ? 6 : Math.round(q) - 1);
        setSettled(Math.abs(q - Math.round(q)) < 0.22);
        if (stage.room) setStageTone(q > 7.36 ? finishes[stage.finish].tone : "paper");
      };
      // o teclado cobre a tela inteira neste instante: a cena troca de sala sem ninguém ver
      ScrollTrigger.create({
        trigger: section.current,
        start: "top bottom",
        onEnter: () => {
          stage.room = 1;
          stage.place?.();
          read();
        },
        onLeaveBack: () => {
          stage.room = 0;
          stage.place?.();
          setStageTone(worlds[readWorld(track(stage.scroll, HOLDS)).tone].tone);
        },
      });
      gsap.to(stage, {
        inside: 1,
        ease: "none",
        onUpdate: read,
        scrollTrigger: { trigger: section.current, start: "top top", end: "bottom top", scrub: quality === "lite" ? true : 0.9 },
      });
    },
    { dependencies: [quality], revertOnUpdate: true },
  );

  useDrag(pin, quality === "full");

  const goTo = (i: number) => {
    const el = section.current!;
    scrollToY(el.offsetTop + el.offsetHeight * seek(i + 1, INSIDE_HOLDS));
  };
  const open = part >= 0 && part < 6;

  return (
    <section ref={section} id="por-dentro" className="inside" style={{ height: `${INSIDE_HEIGHT}svh` }} data-tone="stage" data-stage aria-label="Por dentro do aparelho">
      <div ref={pin} className="pin">
        {quality === "lite" &&
          [-1, ...parts.keys()].map((i) => (
            <picture key={i} className="still" data-on={i === Math.min(part, 5)}>
              <source media="(max-aspect-ratio: 17/20)" srcSet={`/stills/dentro-${i + 1}-alto.webp`} />
              <img src={`/stills/dentro-${i + 1}-largo.webp`} alt="" loading="lazy" />
            </picture>
          ))}
        {quality === "full" && (
          <div ref={(el) => void (stage.tag = el)} className="tag" data-on={open && settled} aria-hidden>
            <span>{parts[part]?.name}</span>
          </div>
        )}

        <div className="pin-safe" data-open={open}>
          <div className="slide" data-pos={part < 0 ? "on" : "before"} inert={part >= 0}>
            <h2>
              {["Veja", "por dentro."].map((l) => (
                <span key={l} className="line">
                  <span>{l}</span>
                </span>
              ))}
            </h2>
            <div className="slide-foot">
              <p>Role e o aparelho se abre. São seis partes para conferir antes de comprar ou entregar um usado.</p>
            </div>
          </div>

          <div className="parts" data-on={open} inert={!open}>
            <ol>
              {parts.map((p, i) => (
                <li key={p.name} data-on={i === part}>
                  <button type="button" onClick={() => goTo(i)} aria-current={i === part || undefined} aria-label={p.name}>
                    <b>{i + 1}</b>
                    <span>{p.name}</span>
                  </button>
                  <div className="part-tip">
                    <p>
                      <strong aria-hidden>{p.name}</strong>
                      {p.tip}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <WhatsAppButton message="Olá, LeoCell! Quero avaliar meu celular usado." className="btn-green">
              Avaliar meu aparelho
            </WhatsAppButton>
            <p className="fine">Aparelho e peças ilustrativos.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
